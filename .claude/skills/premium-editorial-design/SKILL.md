---
name: premium-editorial-design
description: Design refined, premium, editorial-feeling React Native / Expo screens in the warm "letterpress" style used by the Selah app — calm serif typography, restrained color, frosted-glass surfaces. Use when building or redesigning any screen and the goal is for it to look like it was made by a senior UI designer, not a generic AI-generated card layout.
---

# Premium Editorial Design

A playbook for making screens that read as _expensive, calm, and intentional_ — the opposite of the default "stack of bordered cards with bold text and outline icons" look. Built from the Selah home-screen redesign.

The north star: **it should look like a finely typeset literary journal or a luxury app, made by someone with 15+ years of taste — not a Bootstrap/AI template.**

---

## The one idea that matters most

**Build hierarchy with size, weight-contrast, color, and whitespace — almost never with heavy font weights or borders.**

Cheap designs shout: bold everything, hard borders, bright filled buttons, loud icons. Premium designs whisper: light large type, generous space, one quiet accent, barely-there edges. When in doubt, _remove_ weight and chrome, _add_ space and size contrast.

---

## Typography (the highest-leverage lever)

Use **one serif family** across the whole screen (here: Newsreader). Coherence comes from staying in one voice. Create the hierarchy through _size and style_, not by switching fonts or piling on weight.

The system that worked:

| Role                                           | Weight / style                             | Notes                                                                                                                                                              |
| ---------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Large display (hero, titles, headline numbers) | **Light (300)**, roman                     | Light at large sizes has high thick/thin contrast → looks elegant & calm. Heavy/Medium at large sizes looks like a blog.                                           |
| Quotes, questions, emphasis words              | **Light Italic (300)**                     | The "voice" of the page. Verse text, the check-in question, the emphasized word in the hero.                                                                       |
| Running body text                              | **Regular (400)**, roman                   | Readable paragraphs.                                                                                                                                               |
| Kickers / eyebrows / meta labels               | **Regular Italic (400)**, title case       | e.g. _Verse for today_, _Continue reading_. NOT uppercase-tracked Medium caps — those read techy and clash with a light serif.                                     |
| Tiny masthead labels only                      | **Medium (500)**, uppercase, wide tracking | Reserve the only "weighty" small-caps for one masthead element (a dateline / streak line). Used sparingly it reads as a refined detail; everywhere it reads cheap. |

Rules of thumb:

- **Never** put SemiBold/Bold on anything large. If a short word in Light looks weak, bump it to Regular — not Medium/Semibold.
- Large display: tighten tracking (`letterSpacing: -0.4 to -0.6`) and keep line-height generous (`~1.3×`).
- Body: `letterSpacing` near `0`, line-height `~1.55×`.
- Tiny labels: only place you go positive-tracking (`+1.8 to +2.4`) and uppercase.
- Match font sizes across sibling sections so they feel like one system (e.g. all kickers 15px italic, all big display ~25–32px Light).

Anti-pattern we hit and fixed: mixing Medium-uppercase-caps labels + Regular titles next to a Light hero made it feel like 3 different fonts. Fix was to pull _every_ supporting label/meta into Regular-Italic and push titles to Light.

---

## Color

- Use a **warm, low-contrast palette** with named tokens (`bg`, `cardFill`, `ink`/`ink2`/`ink3`/`ink4` ramp, `accent`, `rule`, `track`). Never hardcode hex in components.
- A **single restrained accent** (terracotta here). Use it as a thin line, a small dot, italic link text, a progress fill — _not_ as big filled buttons or large fills. Accent is punctuation, not paint.
- Text is a **4-step ink ramp** (darkest for display, lightest for muted meta), all warm-tinted — never pure `#000`/`#888` grey.
- Always support light + dark via a `palette[scheme]` object; `useColorScheme() ?? 'light'`.

---

## Surfaces / cards

If you use cards, make them feel like _material_, not stickers.

**Frosted glass (preferred on a textured background):**

