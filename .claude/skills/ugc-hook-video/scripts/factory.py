#!/usr/bin/env python3
"""factory.py — pick a fresh hook/line/recording combination and build the video.

    python3 factory.py <factory-dir> [--count 2] [--dry-run]

Reads clips.csv, lines.csv, recordings.csv and log.csv from <factory-dir>, chooses
combinations that haven't been used, builds each with caption.swift + assemble.py,
and drops the result in queue/<date>/ for review.

The selection rules encode the one constraint that matters: a hook LINE and a
screen RECORDING are semantically coupled (the hook is a promise, the demo is the
payment), so lines belong to a recording. The CLIP is free — hook footage is empty
by design, one clip fits any line — subject only to matching emotional register.

Everything else is anti-repetition: never reuse a line, rotate characters, don't
show the same recording twice in a week.
"""

import argparse, csv, datetime, json, pathlib, random, subprocess, sys

SCRIPTS = pathlib.Path(__file__).resolve().parent
RECORDING_COOLDOWN_DAYS = 7
CHARACTER_COOLDOWN_RUNS = 2

# Which clip registers may carry which line register. A heavy line under a
# laughing clip reads as a mismatch; a warm line under a heavy clip reads as grim.
REGISTER_OK = {
    "heavy":   {"heavy", "neutral"},
    "neutral": {"neutral", "warm", "heavy"},
    "warm":    {"warm", "neutral"},
}


def read(d, name):
    p = d / name
    if not p.exists():
        sys.exit(f"missing {p}")
    with p.open(newline="") as f:
        return list(csv.DictReader(f))


def build(fdir, clip, line, rec, outdir, dry):
    """Render the caption and assemble one video. Returns the output path."""
    stem = f"{rec['id']}_{line['id']}_{clip['id']}"
    out = outdir / f"{stem}.mp4"
    cap = outdir / f"{stem}_cap.png"
    hooks = fdir.parent / "hooks"
    clip_path = hooks / clip["file"]

    # Caption placement is measured per clip, not assumed — see capfit.swift.
    yfrac = "0.68"
    if not dry:
        r = subprocess.run(["swift", str(SCRIPTS / "capfit.swift"), str(clip_path), "5"],
                           capture_output=True, text=True)
        for tok in r.stdout.split():
            if tok.startswith("YFRAC="):
                yfrac = tok.split("=", 1)[1]

    lines = [line["line1"]] + ([line["line2"]] if line.get("line2") else [])
    cap_cmd = ["swift", str(SCRIPTS / "caption.swift"), str(cap),
               "720", "1280", yfrac, "42", "plain", *lines]

    submit, answer, end = float(rec["submit_s"]), float(rec["answer_s"]), float(rec["end_s"])
    spec = {
        "output": str(out), "width": 720, "height": 1280, "fps": 30,
        "segments": [
            {"src": str(clip_path)},
            {"src": rec["file"], "in": 1.0, "out": submit, "speed": 1.4},
            {"src": rec["file"], "in": submit, "out": answer - 0.1, "speed": 9.0},
            {"src": rec["file"], "in": answer + 0.1, "out": end},
        ],
        "captions": [{"png": str(cap), "start": 0.0, "end": 5.0}],
    }
    spec_path = outdir / f"{stem}.json"

    if dry:
        print(f"    would build {out.name}  (yfrac {yfrac}, caption: {' / '.join(lines)})")
        return out

    subprocess.run(cap_cmd, check=True, capture_output=True)
    spec_path.write_text(json.dumps(spec, indent=2))
    subprocess.run(["python3", str(SCRIPTS / "assemble.py"), str(spec_path)],
                   check=True, capture_output=True)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("factory_dir")
    ap.add_argument("--count", type=int, default=2)
    ap.add_argument("--dry-run", action="store_true")
    # Opt-in only. The scheduled run never passes this, so unattended builds keep
    # the 7-day spacing; reusing footage sooner stays a deliberate, per-run choice.
    ap.add_argument("--ignore-cooldown", action="store_true",
                    help="reuse a recording inside its %d-day window" % RECORDING_COOLDOWN_DAYS)
    a = ap.parse_args()

    fdir = pathlib.Path(a.factory_dir).resolve()
    clips, lines, recs, log = (read(fdir, f) for f in
                               ("clips.csv", "lines.csv", "recordings.csv", "log.csv"))
    recs_by_id = {r["id"]: r for r in recs}
    today = datetime.date.today()

    # Recordings with unresolved privacy findings never ship. This is the one
    # gate a human has to clear, and it is per-recording, not per-video.
    blocked = {r["id"] for r in recs if r["privacy"].strip().upper() != "OK"}
    if blocked:
        print(f"! privacy not cleared, skipping: {', '.join(sorted(blocked))}")

    def days_since_recording(rid):
        used = [row["date"] for row in log if row["recording_id"] == rid and row["date"]]
        if not used:
            return 999
        return (today - datetime.date.fromisoformat(max(used))).days

    recent_chars = [row["character"] for row in log][-CHARACTER_COOLDOWN_RUNS:]
    built = []

    for n in range(a.count):
        # Recordings already used earlier in THIS run are off limits too. The log-based
        # cooldown alone would happily put the same demo footage in both of today's
        # videos, which is the exact repetition it exists to prevent.
        used_now = {b[2]["id"] for b in built}
        pool = [l for l in lines
                if not l["used_on"].strip()
                and l["recording_id"] not in blocked
                and l["recording_id"] not in used_now
                and l["recording_id"] in recs_by_id
                and (a.ignore_cooldown
                     or days_since_recording(l["recording_id"]) >= RECORDING_COOLDOWN_DAYS)
                and not any(b[1]["id"] == l["id"] for b in built)]
        if not pool:
            print(f"! nothing eligible for slot {n + 1} — "
                  f"add lines, clear a privacy flag, or wait out a recording cooldown")
            break

        line = random.choice(pool)
        rec = recs_by_id[line["recording_id"]]

        allowed = REGISTER_OK.get(line["register"], {"neutral"})
        cpool = [c for c in clips if c["register"] in allowed]
        fresh = [c for c in cpool if c["character"] not in recent_chars]
        clip = random.choice(fresh or cpool)

        outdir = fdir / "queue" / today.isoformat()
        outdir.mkdir(parents=True, exist_ok=True)
        print(f"  [{n + 1}] {clip['character']}/{clip['id']} + {line['id']} ({line['mechanic']}) "
              f"over {rec['id']}")
        out = build(fdir, clip, line, rec, outdir, a.dry_run)
        built.append((clip, line, rec, out))
        recent_chars = (recent_chars + [clip["character"]])[-CHARACTER_COOLDOWN_RUNS:]

    if a.dry_run or not built:
        return

    # Mark lines spent and append to the log only after a successful build, so a
    # crash mid-run doesn't burn assets.
    spent = {l["id"] for _, l, _, _ in built}
    for l in lines:
        if l["id"] in spent:
            l["used_on"] = today.isoformat()
    with (fdir / "lines.csv").open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=lines[0].keys())
        w.writeheader(); w.writerows(lines)

    with (fdir / "log.csv").open("a", newline="") as f:
        w = csv.writer(f)
        for clip, line, rec, out in built:
            w.writerow([today.isoformat(), f"queue/{today.isoformat()}/{out.name}",
                        clip["id"], line["id"], rec["id"], clip["character"],
                        line["mechanic"], "no", ""])

    print(f"\n{len(built)} video(s) in {fdir / 'queue' / today.isoformat()} — review before posting")


if __name__ == "__main__":
    main()
