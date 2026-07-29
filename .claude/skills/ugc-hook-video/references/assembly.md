# Assembly — cutting, captions, and inspection

## The edit spec

`scripts/assemble.py` takes a JSON file. Run it with no arguments to print an annotated example.

```json
{
  "output": "ad.mp4",
  "width": 720, "height": 1280, "fps": 30,
  "segments": [
    {"src": "hook.mp4"},
    {"src": "rec.mp4", "in": 0.0,  "out": 8.5,  "speed": 1.2},
    {"src": "rec.mp4", "in": 8.5,  "out": 17.5, "speed": 9.0},
    {"src": "rec.mp4", "in": 17.5, "out": 24.5}
  ],
  "captions": [
    {"png": "cap1.png", "start": 0.0, "end": 5.0},
    {"png": "cap2.png", "start": 5.5, "end": 7.2}
  ]
}
```

- `in` / `out` are times **in the source**; omit for the whole file.
- `speed` defaults to `1.0`. Duration contributed = `(out - in) / speed`.
- `jitter` is handheld-shake amplitude in pixels. **Leave it out.** It is retained for the rare
  case someone asks for it explicitly, but the default is no synthetic shake — see SKILL.md,
  Known tells. (It is also intended for full-frame footage only; on a pillarboxed segment it
  drifts the bars too.)
- `caption` `start`/`end` are on the **final assembled timeline**, not the source.
- Output is always silent — see SKILL.md on why.

Compute caption timings by accumulating segment durations. A segment trimmed `0.0→8.5` at `1.2×`
contributes `7.083s`, so a moment `2.0s` into that source lands at `segment_start + 2.0/1.2`.

## Fitting phone recordings into 9:16

Modern iPhones record taller than 9:16 — e.g. 1206×2622 (≈9:19.6). Fitting by height gives
588×1280 inside a 720×1280 frame, leaving black bars on the left and right.

Keep the bars. Every reference video in this genre has them, because real creators don't zoom to
fill. Cropping to fill looks *more* produced, which is the wrong direction, and it also eats the
status bar and tab bar that make the recording read as a genuine phone.

`assemble.py` uses `force_original_aspect_ratio=decrease` plus `pad`, which handles pillarboxing
and letterboxing through the same path.

## Speed guidance

- **Hook: always 1×.** Speeding it destroys the mechanic — the hook works by holding an
  unresolved sentence for four seconds. There's nothing to accelerate.
- **App interaction: 1.2–1.6×.** Typing and navigation feel sluggish at native speed on social.
- **Loading / spinner: 8–10×.** Ramping through a spinner beats cutting it. A jump cut draws
  attention to the seam; a fast blur just feels brisk and stays honest about the wait.
- **Static payoff: don't speed, trim.** If the final screen doesn't scroll, speeding it only
  shortens the hold. Pick the reading time directly — around 7s for a paragraph.

If a loading state is long enough to need 9× compression, that's also a product finding worth
raising. Streaming a response token-by-token is both better UX and far easier to film, because it
can be shown uncut.

## Captions

Two real options. Pick per project rather than defaulting.

**Burn in with `scripts/caption.swift`** — renders transparent PNGs in **TikTok Sans Medium**
that `assemble.py` overlays. TikTok Sans is TikTok's own typeface, OFL-licensed via Google Fonts,
so it is free to embed in commercial creative. Gives you a finished file, and it is the only
sensible route for batch variants, paid ads and client deliverables. Install once:

```bash
curl -sSL -o ~/Library/Fonts/'TikTokSans[opsz,slnt,wdth,wght].ttf' \
  'https://github.com/google/fonts/raw/main/ofl/tiktoksans/TikTokSans%5Bopsz,slnt,wdth,wght%5D.ttf'
```

`caption.swift` warns on stderr and falls back to Avenir Next if it is missing — check for that
warning if the type looks wrong.

