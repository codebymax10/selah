# Hook footage — what makes a clip read as real

## The defining property: nothing happens

Hook footage is a clip with no event in it. No action, no information, no narrative. A person
alone in their own home, front camera at arm's length, doing something idle, not performing.

Its only job is to be a believable human presence for four seconds while the caption works. This
is *why* the footage is reusable — an empty clip fits under any line. Creators batch-shoot ten of
these and reuse them for months.

If you find yourself adding interest to the footage — a gesture that illustrates the caption, a
prop, a cutaway — you are drifting toward an ad. The emptiness is the point.

**Empty is not the same as sad**, and this is where the format is most often lost. See
"The emotional register" below before writing a single motion prompt. Getting "nothing happens"
right while getting the mood wrong produces a clip that is technically correct and unusable.

## Ingredients

Every clip in this genre has these:

- **Front camera, handheld, arm's length.** The selfie arm is often visible in frame. Never a
  tripod, never mounted, never a "content corner."
- **A real domestic room.** Textured ceiling, a hallway light left on, LED strip lights, a framed
  picture, a couch arm. Somebody's actual house, with the mess implied.
- **Available light only.** No ring light, no key light. One lamp, a kitchen doorway, daylight
  through a hall.
- **Busy hands.** Some small idle activity is the strongest realism signal — it reads as "I'm not
  filming, I'm just existing." Hands in the hair is the most common version, but it is *one*
  option, not the rule. Rotate it: chin resting on a hand, both hands around a mug, tugging a
  sleeve over the fingers, fiddling with a necklace, adjusting a hoodie drawstring, an arm draped
  over a cushion. **Across a recurring cast this matters a lot** — four different people all
  touching their hair reads as a tell, not as four different people. Pick a different idle gesture
  per character and let it become part of who they are.
- **Not addressing an audience.** No presenting, no "hey guys," no gesturing at the viewer. Often
  no speech at all.
- **One unbroken take.** No cut, no zoom, no grade, no b-roll.
- **The camera sits in the viewer's own posture.** Lying on a couch at night → low angle looking
  up, which is exactly how the viewer is holding their phone while watching.
- **A warm, stable, unbothered expression** held for the whole clip. See below — this is the single
  hardest thing to get right and the most common reason a batch gets rejected.

## The emotional register

The target is one sentence: **warm, stable, unbothered, half-posing for her own front camera,
nothing happening.**

That phrase is doing a lot of work, because there are three distinct ways to miss it and they pull
in opposite directions. Expect to be told the clip is wrong in one of these three ways, and check
against all three *before* generating rather than after.

**1. Performed.** A laugh, a smile breaking, an eye-roll, a gasp, a shy look away. Any expression
that *arrives* during the clip is an event, and an event reads as acting. This is the most common
first-draft failure. Big emotions are the worst offenders — a full laugh will look uncanny even
when the render is technically clean.

**2. Vacant.** The over-correction. Stripping the emotion out entirely gives a flat, unblinking
stare that reads as cold or unwell. "No event" does not mean "no warmth."

**3. Grim.** The second over-correction, and the one that ruins the *still* rather than the motion.
Chasing realism into dim rooms, grey light, dull tones and no makeup produces someone who looks
like they haven't slept in a week. Realism comes from **clutter and ordinary light, not from
gloom** — the reference videos in this genre are a bright white hallway, a purple LED bedroom, and
a warm yellow kitchen. None of them are dark. `ugc-creator-still` covers this failure from the
still-image side, where it does the most damage.

The needle between all three: an expression that is **already there when the clip starts, clearly
positive, and completely unchanging.** Warmth without an arc. Prompt the *absence* of change —
"her expression does not change at any point, no smile grows, no reaction" — and let the motion be
purely physical: a blink, a breath, a hand sliding, a weight shift.

### Match the register to the product

The default register for this genre is soft and slightly melancholy, which suits therapy, sleep and
mental-health apps. **It is wrong for a lot of products.** A faith app, a fitness app, anything
about hope or progress needs the resting expression pitched clearly positive — still no event, but
warm and light rather than heavy. Decide this once per account and apply it to every clip; a cast
whose clips all end on a downbeat will read as depressing across a feed even when each clip is fine
on its own.

Keep one or two genuinely heavy clips per character for the grief / doubt / 3am captions. Just
don't let heavy be the default.

## Making it

This file is the spec — what good hook footage *is*, and what to judge a clip against. The
production detail lives in two dedicated skills, one fact one home:

| Need | Skill |
|---|---|
| Generate the character still — Soul 2.0 recipe, camera-imperfection vocabulary, banned words, room clutter, garment/text traps, casting a recurring cast, identity and Soul IDs | `ugc-creator-still` |
| Animate a still into clips — Kling 3.0 recipe, the idle-beat library, expression decay and the warm anchor frame, QA at the tail, building a clip library | `hook-clips-from-image` |

Reach for those when generating. Come back here when deciding **what the footage should be** —
briefing a clip, judging one, or working out why a competitor's video holds attention.

## Judging a clip against this spec

Four questions, in this order. A no on any one is a reject, not a note.

1. **Does anything happen?** An expression that arrives, a gesture that illustrates the caption, a
   prop, a cut — any of these and it has drifted into an ad.
2. **Is the mood right?** Warm and unbothered, not performed, not vacant, not grim. Check the
   product's register, not just the genre default.
3. **Is it still right at the end?** Judge the last frame, not the middle. Clips decay, and the
   last frame is what the viewer is left with.
4. **Could this have come off their own phone?** Domestic room, available light, awkward framing,
   nothing styled.
