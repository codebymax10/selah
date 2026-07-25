---
name: hook-clips-from-image
description: >
  Turn one still image of a person into a batch of silent 5-second UGC hook clips with Kling 3.0 —
  the empty "face to look at while you read the caption" footage used at the top of TikTok / Reels
  ads. Use whenever the user supplies or points at an image of a character and wants it animated
  into hook footage: "make more clips of her", "variations of this one", "animate this image",
  "more hook clips for my cast", "batch some clips from this photo", or asks for happier / sadder /
  calmer versions of a clip that already exists. Also use when building the starting clip library
  for a recurring AI cast. NOT for: writing hook captions or cutting the full hook → demo → payoff
  video (use `ugc-hook-video`), generating the character still in the first place (use
  `higgsfield-generate` with Soul 2.0), or training a reusable face (use `higgsfield-soul-id`).
---

# Hook clips from an image

Input: one still of a person. Output: N silent 5-second 9:16 clips of that person doing nothing,
each with a different idle beat, all on-model.

The clips are deliberately empty. They are wallpaper for a caption, not performances. If you have
not read `ugc-hook-video/references/footage-spec.md`, read the register and decay sections now —
this skill is the production loop, that file is the reasoning behind it.

## Step 0 — Bootstrap

`higgsfield` on `$PATH`, else install:

```bash
curl -fsSL https://raw.githubusercontent.com/higgsfield-ai/cli/main/install.sh | sh
```

If `higgsfield account status` fails, ask the user to run `higgsfield auth login`.

## Step 1 — Look at the image before spending anything

Read the file. Do not skip this; every failure below is visible in the still.

- **Expression.** Whatever it is, the clips will end at or below it (see Step 2). A downward,
  melancholy or flat look yields a batch that all ends sad.
- **Register.** Warm and ordinary, or grim and sleepless? Dim rooms are fine; joyless faces are not.
- **Framing.** Front camera, arm's length, slightly off-centre, available light.
- **Garment.** Any printed text will garble and wobble once animated. An oversized zip-up on a young
  woman tends to slide off the shoulder.

If the still has a real problem, **say so in one sentence and ask** — then animate whatever the user
chooses. Do not silently regenerate their character; Soul's `--image` is a vibe reference, not an
identity lock, so a "fixed" still is a different person. Identity beats realism.

## Step 2 — Establish the anchor frame

Kling drifts the expression back toward the **start frame** across the five seconds. The start frame
sets the floor, so it decides the mood of the whole batch.

- Supplied still already reads warm → use it directly.
- Still is neutral or downbeat, but the user wants positive → generate one or two takes with the
  smile stated as the top priority, then harvest the anchor from whichever holds:

```bash
ffmpeg -sseof -0.15 -i good_take.mp4 -frames:v 1 -q:v 2 anchor.png
```

Animate `anchor.png` from then on. Decay now bottoms out at warm instead of at neutral. Save it
beside the character's cast still — it is the real working start frame, and it hands you a second
pose and framing for free.

## Step 3 — Pick the beats

Ask for a count if unstated; 4–6 is a sensible batch. Give each clip a **different idle beat**, and
across a recurring cast give each *character* a different signature gesture — four people all
touching their hair reads as one prompt, not four people.

**Describe only what changes.** With `--start-image` set, Kling already has the scene — re-describing
the room, the outfit or the lighting fights the anchor and causes drift. Write the motion and
nothing else.

Motion that works: a hand moving between hair and face, a slow blink, a weight shift, a breath, a
small head tilt. Motion that breaks: talking, walking, anything using both hands, anything that
takes the body out of frame.

Beats that work, most to least useful:

