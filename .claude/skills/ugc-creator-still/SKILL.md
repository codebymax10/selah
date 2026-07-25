---
name: ugc-creator-still
description: >
  Generate a photoreal still of a synthetic TikTok/Reels creator with Soul 2.0 — a believable
  ordinary person in their own home, front-camera selfie, the kind of face that opens a UGC hook
  video. Use whenever the user wants an AI person for short-form social: "make me a UGC girl",
  "generate a creator", "I need a person for my TikTok account", "make a cast member", "a guy in
  his car at night", "someone who looks like a real creator not an ad", or wants to build a
  recurring cast of 2-4 characters for an account. Also use to fix a character still that reads as
  too polished, too styled, or AI-generated. NOT for: animating the still into clips (use
  `hook-clips-from-image`), writing captions or cutting the finished ad (use `ugc-hook-video`),
  training a reusable identity (use `higgsfield-soul-id`), or product/brand photography (use
  `higgsfield-product-photoshoot`).
---

# UGC creator stills

One image of one person that could plausibly have come off their own phone. This is the asset the
whole hook pipeline is built on — get it wrong and no amount of motion or captioning rescues it.

## What the real thing looks like

The creators this imitates are not models in studios and not "content corners." Three actual
reference videos from this genre:

- A girl standing in a **bright white hallway** in flat daylight, adjusting her top, half posing
- A girl on her bed under a **purple LED strip**, navy tee, cross necklace, visible tattoos
- A girl on a couch at night, **popcorn ceiling**, kitchen doorway glowing warm yellow behind her,
  camera held low and tilted up

Read what those have in common, because it is not what people assume:

- **Ordinary domestic rooms**, not neutral backdrops. Somebody's actual apartment.
- **Warm or vivid light.** None of them are dark or grey. Available light, but *pleasant*.
- **The person looks good.** Nice hair, clear skin. The realism is in the room, never in making
  them look bad.
- **Awkward framing.** Off-centre, too much headroom, low angle.

## The recipe

`text2image_soul_v2` — the aesthetic-UGC model.

```bash
higgsfield generate create text2image_soul_v2 \
  --prompt "<see below>" --aspect_ratio 9:16 --quality 2k --wait
```

The prompt has three parts and they are not equally weighted:

**1. Person and posture.** Age, hair, skin, one garment, and one idle thing the hands are doing.
**2. Room.** Three *named* objects and a light source that is visible in shot.
**3. Camera imperfections.** The last sentence, and it does more work than the other two combined.

Proven example — this produced the strongest still in the set:

> Selfie taken on an iPhone front-facing camera held low and tilted up. A 21-year-old woman with
> long dark wavy hair lies back against the arm of a living room couch late at night, one hand
> pushed up into her hair near her temple, looking straight into the lens with a soft, tired,
> knowing half-smile. She wears an oversized soft brown hoodie. Dim warm household lighting, a lamp
> somewhere off frame, a kitchen doorway glowing warm yellow in the blurred background behind her,
> textured ceiling visible across the top of the frame. Ordinary amateur phone snapshot: slightly
> soft focus, visible sensor noise in the shadows, flat low contrast, no color grading, mild
> wide-angle lens distortion near the edges. Vertical phone photo.

Phrases that earn their place: `amateur phone snapshot` · `sensor noise in the shadows` ·
`flat low contrast` · `no color grading` · `soft focus` · `mild wide-angle lens distortion` ·
`available light` · `slightly off-center framing`.

Banned — each one summons a photographer: `cinematic` · `bokeh` · `portrait lens` · `85mm` ·
`golden hour` · `professional` · `shallow depth of field` · `studio`.

**Put the camera in the viewer's posture.** Someone lying on a couch at night is watching from a low
angle looking up, so shoot it that way. It is why "held low and tilted up" appears in the example.

## The three ways this goes wrong

### Too polished

A beautiful portrait in soft even light against a clean wall. Reads as an ad. Usually means the
imperfection sentence is missing or the room got described as "plain."

### Too grim

The over-correction, and the more damaging one. Chasing realism into dim rooms, grey daylight, dull
tones and no makeup produces someone who looks like they haven't slept in a week — unsettling
rather than casual, and fatal in a warm niche.

Terms that turn toxic in combination: `greenish white balance` · `blown-out highlights` ·
`under-eye shadows` · `blemishes` · `unflattering` · `flat neutral expression` · `dull neutral
tones` · `no warmth`. Any one survives. Three together reliably yields a vacant, sickly face.

**Push the room toward ordinary and the camera toward cheap. Leave the person alone.** Aim for a
good-looking person in an unstyled moment: one warm lamp or natural daylight, minimal makeup but
healthy, hair unbrushed rather than damaged, a soft expression rather than a blank one.

### Too empty

Asking for a "plain" or "simple" room gets a bare beige wall, which reads as a hotel. An unstyled
room is a **cluttered** room, not an empty one.

Name the mess: photos taped unevenly on the wall, a rumpled duvet, a nightstand with a glass and a
charger, a laundry pile at the frame edge, dishes in the sink, a magnet-covered fridge. Three named
objects get rendered; "messy room" gets ignored. **Put the light source in shot** — a visible lamp
blowing out slightly and throwing one hard shadow is unmistakably domestic.

## Garments

Image models print graphics on chests by default and will render real brand marks. Negation makes
it worse — "no logos or text" and "blank unmarked fabric" both produce *more* garbled lettering.

Fix it structurally: pick a garment with nowhere to print — a zip-up (the zipper takes the centre
panel), a crew tee under an open jacket, a turtleneck, a knit sweater.

Caveat: on young female characters Soul reliably slides an **oversized zip-up off one shoulder** and
opens it low, turning a cozy still into a suggestive one — fatal in a faith, family or wellness
niche. Say `zipped up`, `sitting squarely on both shoulders`, drop `oversized`, or use a crew tee.

## Always look at the render

Every failure here is visible in the image and invisible in the prompt. Read the file before doing
anything else with it. Check: garment text, off-shoulder drift, hands, whether the room reads
domestic or staged, and whether the person looks well.

## Casting a recurring account

For a cast of 3-4, differentiate on **axes that produce different content**, not just different
faces. Two characters with the same energy in the same kind of bedroom are one character.

Vary: gender · age · location (bedroom / car / kitchen / outdoors) · time of day · energy.

Give each one a **signature idle gesture** and hold it — hands in hair for one, chin on hand for
another, a palm dragging over the jaw for a third. Four people all touching their hair reads as one
prompt, not four people. Same for rooms: one location per character, never shared.

Then give each a job. A useful spread for an app account: an emotional/late-night one for pain
hooks, a bright/routine one for habit hooks, and a skeptical one who can carry the "I thought this
was nonsense" angle the others can't do without breaking character.

Record the cast in a `CAST.md` beside the images: for each character the seed, the full prompt,
wardrobe palette, fixed location, lighting, signature gesture, and hook lanes. Without it the next
session regenerates a stranger.

## Identity

Soul's `--image` is a **vibe reference, not an identity lock** — faces, hair and eye colour drift
badly. It will not give you the same person in a new room.

Consequences:

- Never re-base an approved character to "improve" it. You get a different person, and identity is
  worth more than realism. Raise the concern once, then work with what the user picks.
- Variation across rooms, outfits and times of day requires a trained Soul Character —
  `higgsfield-soul-id`, then `--soul-id` on generation. For a cast that will run for months, train
  early; nothing else gets real variation.
- Until then, one still per character is one camera setup forever. Animating it
  (`hook-clips-from-image`) and harvesting warm end-frames buys a second pose, but not a second room.
