#!/usr/bin/env python3
"""
assemble.py — build a vertical UGC ad from a JSON edit spec.

Handles the three things this format always needs: concatenating segments of
different sources, per-segment speed ramps, and fitting phone screen recordings
(which are taller than 9:16) into the frame with pillarbox bars.

Usage:
    python3 assemble.py edit.json
    python3 assemble.py            # prints an annotated example spec

Output is always silent. Every video in this genre runs a trending sound added
on-platform, and dropping audio avoids atempo gymnastics across speed ramps.
"""

import json
import shutil
import subprocess
import sys

EXAMPLE = {
    "output": "ad.mp4",
    "width": 720,
    "height": 1280,
    "fps": 30,
    "segments": [
        {"_comment": "hook at 1x, camera motion left exactly as the model made it", "src": "hook.mp4"},
        {"_comment": "app open -> submit", "src": "rec.mp4", "in": 0.0, "out": 8.5, "speed": 1.2},
        {"_comment": "spinner, compressed hard", "src": "rec.mp4", "in": 8.5, "out": 17.5, "speed": 9.0},
        {"_comment": "static payoff, trimmed not sped", "src": "rec.mp4", "in": 17.5, "out": 24.5},
    ],
    "captions": [
        {"_comment": "times are on the FINAL timeline", "png": "cap1.png", "start": 0.0, "end": 5.0},
        {"png": "cap2.png", "start": 5.5, "end": 7.2},
    ],
}


def jitter_chain(amp, w, h):
    """Fake handheld shake. OFF BY DEFAULT — do not reach for this.

    Retained only for the rare case someone asks for it by name. Synthetic shake
    laid over already-smooth model output reads as a wobble effect rather than as
    a held phone, which is a worse tell than the smoothness it was meant to hide.
    Get the motion from the Kling prompt instead.

    Video models produce gimbal-smooth motion, which is the single biggest tell
    that a clip is synthetic. Real hands shake constantly. Summing sines at
    incommensurate frequencies gives organic-looking drift that never repeats
    over a 5s clip, without needing true randomness (which ffmpeg expressions
    handle poorly). Overscale first so cropping has room to move.
    """
    pad = 1.0 + max(amp * 4.0 / w, amp * 4.0 / h)
    sx = f"ceil({w}*{pad:.4f}/2)*2"
    sy = f"ceil({h}*{pad:.4f}/2)*2"
    x = (f"(in_w-out_w)/2+{amp}*(sin(2.3*t)+0.6*sin(5.7*t+1.1)+0.35*sin(11.3*t+2.2))")
    y = (f"(in_h-out_h)/2+{amp}*(sin(1.9*t+0.7)+0.6*sin(6.3*t+2.4)+0.35*sin(9.7*t+0.3))")
    # Re-assert square pixels: scaling by a non-integer ratio leaves a slightly
    # off SAR (e.g. 729:728), and concat refuses inputs whose SAR disagrees.
    return f",scale={sx}:{sy},crop={w}:{h}:x='{x}':y='{y}',setsar=1"


def build(spec):
    w = spec.get("width", 720)
    h = spec.get("height", 1280)
    fps = spec.get("fps", 30)
    segments = spec["segments"]
    captions = spec.get("captions", [])

    # One -i per distinct source file, reused across segments.
    sources = []
    for seg in segments:
        if seg["src"] not in sources:
            sources.append(seg["src"])

    cmd = ["ffmpeg", "-v", "error", "-stats"]
    for s in sources:
        cmd += ["-i", s]
    for c in captions:
        cmd += ["-i", c["png"]]

    parts = []

    # A source used by N segments must be split N ways; reusing a pad errors out.
    counts = {s: sum(1 for g in segments if g["src"] == s) for s in sources}
    pads = {}
    for i, s in enumerate(sources):
        if counts[s] > 1:
            labels = [f"s{i}_{k}" for k in range(counts[s])]
            parts.append(f"[{i}:v]split={counts[s]}" + "".join(f"[{l}]" for l in labels))
            pads[s] = labels
        else:
            pads[s] = [f"{i}:v"]

    used = {s: 0 for s in sources}
    seg_labels = []
    total = 0.0
    for n, seg in enumerate(segments):
        src = seg["src"]
        pad_in = pads[src][used[src]]
        used[src] += 1
        speed = float(seg.get("speed", 1.0))

        chain = f"[{pad_in}]"
        if "in" in seg or "out" in seg:
            t_in = float(seg.get("in", 0.0))
            chain += f"trim={t_in}:{seg['out']}," if "out" in seg else f"trim=start={t_in},"
        chain += f"setpts=(PTS-STARTPTS)/{speed},"
        chain += f"fps={fps},"
        # force_original_aspect_ratio=decrease + pad handles both pillarbox
        # (tall phone recordings) and letterbox (wide sources) in one path.
        chain += (f"scale={w}:{h}:force_original_aspect_ratio=decrease,"
                  f"pad={w}:{h}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1")
        if seg.get("jitter"):
            chain += jitter_chain(float(seg["jitter"]), w, h)
        chain += f"[v{n}]"
        parts.append(chain)
        seg_labels.append(f"[v{n}]")

        if "out" in seg:
            total += (float(seg["out"]) - float(seg.get("in", 0.0))) / speed

    parts.append("".join(seg_labels) + f"concat=n={len(segments)}:v=1:a=0[cat]")

    # Captions overlay the concatenated timeline, so their times are absolute.
    cur = "cat"
    for j, c in enumerate(captions):
        idx = len(sources) + j
        out = f"cap{j}"
        parts.append(
            f"[{cur}][{idx}:v]overlay=0:0:"
            f"enable='between(t,{c['start']},{c['end']})'[{out}]"
        )
        cur = out

    cmd += [
        "-filter_complex", ";".join(parts),
        "-map", f"[{cur}]",
        "-c:v", "libx264", "-preset", "slow", "-crf", "18",
        "-pix_fmt", "yuv420p", "-r", str(fps),
        "-movflags", "+faststart", "-an",
        spec.get("output", "ad.mp4"), "-y",
    ]
    return cmd, total


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        print("Example spec:\n")
        print(json.dumps(EXAMPLE, indent=2))
        return 0

    if not shutil.which("ffmpeg"):
        print("ffmpeg not found. Install with: brew install ffmpeg", file=sys.stderr)
        return 1

    with open(sys.argv[1]) as f:
        spec = json.load(f)

    cmd, est = build(spec)
    print(f"Assembling {len(spec['segments'])} segments "
          f"(~{est:.1f}s of trimmed material) -> {spec.get('output', 'ad.mp4')}")
    r = subprocess.run(cmd)
    if r.returncode != 0:
        return r.returncode

    out = spec.get("output", "ad.mp4")
    probe = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries",
         "format=duration:stream=width,height", "-of", "default=nw=1", out],
        capture_output=True, text=True,
    )
    print(probe.stdout.strip())
    return 0


if __name__ == "__main__":
    sys.exit(main())
