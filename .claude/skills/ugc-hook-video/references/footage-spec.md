# Hook footage — what makes a clip read as real

## The defining property: nothing happens

Hook footage is a clip with no event in it. No action, no information, no narrative. A person
alone in their own home, front camera at arm's length, doing something idle, not performing.

Its only job is to be a believable human presence for four seconds while the caption works. This
is *why* the footage is reusable — an empty clip fits under any line. Creators batch-shoot ten of
these and reuse them for months.

If you find yourself adding interest to the footage — a gesture that illustrates the caption, a
prop, a cutaway — you are drifting toward an ad. The emptiness is the point.

## Ingredients

Every clip in this genre has these:

- **Front camera, handheld, arm's length.** The selfie arm is often visible in frame. Never a
  tripod, never mounted, never a "content corner."
- **A real domestic room.** Textured ceiling, a hallway light left on, LED strip lights, a framed
  picture, a couch arm. Somebody's actual house, with the mess implied.
- **Available light only.** No ring light, no key light. One lamp, a kitchen doorway, daylight
  through a hall.
- **Busy hands, usually in the hair.** This is the strongest single realism signal — it reads as
  "I'm not filming, I'm just existing."
- **Not addressing an audience.** No presenting, no "hey guys," no gesturing at the viewer. Often
  no speech at all.
- **One unbroken take.** No cut, no zoom, no grade, no b-roll.
- **The camera sits in the viewer's own posture.** Lying on a couch at night → low angle looking
  up, which is exactly how the viewer is holding their phone while watching.
- **Emotional register matching the caption**, but *inhabited* rather than acted — tired, thinking,
  half-smiling. Never expressive.

## Prompting Soul 2.0 for the start frame

`text2image_soul_v2` is the right model here — it's the aesthetic-UGC / lifestyle-character model.
Use `--aspect_ratio 9:16 --quality 2k`.

The prompt needs three things: the person and posture, the room, and — most importantly — the
**camera imperfections**. Skipping the third gives you a beautiful portrait, which is exactly
wrong.

Working example:

> Selfie taken on an iPhone front-facing camera held low and tilted up. A 21-year-old woman with
> long dark wavy hair lies back against the arm of a living room couch late at night, one hand
> pushed up into her hair near her temple, looking straight into the lens with a soft, tired,
> knowing half-smile. She wears an oversized soft brown hoodie. Dim warm household lighting, a
> lamp somewhere off frame, a kitchen doorway glowing warm yellow in the blurred background behind
> her, textured ceiling visible across the top of the frame. Ordinary amateur phone snapshot:
> slightly soft focus, visible sensor noise in the shadows, flat low contrast, no color grading,
> mild wide-angle lens distortion near the edges. Vertical phone photo.

The last sentence is doing more work than the rest combined. Phrases that earn their place:
`amateur phone snapshot`, `sensor noise in the shadows`, `flat low contrast`, `no color grading`,
`soft focus`, `mild wide-angle lens distortion`, `available light`.

Avoid anything that summons a photographer: `cinematic`, `bokeh`, `portrait lens`, `85mm`,
`golden hour`, `professional`, `shallow depth of field`. Phone front cameras have deep focus and
no styling.

### Unproduced is not unattractive

This is the easiest way to wreck a generation, and it comes from over-correcting the
"too composed" tell.

The creators in this genre **look good**. Nice hair, clear skin, light that flatters them well
enough. What makes their footage read as real is the *room* and the *casualness* — an ordinary
ceiling, a hallway light left on, hands in hair, nothing styled, no grade. It is never that the
person looks bad.

Stacking imperfection terms produces someone who looks **unwell**, which lands as unsettling
rather than casual — and in a warm, trust-dependent niche that's far worse than looking a bit
polished. Terms that turn toxic when combined:

`greenish white balance` · `blown-out highlights` · `under-eye shadows` · `blemishes` ·
`unflattering` · `flat neutral expression` · `ordinary-looking`

Any one is survivable. Three or more together reliably yields a vacant, sickly, found-footage
face. The failure is obvious the moment you look at the frame — so always look before animating.

Aim instead for **a good-looking person in an unstyled moment**: natural daylight or one warm
lamp, no makeup but healthy, hair unbrushed rather than damaged, a soft or tired expression
rather than a blank one. Push the *room* toward ordinary and the *camera* toward cheap; leave
the person alone.

## Prompting Kling 3.0 for the motion

With `--start-image` set, the model already has the scene. Describe **only what changes**:

> She slowly lifts her eyes up to meet the camera lens and holds the gaze, her expression softening
> into a small knowing half-smile. Her hand slides gently down through her hair and settles against
> her cheek. She breathes and shifts her weight slightly against the couch cushion. The handheld
> phone drifts almost imperceptibly. One continuous unbroken shot, no cuts, no camera moves.

Parameters: `--aspect_ratio 9:16 --mode std --duration 5 --sound off`.

`mode` is the quality tier — there is no `resolution` parameter. `std` → 720×1280 @ 24fps.

Motion that works: a gaze lifting or dropping, a hand moving between hair and face, a slow blink,
a weight shift, a breath. Motion that breaks: talking, walking, anything involving both hands,
anything requiring the body to leave the frame.

## Checking a generated clip

Extract frames at 0.5s intervals and look at the tail, where video models degrade first. Check
for face morph, finger count, background drift, and whether the promised motion actually happened.

Then check the three tells listed in SKILL.md — jitter, over-composition, over-centering. Jitter
is the fixable one and the one that matters most.

## Reusing the start frame

Keep the Soul 2.0 PNG. Every subsequent take of the same person in the same room starts from that
file rather than a fresh generation. That consistency is what makes a batch of posts read as one
creator instead of a stock library — and it's much cheaper than regenerating.
