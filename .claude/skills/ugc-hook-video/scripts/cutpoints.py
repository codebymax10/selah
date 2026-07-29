#!/usr/bin/env python3
"""cutpoints.py — find the submit and answer moments in an app screen recording.

    python3 cutpoints.py <recording.mp4> [--step 0.5]

Prints submit_s / answer_s / end_s ready to paste into recordings.csv.

Doing this by eye means scrubbing frames for every recording you add, which is the
main tedium in intake.

The measurable signal is the LOADING GAP: in both app flows the content area goes
essentially blank while the app thinks, then fills with text.

  Ask flow      keyboard dismisses -> blank page -> answer renders
  Explain flow  panel opens blank  -> blank page -> explanation renders

So: sample the ink density of the middle of the frame, find the longest run of
near-blank samples, and the gap's edges are the two cut points. Detecting the
keyboard specifically does NOT generalise — the Explain flow never shows one.

Two calibration notes learned the hard way. Sample wide enough (240px) and use a
generous ink threshold (200), because at small scales body text anti-aliases to
mid-grey and a strict threshold reads a full page of text as nearly blank. And
skip the first second, since a recording that starts in the app switcher opens on
a dark frame that reads as 95% ink.

Always sanity-check against a couple of extracted frames. A recording that scrolls,
or one where the answer streams in progressively, can still fool this.
"""

import argparse, pathlib, shutil, subprocess, sys, tempfile
from PIL import Image

# Fractions of frame height. Deliberately LOW in the frame: the Explain flow keeps
# a verse card near the top while it loads, so an upper band never reads as blank
# and the gap is missed entirely. Measuring lower down separates both flows cleanly.
CONTENT_BAND = (0.35, 0.75)
X_MARGIN = 0.08
DARK = 200                     # pixel value below this counts as ink
BLANK = 0.03                   # ink fraction below this = page is loading
SKIP_HEAD = 1.0                # ignore launch/app-switcher frames


def dark_fraction(im, band):
    w, h = im.size
    box = (int(w * X_MARGIN), int(h * band[0]), int(w * (1 - X_MARGIN)), int(h * band[1]))
    data = im.crop(box).convert("L").tobytes()
    return sum(1 for p in data if p < DARK) / len(data)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("recording")
    ap.add_argument("--step", type=float, default=0.5)
    a = ap.parse_args()

    src = pathlib.Path(a.recording)
    if not src.exists():
        sys.exit(f"no such file: {src}")

    dur = float(subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "default=nw=1:nk=1", str(src)],
        capture_output=True, text=True).stdout.strip())

    tmp = pathlib.Path(tempfile.mkdtemp())
    try:
        subprocess.run(["ffmpeg", "-v", "error", "-i", str(src),
                        "-vf", f"fps={1 / a.step},scale=240:-1", "-q:v", "5",
                        str(tmp / "f_%04d.jpg")], check=True)
        samples = [(i * a.step, dark_fraction(Image.open(f), CONTENT_BAND))
                   for i, f in enumerate(sorted(tmp.glob("f_*.jpg")))
                   if i * a.step >= SKIP_HEAD]
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

    # Longest run of near-blank content = the app loading.
    best = run = None
    for t, ink in samples + [(None, 1.0)]:
        if ink < BLANK:
            run = run or [t, t]
            run[1] = t
        elif run:
            if best is None or (run[1] - run[0]) > (best[1] - best[0]):
                best = run
            run = None
    if best is None:
        sys.exit("! no loading gap found — check the recording, or lower BLANK")

    submit, answer = best[0], best[1] + a.step
    end = min(answer + 7.0, dur)
    spinner = answer - submit

    print(f"duration   {dur:.2f}")
    print(f"submit_s   {submit:.1f}")
    print(f"answer_s   {answer:.1f}")
    print(f"end_s      {end:.1f}   (answer + 7s hold, clipped to duration)")
    print(f"spinner    {spinner:.1f}s  -> {spinner / 9:.1f}s at 9x")
    if end - answer < 6:
        print(f"! only {end - answer:.1f}s of answer to hold on; hold longer next time")


if __name__ == "__main__":
    main()