- `BlurView` with a **low-opacity warm fill overlay** (~0.70–0.80) so the blur actually shows as depth. A fill at 0.85+ kills the glass and you're back to a flat box.
- `overflow: 'hidden'` so the blur clips to the radius.

**Edges & elevation — this is where "cheap" lives:**

- **Never a bright white border.** A `rgba(255,255,255,0.5)` ring screams default-modal/sticker. Use a **soft warm hairline**: `borderColor: 'rgba(74,52,32,0.09)'`, `borderWidth: StyleSheet.hairlineWidth`. In dark mode a faint white hairline (`~0.07`) is fine.
- **Soft, warm, close shadow**, not a big floaty drop: `shadowOffset {0,8}`, `shadowOpacity ~0.08`, `shadowRadius ~18`, warm `shadowColor` (`#3A2716`), `elevation 3`.
- **Corner radius ~20–22.** 26+ gets bubbly; <16 gets boxy.
- Generous inner padding (~22–24).

**Differentiate, don't repeat.** Three identical cards = monotony = cheap. Give the most important card a featured treatment (slightly stronger fill / an accent dot by its kicker) and let the others recede. Lead the eye.

**Often the most premium choice is no card at all** — the hero here lives directly on the background. Reserve cards for grouped/actionable content.

---

## Buttons & interactive bits

- Avoid loud solid-accent CTAs on a calm screen. Prefer a **quiet tinted pill** (`backgroundColor: accentTint` ~10% accent, accent-colored text) or a plain **italic text link** with a `→`.
- Press feedback = a gentle `opacity` change (`pressed ? 0.6–0.8 : 1`), not scale-bounce.
- Inputs: subtle inset fill + the same soft hairline, never a hard 1px box.

---

## Icons & ornament

- **Default to no icons.** Generic outline icons (`leaf-outline`, `book-outline`) are one of the biggest "AI-generated" tells. Pure type + a hairline rule + maybe a single small accent dot looks far more premium.
- If an ornament is wanted, use a **typographic** one (a small `·`, a short rule, an accent dot) over a clip-art glyph.

---

## Layout & rhythm

- One consistent horizontal margin (~20–22).
- Vertical rhythm: hero gets the most space above/below; cards ~16 apart.
- Hairline rules (`rule` token, 1px) and short accent rules separate sections more elegantly than boxes.
- Stagger entry animations subtly: fade + small `translateY` rise, ~120–140ms apart, `Easing.out(Easing.cubic)`, ~640ms. Motion should feel like settling, not bouncing.

---

## The "does it look cheap?" checklist

Run through this before calling a screen done:

- [ ] Any **bold/semibold text larger than ~16px**? → make it Light/Regular.
- [ ] Any **bright white or hard 1px borders**? → soft warm hairline or none.
- [ ] Is the **"glass" actually opaque** (fill > ~0.82)? → lower it.
- [ ] **Generic outline icons**? → remove, go typographic.
- [ ] A **loud filled accent button**? → quiet tinted pill or text link.
- [ ] Do **labels feel like a different font** than the headlines? → unify into the one family (italic kickers).
- [ ] **Cards all identical**? → feature the important one.
- [ ] Is the **accent used as paint** instead of punctuation? → pull it back to lines/dots/links.
- [ ] Pure greys/blacks instead of **warm-tinted ink**? → warm them.
- [ ] Cramped? → add whitespace; premium reads as confident emptiness.

---

## Reference implementation

`app/(tabs)/index.tsx` (Selah home screen) is the canonical example: Light/Light-Italic Newsreader display, Regular-Italic kickers, warm ink ramp + single terracotta accent, frosted-glass cards with soft warm hairline + close shadow, a featured verse card, a quiet tinted "Resume" pill, no icons, staggered fade-rise entry.

## Working process note

Typography and "does this look premium" are visual and subjective. When iterating, **ask for a screenshot** rather than guessing across many blind passes — one look resolves what a paragraph of description can't. When a typeface/weight decision is a real fork, present 2–3 concrete directions and let the user pick.