| Beat | Motion prompt body |
|---|---|
| **Near-still** | `Almost nothing happens. She holds her position, [hand where it is], keeping exactly the same expression the whole time. She blinks twice, slowly. A few strands of hair shift. Her chest rises once with a quiet breath.` |
| **Posing** | `She shifts her weight slowly and tilts her head a fraction to one side, the way someone does when they are half posing for their own front camera. Her hand slides slowly down out of her hair and along the side of her neck.` |
| **Hand down** | `Her hand slides slowly down from under her chin and comes to rest against her collarbone as she straightens up a fraction.` |
| **Settle** | `Within the first half second her face settles into a soft easy contentment, and then it stays exactly that way for the rest of the shot without growing or fading. Her hand shifts slightly. She shifts her weight.` |
| **Heavy** (1 per character, for grief / doubt captions) | `Her gaze drops away from the lens and she exhales slowly, her shoulders dropping. Her hand slides down and rests against the side of her jaw. She blinks slowly and lifts her eyes back to the lens.` |

Append to every one of them:

```
The handheld phone drifts almost imperceptibly. One continuous unbroken shot, no cuts,
no camera moves.
```

And for anything meant to read positive, lead the prompt with:

```
The most important thing in this shot: she is smiling warmly at the camera for the entire five
seconds, clearly present in every single frame including the very last one, it never fades.
She keeps her eyes on the lens the whole time and never looks away or down.
```

**Never prompt an emotion that arrives.** No laughing, no smile breaking, no eye-roll, no shy look
away. An expression that changes is an event, and events read as acting. Prompt the absence of
change and let the motion be purely physical.

**Never prompt a dropped gaze** unless heaviness is the goal — it reads sad regardless of the mouth.

**Gaze is the one thing allowed to move.** If the still is looking away and you wanted eye contact,
prompt the eyes lifting to the lens rather than rerolling the still — it's free, and a gaze
arriving somewhere doesn't read as performance the way an expression arriving does. The mouth holds
still; the eyes may travel, as long as they finish on the lens.

## Step 4 — Generate

One call per clip, issued in parallel:

```bash
higgsfield generate create kling3_0 \
  --start-image ./anchor.png \
  --prompt "<beat + tail>" \
  --aspect_ratio 9:16 --mode std --duration 5 --sound off --wait
```

`mode` is the quality tier — there is no `resolution` param. `std` → 720×1280 @ 24fps.
Leave the output raw: no jitter, no re-encode, no grade.

## Step 5 — QA every clip at the tail

```bash
for t in 2.0 4.9; do ffmpeg -v error -ss $t -i clip.mp4 -frames:v 1 -q:v 4 qa_$t.jpg -y; done
```

Look at both. **The 4.9s frame decides it** — it is what decay attacks and what the viewer is left
with. Reject and reroll on:

- Ends neutral or downbeat when the batch is meant to be warm
- An expression that visibly grows or breaks mid-clip
- Face morph, wrong finger count, background drift
- Mouth moving enough to read as speech
- Garment text wobbling, or a zip-up sliding off the shoulder

A clip that looks good at 2s and flat at 5s is a reject, not a keeper.

## Step 6 — Deliver

Name by character and beat — `01_hoodie_posing.mp4`, `02_blonde_still.mp4` — and keep them in one
folder per account with the cast stills and anchors. Send the clips with a one-line description of
what each does, and say which one you would lead with.

Flag two things when handing over a first batch:

- Clips animated from a single still all share framing, wardrobe and lighting, which becomes its own
  tell across a run of posts. Real variation needs a trained Soul Character (`higgsfield-soul-id`).
- Platforms require an AI label on realistic synthetic people.

## Failure modes

| Symptom | Cause | Fix |
|---|---|---|
| Looks acted, uncanny | Prompted an emotion that arrives | Prompt no change; physical motion only |
| Cold, vacant stare | Over-corrected away from performance | Warm resting expression, held |
| Looks unwell, sleepless | Chased realism into dim light and stacked imperfections | Clutter and ordinary light, not gloom |
| Whole batch ends sad | Expression decay toward a neutral start frame | Harvest a warm anchor (Step 2) |
| Reads sad despite smiling | Gaze drops or drifts away | Pin the eyes to the lens |
| Different person | Re-based the still, or used `--image` as identity | Animate the approved still; train a Soul ID |
| All clips feel like one clip | Same idle gesture every time | One signature gesture per character |
