---
name: ugc-hook-video
description: >
  Build organic-social UGC ad videos in the "hook → screen-recording demo → payoff" format for
  TikTok / Reels / Shorts, including generating the AI talking-head hook clip with Higgsfield
  (Soul 2.0 start frame → Kling 3.0 motion) and assembling the finished cut with ffmpeg.
  Use this whenever the user wants a TikTok or Reels ad, an organic social video for their app,
  a "hook" clip, a UGC or creator-style video, wants to replicate or reverse-engineer a competitor's
  TikTok, wants a screen recording turned into a social ad, or asks for TikTok-style captions on a
  video — even if they never say the word "hook". Also use it when analyzing why someone else's
  short-form video works, since the analysis and the build share the same vocabulary.
---

# UGC hook videos

This format is three beats, total 15–25s, vertical 9:16:

| Beat | Length | Content |
|---|---|---|
| **Hook** | 4–5s | A person's face + one static caption. No product, no logo, no CTA. |
| **Demo** | 5–10s | Hard cut to a raw phone screen recording. Open app, type a real question. |
| **Payoff** | 7–10s | The answer sits on screen, still, long enough to actually read. |

One cut between beat 1 and 2. That's the entire edit. Everything below exists to protect that
simplicity, because the format's power comes from looking like nobody made it.

## The rule that decides everything

**The hook is the sentence. The footage is just a face to look at while you read it.**

Internalize this before generating anything, because it reorders all your priorities. The AI
video clip is the cheapest and most replaceable asset in the project — one clip carries twenty
different hooks. The line is what determines whether the video works. When something
underperforms, rewrite the line before you regenerate a single frame.

It also means: never open with the product. In this format the app does not exist during beat 1.

## Workflow

1. **Find the payload first.** What will the demo actually show — what gets typed, what comes
   back? The hook is a promise and the demo is the payment, so you cannot write the promise
   until you know what you're paying with. Working in the other order produces hooks that
   over-promise and bounce.
2. **Write the line.** See `references/hook-mechanics.md` for the three mechanics that work and
   how to write against a payload. Write several, pick one — this is the cheap, high-leverage step.
3. **Generate the hook clip.** See `references/footage-spec.md`. Two stages: Soul 2.0 for a start
   frame, Kling 3.0 for the motion.
4. **Assemble.** `scripts/assemble.py` handles concat, speed ramps, and pillarboxing.
5. **Caption.** Prefer captioning in the TikTok app itself — see below.
6. **Ship checks.** Privacy sweep, AI disclosure, sound. See the checklist at the end.

## Generating the hook clip

Two stages, because video models need an anchor frame to hold a consistent face:

```bash
higgsfield generate create text2image_soul_v2 --prompt "<see footage-spec>" \
  --aspect_ratio 9:16 --quality 2k --wait

higgsfield generate create kling3_0 --prompt "<motion only>" \
  --start-image ./frame.png --aspect_ratio 9:16 --mode std --duration 5 --sound off --wait
```

**Choose a silent hook.** Of the reference videos in this genre, some talk and some don't. Pick a
non-speaking one. Lip-sync is where AI video visibly breaks, and in the faith/wellness/therapy
niches where this format thrives, a face that moves wrong reads as dishonest rather than just
cheap. Silence also lets the viewer's own trending audio carry the clip.

**Kling 3.0 has no `resolution` parameter.** Quality is `mode`: `std` is the 720p tier, `pro` is
1080p, plus `4k`. Asking for "720p" means `--mode std`. It outputs 720×1280 at 24fps.

**Prompt the motion, not the scene.** With `--start-image` the model already has the frame.
Describing it again fights the anchor. Describe only what changes: a gaze lifting, a hand sliding,
a breath.

**Turn start-frame flaws into motion when you can.** If the generated face is looking away and you
wanted eye contact, prompt the eyes lifting to the lens rather than rerolling. A face that arrives
somewhere across five seconds is a better hook beat than a face that starts there — and it's free.

## Assembling

```bash
python3 scripts/assemble.py edit.json
```

The edit spec is a small JSON file; run the script with no arguments to print an annotated example.
It handles the three things this format always needs:

**Pillarboxing.** Modern phones record taller than 9:16 (e.g. 1206×2622). Scale to fit *height*
and pad the sides with black. Do not crop to fill — the reference videos all have these bars,
because real creators don't bother zooming. The bars are a realism signal, not a defect.

**Speed ramps.** Screen recordings feel sluggish on social. Roughly: keep the hook at 1×, run the
app interaction at 1.2–1.6×, and compress any loading/spinner state hard at 8–10×. A fast blur
through a spinner reads better than cutting it out entirely — a jump cut draws attention to the
seam, while a speed ramp just feels brisk.

**Static holds don't need speeding.** If the payoff is a still screen with no scrolling, speeding
it up only shortens it. Trim to the reading time you want instead — 7s or so for a paragraph.

## Captions

**Default to captioning inside TikTok.** TikTok's "Classic" style is Proxima Nova, a commercial
font that is not on macOS and should not be sourced from anywhere sketchy. Exporting a clean video
and typing the captions in the app gets the genuine letterforms for free. Give the user exact
timings and placements instead of burning text in.

Burn captions in only when the user needs a finished file — batch variants, paid ads, a client
deliverable. Then use `scripts/caption.swift` (renders a transparent PNG; `assemble.py` overlays it).

Placement rules that hold across the genre:

- **Low in frame, over the chest, never over the face** — around 60% down. The viewer reads the
  words and the expression at once; covering the face throws away the performance.
- **2–3 short lines**, conversational, ellipsis-friendly, deliberately un-corrected (`i'm`, not
  `I'm`). The sloppiness reads as a real person typing fast; clean copy reads as an ad.
- **White text dies on light UI.** Over a cream or white app screen, switch to black text or
  TikTok's boxed style. Check the actual background before choosing.
- **A splash screen is the best home for the second caption** — it's the only empty frame in most
  app recordings.

## Before shipping

- **Sweep the screen recording for personal data.** Real accounts leak: greetings with the user's
  name, recent-search history, notification previews, other people's messages. Search history is
  the usual offender and it's often more revealing than the staged demo. Read the frames, don't
  assume — flag anything you find rather than quietly editing it out, since it's the user's call.
- **Disclose AI.** Platforms require labeling realistic synthetic people, and detection is
  improving. In trust-dependent niches an undisclosed synthetic creator is a much worse problem
  than a disclosed one.
- **Export silent.** Every video in this genre runs a trending sound. Leave the audio to the
  platform, where the sound also carries distribution.

## Known tells

Watch for these when reviewing generated footage — they're what makes a clip read synthetic:

- **No handheld jitter.** Video models produce gimbal-smooth motion; a real hand shakes constantly.
  This is the biggest single tell. `assemble.py` has a `"jitter"` option that applies a subtle
  random-walk transform.
- **Too composed.** Real front-camera footage at night is noisy and soft. Over-resolved skin and
  hair reads as rendered.
- **Too centered.** Real selfies are lopsided — off-center heads, awkward headroom. Perfect framing
  is subtly wrong.

## Reference files

- `references/hook-mechanics.md` — the three hook mechanics, how to write a line against a payload,
  worked examples. Read this when writing or critiquing hook copy.
- `references/footage-spec.md` — what makes hook footage read as real, plus prompt recipes for
  Soul 2.0 and Kling 3.0. Read this before generating.
- `references/assembly.md` — ffmpeg specifics, the edit-spec schema, caption rendering, and the
  macOS Retina bug that silently breaks caption overlays. Read this when cutting or debugging.