**Caption in the TikTok app** — the only way to get the actual "Classic" style, which is Proxima
Nova: commercial, absent from macOS, and not to be pulled from font-piracy mirrors. TikTok Sans is
close but slightly more geometric and less round, so if a reference video's exact caption signature
matters, go in-app and hand the user timings and placements instead.

### Placing the caption — measure, don't guess

"Around 60% down, over the chest" is a rule of thumb that holds only while the framing does. It
breaks on a reclining pose, a tighter crop, or a low camera angle, and lands text on the chin.

`scripts/capfit.swift` measures it instead:

```bash
swift scripts/capfit.swift hook.mp4 5     # → YFRAC=0.66
```

It targets **0.68** and uses face detection only as a safety floor — sampling N frames, taking the
**lowest chin across the whole clip** (not just frame one, the face moves), and pushing the caption
down only if the target would cover it.

That ordering is deliberate. Measuring the three reference videos gave chin-to-caption gaps of
0.02, 0.05 and 0.15 — no consistent relationship. What they share is landing in a band, roughly
0.53–0.69 absolute, regardless of where the face is. Driving placement *from* the chin therefore
invents variation that the real thing doesn't have. 0.68 is calibrated to reference C, whose
framing (hoodie, couch, low angle, warm doorway) is the closest match to this genre's default.

Consistent placement across a cast is a feature — viewers stop noticing the caption and just read
it. Expect every clip to return 0.68 unless a face genuinely sits low.

It also clamps to TikTok's safe zone — nothing below **0.78**, where the platform's own username,
caption and sound row sit. That overlap is invisible when you preview the bare MP4 and obvious the
moment it's posted. If a face sits so low there is no clean gap beneath it, the script places the
caption *above* the face and says so, rather than silently clamping onto the chin.

Prints `no face found — falling back to yFrac 0.60` when detection fails, so a screen recording or
an odd crop degrades to the old rule of thumb instead of erroring.

**The Retina trap.** `NSImage.lockFocus()` adopts the display's backing scale, so a "720×1280"
canvas silently writes a 1440×2560 PNG. `overlay=0:0` then pins the oversized image to the
top-left and only its first quadrant lands on the video — captions in the lower half vanish, with
no error from Swift or ffmpeg. `caption.swift` sizes `NSBitmapImageRep` explicitly to avoid it. If
a caption ever fails to appear, check the PNG's dimensions first:

```bash
ffprobe -v error -show_entries stream=width,height -of default=nw=1 cap1.png
```

**White text dies on light UI.** Over a cream or white app screen, use black text or the boxed
style. Check the actual background at that timestamp rather than assuming.

**Look for the app's splash screen.** It's usually the only empty frame in a recording, which
makes it the natural home for the second caption — and it's exactly where this genre puts it.

## Inspecting footage without playback

You can't watch video, so read it as frames and text.

Extract frames:

```bash
ffmpeg -v error -i in.mp4 -vf fps=1,scale=603:-1 -q:v 3 frames/f_%03d.jpg
```

Probe:

```bash
ffprobe -v error -show_entries format=duration:stream=width,height,r_frame_rate \
  -of default=nw=1 in.mp4
```

For on-screen text across many frames, macOS Vision OCR beats reading every image — it turns a
video into a searchable transcript of its UI, which is how you find trim points, spot how long a
spinner runs, and catch personal data. A small Swift script over a frames directory using
`VNRecognizeTextRequest` at `.accurate` does the job.

Note that **speech recognition is not available** to a bare `swift file.swift` script —
`SFSpeechRecognizer` aborts on a TCC privacy violation because the process has no bundle or usage
description. Don't burn time on it. In this genre the on-screen captions carry the script anyway.

## Privacy sweep

Before shipping, OCR the screen-recording frames and read the results looking for personal data.
Real accounts leak in ways the person filming stops noticing:

- greeting text containing the user's name
- **recent-search / history lists** — the most common offender, and often more revealing than the
  staged demo question, since it's real
- notification banners, other people's names or messages
- account email, profile initials, streak counts

Surface what you find and let the user decide. Quietly blurring or cutting changes their creative
without asking; saying nothing ships their private data.
