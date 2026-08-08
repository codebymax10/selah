# Journey Creation Flow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a dedicated full-screen journey-creation flow where a beginner taps a pre-authored starter (instant) or types a custom intent and holds-to-begin an AI-generated plan (suspense → reveal → accept), landing straight in Day 1.

**Architecture:** A new route `app/journey/new.tsx` is the single front door, opened from the home `JourneyCard`. Six hand-authored starter plans live as static data in `constants/StarterJourneys.ts` (instant, offline, dev-validated against `BibleBooks`). The custom path reuses the existing `generateJourney`/`useJourney` engine, extended with a `focus` param and split into build-without-commit + commit so the plan can be revealed before it becomes active. Single-active model is preserved; replacing warns first.

**Tech Stack:** Expo Router v6, React Native 0.81, Reanimated 4 (hold animation), expo-haptics, TypeScript. Existing AI plumbing: `lib/openRouterProxy.ts` → `deepseek/deepseek-v4-pro`.

---

## ⚠️ Verification model (read first)

This repo has **no test runner** (no jest, no test script in `package.json`). Do **not** add one — it is out of scope and against repo conventions. Each task is verified by:

1. `npx tsc --noEmit` — type safety (the primary gate).
2. `npx expo lint` — lint.
3. For pure data (Task 1): a `__DEV__` self-validation guard that **throws at app boot** if any starter reference is invalid — this is our automated correctness check.
4. For UI (Tasks 4–7): launch on the **iOS simulator** and confirm behavior + screenshot. Per the project memory `expo-run-ios-device-signing-bug`, `npx expo run:ios` mis-targets a device and fails code signing — build/run for the **simulator** (Xcode, or `npx expo run:ios --device "iPhone 16 Pro"` against a simulator name) instead.

Design note: per project memory `design-decisive-no-questions`, the *visual* polish of the new screen is iterated by building the premium version and screenshotting — not by re-deciding structure. The code in Tasks 4–5 is a complete, on-brand, working starting point; Task 8 is the screenshot/polish pass.

## File structure

**Create:**
- `constants/StarterJourneys.ts` — the 6 starter plans (data + types), a `buildJourneyFromStarter()` instantiator, and a `__DEV__` integrity guard. One responsibility: starter content + turning a starter into a runtime `Journey`.
- `components/HoldToBegin.tsx` — the reusable press-and-hold button (fills over ~1.1s, release cancels, completion fires a callback + success haptic). Self-contained animation.
- `app/journey/new.tsx` — the create screen: starter grid + custom box + hold + generating + reveal + replace-confirm + guest gate.

**Modify:**
- `lib/aiPrompts/journeyPrompt.ts` — `buildJourneyUserPrompt` gains an optional `focus`; system prompt honors a stated focus.
- `lib/journey/generateJourney.ts` — `generateJourney` args gain optional `focus`, threaded into the prompt.
- `lib/useJourney.ts` — add `buildCustom` (generate without persisting), `commit`, `startStarter`; refactor `generate` to reuse them.
- `components/JourneyCard.tsx` — invite CTA now opens the create screen (new `onOpenCreate` prop); remove in-card generation/busy/guest-gating.
- `app/(tabs)/index.tsx` — wire `JourneyCard` to push `/journey/new`; drop the now-unused generate/guest props.
- `app/journey/[day].tsx` — add a `⋯` top-bar action → "Start a different journey" → push `/journey/new`.

**Note:** `components/JourneyHero.tsx` is dead code (unused). Leave it; removing it is out of scope.

---

### Task 1: Starter journey data + instantiator + dev guard

**Files:**
- Create: `constants/StarterJourneys.ts`

- [ ] **Step 1: Write the data file**

Create `constants/StarterJourneys.ts` with the exact content below. Every `bookId`/`bookName` matches `constants/BibleBooks.ts` exactly; every chapter is within bounds.

```typescript
import { BIBLE_BOOKS, type Translation } from '@/constants/BibleBooks';
import type { Journey, JourneyBasis, JourneyDay } from '@/lib/journey/types';
import type { OnboardingProfile } from '@/lib/useOnboardingProfile';

// A single pre-authored day. Mirrors the readable fields of JourneyDay; runtime
// fields (index/completed/explanation/reflection) are added at instantiation.
export type StarterDay = Pick<
  JourneyDay,
  'theme' | 'bookId' | 'bookName' | 'chapter' | 'verseStart' | 'verseEnd'
>;

// A curated, fixed plan. Identical for everyone, instant, offline. The custom
// (AI) path is the personalized one — see generateJourney.
export type StarterJourney = {
  /** Stable key used to instantiate and to track selection. */
  key: string;
  title: string;
  /** One calm sentence describing the arc (becomes Journey.subtitle). */
  subtitle: string;
  /** Short line shown on the grid card. */
  blurb: string;
  /** Ionicons name shown on the grid card. */
  icon: string;
  days: StarterDay[];
};

export const STARTER_JOURNEYS: StarterJourney[] = [
  {
    key: 'who-is-jesus',
    title: 'Who Is Jesus?',
    subtitle: 'Meet Jesus through the eyes of those who knew him.',
    blurb: 'Meet the central figure of the whole story.',
    icon: 'star-outline',
    days: [
      { theme: 'The Word became flesh', bookId: 'john', bookName: 'John', chapter: 1, verseStart: 1, verseEnd: 14 },
      { theme: 'Good news of great joy', bookId: 'luke', bookName: 'Luke', chapter: 2, verseStart: 8, verseEnd: 20 },
      { theme: 'Come, follow me', bookId: 'mark', bookName: 'Mark', chapter: 1, verseStart: 14, verseEnd: 20 },
      { theme: 'The life he calls blessed', bookId: 'matthew', bookName: 'Matthew', chapter: 5, verseStart: 1, verseEnd: 12 },
      { theme: 'Even the wind obeys him', bookId: 'mark', bookName: 'Mark', chapter: 4, verseStart: 35, verseEnd: 41 },
      { theme: 'He laid down his life', bookId: 'luke', bookName: 'Luke', chapter: 23, verseStart: 32, verseEnd: 46 },
      { theme: 'He is risen', bookId: 'john', bookName: 'John', chapter: 20, verseStart: 1, verseEnd: 18 },
    ],
  },
  {
    key: 'peace-in-anxiety',
    title: 'Finding Peace in Anxiety',
    subtitle: 'A gentle path from worry toward a settled heart.',
    blurb: 'Quiet for a worried, restless mind.',
    icon: 'leaf-outline',
    days: [
      { theme: 'Do not be anxious', bookId: 'philippians', bookName: 'Philippians', chapter: 4, verseStart: 4, verseEnd: 9 },
      { theme: 'Cast your cares on him', bookId: '1+peter', bookName: '1 Peter', chapter: 5, verseStart: 6, verseEnd: 11 },
      { theme: 'Come to me, you who are weary', bookId: 'matthew', bookName: 'Matthew', chapter: 11, verseStart: 28, verseEnd: 30 },
      { theme: 'The Lord is my shepherd', bookId: 'psalms', bookName: 'Psalms', chapter: 23, verseStart: 1, verseEnd: 6 },
      { theme: 'Be still and know', bookId: 'psalms', bookName: 'Psalms', chapter: 46, verseStart: 1, verseEnd: 11 },
      { theme: 'Consider the lilies', bookId: 'matthew', bookName: 'Matthew', chapter: 6, verseStart: 25, verseEnd: 34 },
      { theme: 'Peace I leave with you', bookId: 'john', bookName: 'John', chapter: 14, verseStart: 25, verseEnd: 27 },
    ],
  },
  {
    key: 'hope-when-hard',
    title: 'Hope When Life Is Hard',
    subtitle: 'Comfort and hope for seasons of pain.',
    blurb: 'For grief, loss, and heavy days.',
    icon: 'sunny-outline',
    days: [
      { theme: 'Near to the brokenhearted', bookId: 'psalms', bookName: 'Psalms', chapter: 34, verseStart: 15, verseEnd: 19 },
      { theme: 'Joy comes in the morning', bookId: 'psalms', bookName: 'Psalms', chapter: 30, verseStart: 4, verseEnd: 12 },
      { theme: 'I lift my eyes to the hills', bookId: 'psalms', bookName: 'Psalms', chapter: 121, verseStart: 1, verseEnd: 8 },
      { theme: 'Hope that does not disappoint', bookId: 'romans', bookName: 'Romans', chapter: 5, verseStart: 1, verseEnd: 5 },
      { theme: 'Light, momentary affliction', bookId: '2+corinthians', bookName: '2 Corinthians', chapter: 4, verseStart: 16, verseEnd: 18 },
      { theme: 'Nothing can separate us', bookId: 'romans', bookName: 'Romans', chapter: 8, verseStart: 31, verseEnd: 39 },
      { theme: 'He will wipe every tear', bookId: 'revelation', bookName: 'Revelation', chapter: 21, verseStart: 1, verseEnd: 7 },
    ],
  },
  {
    key: 'learning-to-pray',
    title: 'Learning to Pray',
    subtitle: 'Simple steps into an honest life of prayer.',
    blurb: "Start talking to God — no formula needed.",
    icon: 'moon-outline',
    days: [
      { theme: 'Teach us to pray', bookId: 'matthew', bookName: 'Matthew', chapter: 6, verseStart: 5, verseEnd: 15 },
      { theme: 'Ask, seek, knock', bookId: 'matthew', bookName: 'Matthew', chapter: 7, verseStart: 7, verseEnd: 11 },
      { theme: 'Pour out your heart', bookId: 'psalms', bookName: 'Psalms', chapter: 62, verseStart: 1, verseEnd: 8 },
      { theme: 'Pray without ceasing', bookId: '1+thessalonians', bookName: '1 Thessalonians', chapter: 5, verseStart: 16, verseEnd: 24 },
      { theme: 'When you lack words', bookId: 'romans', bookName: 'Romans', chapter: 8, verseStart: 26, verseEnd: 28 },
      { theme: 'A prayer of trust', bookId: 'psalms', bookName: 'Psalms', chapter: 27, verseStart: 1, verseEnd: 8 },
      { theme: 'Prayer with thanksgiving', bookId: 'colossians', bookName: 'Colossians', chapter: 4, verseStart: 2, verseEnd: 6 },
    ],
  },
  {
    key: 'gods-love',
    title: "God's Love for You",
    subtitle: 'See how deeply and personally you are loved.',
    blurb: 'How God feels about you, in his words.',
    icon: 'heart-outline',
    days: [
      { theme: 'For God so loved the world', bookId: 'john', bookName: 'John', chapter: 3, verseStart: 16, verseEnd: 21 },
      { theme: 'Love beyond knowledge', bookId: 'ephesians', bookName: 'Ephesians', chapter: 3, verseStart: 14, verseEnd: 21 },
      { theme: 'While we were still sinners', bookId: 'romans', bookName: 'Romans', chapter: 5, verseStart: 6, verseEnd: 11 },
      { theme: 'The Father runs to meet you', bookId: 'luke', bookName: 'Luke', chapter: 15, verseStart: 11, verseEnd: 24 },
      { theme: 'Called children of God', bookId: '1+john', bookName: '1 John', chapter: 3, verseStart: 1, verseEnd: 3 },
      { theme: 'What love looks like', bookId: '1+corinthians', bookName: '1 Corinthians', chapter: 13, verseStart: 1, verseEnd: 13 },
      { theme: 'God is love', bookId: '1+john', bookName: '1 John', chapter: 4, verseStart: 9, verseEnd: 19 },
    ],
  },
  {
    key: 'start-at-beginning',
    title: 'Start at the Beginning',
    subtitle: 'The big story of the Bible, from creation to Christ.',
    blurb: "New here? Walk the whole arc.",
    icon: 'book-outline',
    days: [
      { theme: 'In the beginning, God', bookId: 'genesis', bookName: 'Genesis', chapter: 1, verseStart: 1, verseEnd: 13 },
      { theme: 'Made in his image', bookId: 'genesis', bookName: 'Genesis', chapter: 1, verseStart: 26, verseEnd: 31 },
      { theme: 'What went wrong', bookId: 'genesis', bookName: 'Genesis', chapter: 3, verseStart: 1, verseEnd: 13 },
      { theme: 'A promise to Abraham', bookId: 'genesis', bookName: 'Genesis', chapter: 12, verseStart: 1, verseEnd: 9 },
      { theme: 'The Lord rescues his people', bookId: 'exodus', bookName: 'Exodus', chapter: 14, verseStart: 13, verseEnd: 22 },
      { theme: 'A Savior promised', bookId: 'isaiah', bookName: 'Isaiah', chapter: 9, verseStart: 2, verseEnd: 7 },
      { theme: 'The Savior is born', bookId: 'luke', bookName: 'Luke', chapter: 2, verseStart: 1, verseEnd: 14 },
    ],
  },
];

const DEFAULT_BASIS: JourneyBasis = { reason: 'understand', experience: 'new', needs: ['reading_path'] };

/**
 * Turn a starter template into a fresh runtime Journey. `profile` (always
 * present post-onboarding) supplies the basis so a future "next journey" can
 * build on it; falls back to a beginner default if absent.
 */
export function buildJourneyFromStarter(
  key: string,
  translation: Translation,
  profile: OnboardingProfile | null,
): Journey {
  const starter = STARTER_JOURNEYS.find(s => s.key === key);
  if (!starter) throw new Error(`Unknown starter journey: ${key}`);

  const now = Date.now();
  const days: JourneyDay[] = starter.days.map((d, index) => ({ ...d, index, completed: false }));
  const basis: JourneyBasis = profile
    ? { reason: profile.reason, experience: profile.experience, needs: profile.needs }
    : DEFAULT_BASIS;

  return {
    id: `journey-${now}`,
    title: starter.title,
    subtitle: starter.subtitle,
    createdAt: now,
    days,
    translation,
    basis,
  };
}

// Dev-only integrity guard: runs at import time so a malformed starter is
// impossible to miss (the app red-screens with a precise message in dev).
if (__DEV__) {
  for (const s of STARTER_JOURNEYS) {
    if (s.days.length < 5) {
      throw new Error(`StarterJourneys: "${s.key}" has only ${s.days.length} days (need >= 5).`);
    }
    for (const d of s.days) {
      const book = BIBLE_BOOKS.find(b => b.id === d.bookId);
      if (!book) throw new Error(`StarterJourneys: "${s.key}" has unknown bookId "${d.bookId}".`);
      if (book.name !== d.bookName) {
        throw new Error(`StarterJourneys: "${s.key}" bookName "${d.bookName}" != canonical "${book.name}".`);
      }
      if (d.chapter < 1 || d.chapter > book.chapters) {
        throw new Error(`StarterJourneys: "${s.key}" ${d.bookName} has no chapter ${d.chapter}.`);
      }
      if (d.verseStart < 1) throw new Error(`StarterJourneys: "${s.key}" bad verseStart in ${d.bookName} ${d.chapter}.`);
      if (d.verseEnd != null && d.verseEnd < d.verseStart) {
        throw new Error(`StarterJourneys: "${s.key}" verseEnd < verseStart in ${d.bookName} ${d.chapter}.`);
      }
    }
  }
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: PASS (no errors). If `__DEV__` is flagged as undefined, add `declare const __DEV__: boolean;` at the top of the file — but `react-native` types normally provide it, so try without first.

- [ ] **Step 3: Lint**

Run: `npx expo lint`
Expected: no new errors for `constants/StarterJourneys.ts`.

- [ ] **Step 4: Commit**

```bash
git add constants/StarterJourneys.ts
git commit -m "feat(journey): add 6 pre-authored starter plans + instantiator"
```

---

### Task 2: Add `focus` to the AI generation prompt

**Files:**
- Modify: `lib/aiPrompts/journeyPrompt.ts`
- Modify: `lib/journey/generateJourney.ts`

- [ ] **Step 1: Update the system prompt + user-prompt builder**

In `lib/aiPrompts/journeyPrompt.ts`, add one rule to `JOURNEY_SYSTEM_PROMPT`. Find this line (currently the first design rule):

```typescript
Design rules:
- Choose a length that fits the theme: between 7 and 14 days. Shorter is better than padded.
```

Replace with:

```typescript
Design rules:
- If the reader states a specific focus, make it the clear backbone of the journey; everything should serve it.
- Choose a length that fits the theme: between 7 and 14 days. Shorter is better than padded.
```

Then replace the entire `buildJourneyUserPrompt` function:

```typescript
export function buildJourneyUserPrompt(args: {
  allowedBooks: string[];
  description: string;
  focus?: string;
}): string {
  const focus = args.focus?.trim();
  const focusBlock = focus
    ? `The reader asked for this in their own words — make it the PRIMARY focus of the journey:
"${focus}"

`
    : '';
  const focusGuidance = focus
    ? `Let the reader's stated focus lead the arc. Use the profile below only to set tone and reading level, not to override the focus.
`
    : '';

  return `Allowed book names (use these exact spellings only):
${args.allowedBooks.join(', ')}

${focusBlock}Design a personal Bible reading journey for this reader:
${args.description}

${focusGuidance}Return only the JSON object.`;
}
```

- [ ] **Step 2: Thread `focus` through `generateJourney`**

In `lib/journey/generateJourney.ts`, find the `generateJourney` args type:

```typescript
export async function generateJourney(args: {
  profile: OnboardingProfile;
  translation: Translation;
  previousTitle?: string;
}): Promise<Journey> {
  const { profile, translation, previousTitle } = args;
```

Replace with:

```typescript
export async function generateJourney(args: {
  profile: OnboardingProfile;
  translation: Translation;
  focus?: string;
  previousTitle?: string;
}): Promise<Journey> {
  const { profile, translation, focus, previousTitle } = args;
```

Then find the `buildJourneyUserPrompt` call:

```typescript
          content: buildJourneyUserPrompt({
            allowedBooks: BIBLE_BOOKS.map(b => b.name),
            description: describeReader(profile, previousTitle),
          }),
```

Replace with:

```typescript
          content: buildJourneyUserPrompt({
            allowedBooks: BIBLE_BOOKS.map(b => b.name),
            description: describeReader(profile, previousTitle),
            focus,
          }),
```

- [ ] **Step 3: Typecheck + lint**

Run: `npx tsc --noEmit && npx expo lint`
Expected: PASS, no new errors.

- [ ] **Step 4: Commit**

```bash
git add lib/aiPrompts/journeyPrompt.ts lib/journey/generateJourney.ts
git commit -m "feat(journey): support a primary custom focus in plan generation"
```

---

### Task 3: Extend `useJourney` (build-without-commit, commit, startStarter)

**Files:**
- Modify: `lib/useJourney.ts`

- [ ] **Step 1: Import the starter instantiator + Translation type**

In `lib/useJourney.ts`, find:

```typescript
import { generateJourney } from '@/lib/journey/generateJourney';
import { isJourneyComplete, type Journey, type JourneyState } from '@/lib/journey/types';
```

Replace with:

```typescript
import { generateJourney } from '@/lib/journey/generateJourney';
import { buildJourneyFromStarter } from '@/constants/StarterJourneys';
import { isJourneyComplete, type Journey, type JourneyState } from '@/lib/journey/types';
```

- [ ] **Step 2: Replace the `generate` block with build/commit/startStarter + refactored generate**

Find the existing `generate` callback (the block starting with the `// Generate a fresh journey from the saved onboarding profile.` comment, through the end of that `useCallback`):

```typescript
  // Generate a fresh journey from the saved onboarding profile. Replaces any
  // active journey (the single-hero model). Throws on failure for the caller
  // to surface.
  const generate = useCallback(async (opts?: { previousTitle?: string }) => {
    const profile = await readOnboardingProfile();
    if (!profile) throw new Error('Finish setup first so your journey can be personalized.');
    const translation = await readTranslationData();
    const journey = await generateJourney({ profile, translation, previousTitle: opts?.previousTitle });
    persist({ active: journey });
    return journey;
  }, [persist]);
```

Replace with:

```typescript
  // Build a custom journey from the saved profile + a free-text focus, WITHOUT
  // persisting it — so the create screen can reveal the plan before committing.
  // Throws on failure for the caller to surface.
  const buildCustom = useCallback(async (opts?: { focus?: string; previousTitle?: string }) => {
    const profile = await readOnboardingProfile();
    if (!profile) throw new Error('Finish setup first so your journey can be personalized.');
    const translation = await readTranslationData();
    return generateJourney({ profile, translation, focus: opts?.focus, previousTitle: opts?.previousTitle });
  }, []);

  // Make a journey the active one. Replaces any current journey (single-hero
  // model); an incomplete previous journey is dropped (not archived).
  const commit = useCallback((journey: Journey) => {
    persist({ active: journey });
  }, [persist]);

  // Instantiate a pre-authored starter and make it active (instant, offline).
  const startStarter = useCallback(async (starterKey: string) => {
    const profile = await readOnboardingProfile();
    const translation = await readTranslationData();
    const journey = buildJourneyFromStarter(starterKey, translation, profile);
    persist({ active: journey });
    return journey;
  }, [persist]);

  // Build + commit in one step (kept for callers that don't need a preview).
  const generate = useCallback(async (opts?: { focus?: string; previousTitle?: string }) => {
    const journey = await buildCustom(opts);
    commit(journey);
    return journey;
  }, [buildCustom, commit]);
```

- [ ] **Step 3: Export the new functions from the hook**

Find the hook's return object:

```typescript
  return {
    active,
    history,
    loading,
    generate,
    regenerate,
    discardActive,
    markDayComplete,
    setDayExplanation,
    saveDayReflection,
    refresh,
    clearAll,
  };
```

Replace with:

```typescript
  return {
    active,
    history,
    loading,
    generate,
    buildCustom,
    commit,
    startStarter,
    regenerate,
    discardActive,
    markDayComplete,
    setDayExplanation,
    saveDayReflection,
    refresh,
    clearAll,
  };
```

- [ ] **Step 4: Typecheck + lint**

Run: `npx tsc --noEmit && npx expo lint`
Expected: PASS. (`regenerate` still calls `generate`; signatures are compatible since `focus` is optional.)

- [ ] **Step 5: Commit**

```bash
git add lib/useJourney.ts
git commit -m "feat(journey): add buildCustom/commit/startStarter to useJourney"
```

---

### Task 4: HoldToBegin button component

**Files:**
- Create: `components/HoldToBegin.tsx`

- [ ] **Step 1: Write the component**

Create `components/HoldToBegin.tsx`:

```typescript
import { useCallback } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, {
  cancelAnimation,
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

// Terracotta family, light-locked (matches the home/journey palette).
const C = {
  fill: '#C56A30',
  track: 'rgba(168, 102, 42, 0.10)',
  border: 'rgba(168, 102, 42, 0.32)',
  ink: '#A8662A',
  onFill: '#FFF7EE',
} as const;

const HOLD_MS = 1100;

type Props = {
  label: string;
  onComplete: () => void;
  disabled?: boolean;
};

// Press-and-hold to commit: a terracotta bar fills left-to-right over ~1.1s.
// Releasing early cancels and rewinds. Completion fires a success haptic +
// onComplete. The label brightens to the on-fill color as the bar passes under.
export default function HoldToBegin({ label, onComplete, disabled }: Props) {
  const progress = useSharedValue(0);

  const fire = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onComplete();
  }, [onComplete]);

  const start = () => {
    if (disabled) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    progress.value = withTiming(1, { duration: HOLD_MS, easing: Easing.linear }, finished => {
      if (finished) {
        runOnJS(fire)();
        progress.value = withTiming(0, { duration: 260 });
      }
    });
  };

  const end = () => {
    cancelAnimation(progress);
    progress.value = withTiming(0, { duration: 220, easing: Easing.out(Easing.cubic) });
  };

  const fillStyle = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  return (
    <Pressable
      onPressIn={start}
      onPressOut={end}
      disabled={disabled}
      style={[styles.wrap, { borderColor: C.border, backgroundColor: C.track }, disabled && styles.disabled]}
    >
      <Animated.View style={[styles.fill, { backgroundColor: C.fill }, fillStyle]} pointerEvents="none" />
      <Animated.Text style={[styles.label, { color: C.ink }]}>{label}</Animated.Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: 56,
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.45 },
  fill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    opacity: 0.85,
  },
  label: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 15.5,
    letterSpacing: 0.4,
    includeFontPadding: false,
  },
});
```

- [ ] **Step 2: Typecheck + lint**

Run: `npx tsc --noEmit && npx expo lint`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add components/HoldToBegin.tsx
git commit -m "feat(journey): add HoldToBegin press-and-hold button"
```

---

### Task 5: The create screen `app/journey/new.tsx`

**Files:**
- Create: `app/journey/new.tsx`

This screen has a small state machine: `select` → (`generating` → `reveal`) for custom; starter taps commit directly. It reads `active` to decide whether a replace-confirm is needed, and `user` to gate the custom box for guests.

- [ ] **Step 1: Write the screen**

Create `app/journey/new.tsx`:

```typescript
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import HoldToBegin from '@/components/HoldToBegin';
import { STARTER_JOURNEYS } from '@/constants/StarterJourneys';
import { useJourney } from '@/lib/useJourney';
import { useAuth } from '@/lib/AuthContext';
import { useGate } from '@/lib/GateContext';
import { dayReference, type Journey } from '@/lib/journey/types';

// Light-locked palette, matching app/journey/[day].tsx (light) + onboarding.
const C = {
  bg: ['#FCF7EF', '#F7EDDC', '#F1E3CE'] as const,
  bgFlat: '#FBF5EC',
  lamp: '#E6A258',
  lampCore: '#F2C277',
  ink: '#2A1B10',
  ink2: '#5A4632',
  ink3: '#8A7156',
  ink4: '#B6A088',
  gilt: '#A8662A',
  giltSoft: 'rgba(168, 102, 42, 0.42)',
  hairline: 'rgba(74, 52, 32, 0.12)',
  card: '#FFFDF8',
  cardBorder: 'rgba(120, 80, 40, 0.16)',
  field: 'rgba(168, 102, 42, 0.07)',
  fieldBorder: 'rgba(168, 102, 42, 0.24)',
  placeholder: '#A8927A',
  chip: 'rgba(168, 102, 42, 0.08)',
  chipBorder: 'rgba(168, 102, 42, 0.22)',
  accentGrad: ['#D8814A', '#C56A30', '#AC551E'] as const,
  onAccent: '#FFF7EE',
  actionShadow: '#9A4E1C',
  shadow: '#7A4E22',
};

const EXAMPLE_CHIPS = [
  'I feel anxious about the future',
  'I want to understand who Jesus is',
  'I’m learning to forgive someone',
  'I feel far from God',
];

type Mode =
  | { kind: 'select' }
  | { kind: 'generating' }
  | { kind: 'reveal'; journey: Journey }
  | { kind: 'error'; message: string };

export default function NewJourneyScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { active, buildCustom, commit, startStarter } = useJourney();
  const { user } = useAuth();
  const { exitGuest } = useGate();

  const [focus, setFocus] = useState('');
  const [mode, setMode] = useState<Mode>({ kind: 'select' });

  // Run `proceed` directly, or behind a replace-warning if a journey is active.
  function withReplaceGuard(proceed: () => void) {
    if (!active) {
      proceed();
      return;
    }
    Alert.alert(
      'Start a different journey?',
      `This replaces “${active.title}.” Your progress on it will be lost.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Replace', style: 'destructive', onPress: proceed },
      ],
    );
  }

  function onPickStarter(key: string) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    withReplaceGuard(async () => {
      try {
        await startStarter(key);
        router.replace('/journey/0');
      } catch {
        setMode({ kind: 'error', message: 'Could not start that journey. Please try again.' });
      }
    });
  }

  async function runGenerate() {
    const text = focus.trim();
    if (!text) return;
    setMode({ kind: 'generating' });
    try {
      const journey = await buildCustom({ focus: text });
      setMode({ kind: 'reveal', journey });
    } catch (e) {
      setMode({ kind: 'error', message: e instanceof Error ? e.message : 'Could not shape your journey. Please try again.' });
    }
  }

  function onHoldComplete() {
    if (!user) {
      Alert.alert(
        'Sign in to continue',
        'Sign in to shape a journey in your own words. Starters are always free.',
        [
          { text: 'Not now', style: 'cancel' },
          { text: 'Sign in', onPress: () => exitGuest() },
        ],
      );
      return;
    }
    runGenerate();
  }

  function onBeginRevealed(journey: Journey) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    withReplaceGuard(() => {
      commit(journey);
      router.replace('/journey/0');
    });
  }

  return (
    <View style={[styles.root, { backgroundColor: C.bgFlat }]}>
      <StatusBar style="dark" />
      <LinearGradient colors={C.bg} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFillObject} />
      <Lamp generating={mode.kind === 'generating'} />

      {/* Back chevron */}
      <View style={[styles.topBar, { paddingTop: insets.top + 12 }]}>
        <Pressable
          onPress={() => (mode.kind === 'reveal' ? setMode({ kind: 'select' }) : router.back())}
          hitSlop={14}
          style={styles.backBtn}
        >
          <Ionicons name="chevron-back" size={25} color={C.ink2} />
        </Pressable>
      </View>

      {mode.kind === 'generating' ? (
        <Generating />
      ) : mode.kind === 'reveal' ? (
        <Reveal
          journey={mode.journey}
          insets={insets}
          onBegin={() => onBeginRevealed(mode.journey)}
          onShapeDifferent={runGenerate}
          onEdit={() => setMode({ kind: 'select' })}
        />
      ) : (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
          >
            <Text style={[styles.kicker, { color: C.gilt }]}>BEGIN YOUR JOURNEY</Text>
            <Text style={[styles.heading, { color: C.ink }]}>What do you want to walk through?</Text>

            {/* Starter grid */}
            <View style={styles.grid}>
              {STARTER_JOURNEYS.map(s => (
                <Pressable
                  key={s.key}
                  onPress={() => onPickStarter(s.key)}
                  style={({ pressed }) => [
                    styles.starter,
                    { backgroundColor: C.card, borderColor: C.cardBorder, shadowColor: C.shadow, opacity: pressed ? 0.85 : 1 },
                  ]}
                >
                  <Ionicons name={s.icon as keyof typeof Ionicons.glyphMap} size={20} color={C.gilt} />
                  <Text style={[styles.starterTitle, { color: C.ink }]} numberOfLines={2}>{s.title}</Text>
                  <Text style={[styles.starterBlurb, { color: C.ink3 }]} numberOfLines={2}>{s.blurb}</Text>
                  <Text style={[styles.starterMeta, { color: C.ink4 }]}>{s.days.length} DAYS</Text>
                </Pressable>
              ))}
            </View>

            {/* Custom */}
            <View style={styles.divider}>
              <View style={[styles.dividerLine, { backgroundColor: C.hairline }]} />
              <Text style={[styles.dividerText, { color: C.ink4 }]}>OR IN YOUR OWN WORDS</Text>
              <View style={[styles.dividerLine, { backgroundColor: C.hairline }]} />
            </View>

            {user ? (
              <>
                <TextInput
                  value={focus}
                  onChangeText={setFocus}
                  placeholder="Tell Selah what you’re walking through…"
                  placeholderTextColor={C.placeholder}
                  selectionColor={C.gilt}
                  multiline
                  style={[styles.input, { color: C.ink, backgroundColor: C.field, borderColor: C.fieldBorder }]}
                  textAlignVertical="top"
                />
                <View style={styles.chips}>
                  {EXAMPLE_CHIPS.map(c => (
                    <Pressable
                      key={c}
                      onPress={() => { Haptics.selectionAsync(); setFocus(c); }}
                      style={[styles.chipBtn, { backgroundColor: C.chip, borderColor: C.chipBorder }]}
                    >
                      <Text style={[styles.chipText, { color: C.gilt }]}>{c}</Text>
                    </Pressable>
                  ))}
                </View>
                <View style={styles.holdWrap}>
                  <HoldToBegin label="Hold to begin" onComplete={onHoldComplete} disabled={!focus.trim()} />
                  <Text style={[styles.holdHint, { color: C.ink4 }]}>Press and hold</Text>
                </View>
              </>
            ) : (
              <Pressable
                onPress={() => { Haptics.selectionAsync(); exitGuest(); }}
                style={({ pressed }) => [styles.signInBtn, { borderColor: C.fieldBorder, backgroundColor: C.field, opacity: pressed ? 0.7 : 1 }]}
              >
                <Ionicons name="lock-closed-outline" size={15} color={C.gilt} />
                <Text style={[styles.signInText, { color: C.gilt }]}>Sign in to shape a journey in your own words</Text>
              </Pressable>
            )}

            {mode.kind === 'error' && (
              <Text style={[styles.error, { color: C.gilt }]}>{mode.message}</Text>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

// The lamp glow; swells while generating (the "suspense" breath).
function Lamp({ generating }: { generating: boolean }) {
  const breath = useSharedValue(0.7);
  // Always breathing; a faster, deeper swell while generating reads as "working".
  breath.value = withRepeat(
    withTiming(1, { duration: generating ? 1800 : 4200, easing: Easing.inOut(Easing.quad) }),
    -1,
    true,
  );
  const lampStyle = useAnimatedStyle(() => ({ opacity: (0.5 + breath.value * 0.5) * (generating ? 0.85 : 0.5) }));
  const coreStyle = useAnimatedStyle(() => ({ opacity: (0.5 + breath.value * 0.5) * (generating ? 0.9 : 0.55) }));
  return (
    <>
      <Animated.View style={[styles.lamp, { backgroundColor: C.lamp, shadowColor: C.lamp }, lampStyle]} pointerEvents="none" />
      <Animated.View style={[styles.lampCore, { backgroundColor: C.lampCore, shadowColor: C.lampCore }, coreStyle]} pointerEvents="none" />
    </>
  );
}

function Generating() {
  return (
    <View style={styles.center}>
      <Text style={[styles.generatingText, { color: C.ink2 }]}>Shaping your journey…</Text>
      <Ornament />
    </View>
  );
}

function Reveal({
  journey,
  insets,
  onBegin,
  onShapeDifferent,
  onEdit,
}: {
  journey: Journey;
  insets: { bottom: number };
  onBegin: () => void;
  onShapeDifferent: () => void;
  onEdit: () => void;
}) {
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
    >
      <Text style={[styles.kicker, { color: C.gilt }]}>YOUR JOURNEY</Text>
      <Text style={[styles.revealTitle, { color: C.ink }]}>{journey.title}</Text>
      <Text style={[styles.revealSubtitle, { color: C.ink2 }]}>{journey.subtitle}</Text>
      <Ornament />

      <View style={styles.dayList}>
        {journey.days.map((d, i) => (
          <View key={d.index} style={[styles.dayRow, { borderColor: C.hairline }]}>
            <Text style={[styles.dayNum, { color: C.gilt }]}>{i + 1}</Text>
            <View style={styles.flex}>
              <Text style={[styles.dayTheme, { color: C.ink }]}>{d.theme}</Text>
              <Text style={[styles.dayRef, { color: C.ink3 }]}>{dayReference(d)}</Text>
            </View>
          </View>
        ))}
      </View>

      <Pressable
        onPress={onBegin}
        style={({ pressed }) => [styles.beginShadow, { shadowColor: C.actionShadow }, pressed && styles.beginPressed]}
      >
        <LinearGradient colors={C.accentGrad} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={styles.begin}>
          <Text style={[styles.beginText, { color: C.onAccent }]}>Begin journey</Text>
          <Ionicons name="arrow-forward" size={17} color={C.onAccent} />
        </LinearGradient>
      </Pressable>

      <View style={styles.revealLinks}>
        <Pressable onPress={onShapeDifferent} hitSlop={8}><Text style={[styles.revealLink, { color: C.gilt }]}>Shape a different one</Text></Pressable>
        <Pressable onPress={onEdit} hitSlop={8}><Text style={[styles.revealLinkMuted, { color: C.ink4 }]}>Edit my words</Text></Pressable>
      </View>
    </ScrollView>
  );
}

function Ornament() {
  return (
    <View style={styles.ornament}>
      <View style={[styles.ornRule, { backgroundColor: C.giltSoft }]} />
      <View style={[styles.ornLozenge, { borderColor: C.gilt }]} />
      <View style={[styles.ornRule, { backgroundColor: C.giltSoft }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },

  lamp: {
    position: 'absolute', top: -64, alignSelf: 'center', width: 64, height: 64, borderRadius: 32,
    shadowOpacity: 0.6, shadowRadius: 140, shadowOffset: { width: 0, height: 168 },
  },
  lampCore: {
    position: 'absolute', top: -48, alignSelf: 'center', width: 30, height: 30, borderRadius: 15,
    shadowOpacity: 0.8, shadowRadius: 84, shadowOffset: { width: 0, height: 150 },
  },

  topBar: { flexDirection: 'row', alignItems: 'center', paddingLeft: 10, paddingBottom: 4 },
  backBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },

  content: { paddingHorizontal: 24, paddingTop: 8 },
  kicker: { fontFamily: 'Newsreader_500Medium', fontSize: 11, letterSpacing: 3.2, textAlign: 'center' },
  heading: {
    fontFamily: 'Newsreader_300Light', fontSize: 32, lineHeight: 40, letterSpacing: -0.4,
    textAlign: 'center', marginTop: 14, marginBottom: 26, includeFontPadding: false,
  },

  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14 },
  starter: {
    width: '48%', borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, padding: 16, gap: 8,
    shadowOpacity: 0.07, shadowRadius: 10, shadowOffset: { width: 0, height: 4 },
  },
  starterTitle: { fontFamily: 'Newsreader_500Medium', fontSize: 18, lineHeight: 23, marginTop: 2 },
  starterBlurb: { fontFamily: 'Newsreader_400Regular', fontSize: 13.5, lineHeight: 18 },
  starterMeta: { fontFamily: 'Newsreader_500Medium', fontSize: 9.5, letterSpacing: 1.6, marginTop: 2 },

  divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 30, marginBottom: 18 },
  dividerLine: { flex: 1, height: StyleSheet.hairlineWidth },
  dividerText: { fontFamily: 'Newsreader_500Medium', fontSize: 10, letterSpacing: 2 },

  input: {
    minHeight: 96, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 16, paddingVertical: 14,
    fontFamily: 'Newsreader_400Regular_Italic', fontSize: 18, lineHeight: 26,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  chipBtn: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth },
  chipText: { fontFamily: 'Newsreader_400Regular', fontSize: 13.5 },

  holdWrap: { marginTop: 24, gap: 8 },
  holdHint: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 13, textAlign: 'center' },

  signInBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, height: 56, borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 18,
  },
  signInText: { fontFamily: 'Newsreader_500Medium', fontSize: 14.5, textAlign: 'center' },

  error: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 18 },

  // Generating
  generatingText: { fontFamily: 'Newsreader_300Light_Italic', fontSize: 26, letterSpacing: -0.2, textAlign: 'center' },

  // Reveal
  revealTitle: {
    fontFamily: 'Newsreader_300Light', fontSize: 38, lineHeight: 45, letterSpacing: -0.5,
    textAlign: 'center', marginTop: 16, includeFontPadding: false,
  },
  revealSubtitle: { fontFamily: 'Newsreader_400Regular', fontSize: 16.5, lineHeight: 26, textAlign: 'center', marginTop: 14, paddingHorizontal: 12 },
  dayList: { marginTop: 26 },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth },
  dayNum: { fontFamily: 'Newsreader_500Medium_Italic', fontSize: 16, width: 18, textAlign: 'center' },
  dayTheme: { fontFamily: 'Newsreader_400Regular', fontSize: 18, lineHeight: 24 },
  dayRef: { fontFamily: 'Newsreader_500Medium', fontSize: 11, letterSpacing: 1, marginTop: 3, textTransform: 'uppercase' },

  beginShadow: { borderRadius: 28, marginTop: 30, shadowOpacity: 0.3, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } },
  beginPressed: { opacity: 0.92, transform: [{ scale: 0.99 }] },
  begin: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, height: 56, borderRadius: 28, overflow: 'hidden' },
  beginText: { fontFamily: 'Newsreader_500Medium', fontSize: 16, letterSpacing: 0.2, includeFontPadding: false },
  revealLinks: { alignItems: 'center', gap: 16, marginTop: 22 },
  revealLink: { fontFamily: 'Newsreader_500Medium', fontSize: 15 },
  revealLinkMuted: { fontFamily: 'Newsreader_400Regular', fontSize: 14 },

  // Ornament
  ornament: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 22 },
  ornRule: { width: 28, height: StyleSheet.hairlineWidth },
  ornLozenge: { width: 6, height: 6, borderWidth: 1, transform: [{ rotate: '45deg' }] },
});
```

- [ ] **Step 2: Typecheck + lint**

Run: `npx tsc --noEmit && npx expo lint`
Expected: PASS. (If `s.icon as keyof typeof Ionicons.glyphMap` is flagged, the cast is intentional — the icons are valid Ionicons names.)

- [ ] **Step 3: Run on the simulator and verify the select screen**

Launch the app on the iOS simulator (see the Verification model note re: signing). Temporarily navigate by editing nothing — instead use the home card after Task 6; for an isolated check now, you may deep-link or just confirm it compiles and renders by temporarily pushing from the home card in dev. Verify when reachable:
- Starter grid shows 6 cards (title + blurb + "N DAYS").
- Custom box + 4 chips render; tapping a chip fills the box; "Hold to begin" is disabled until text is present.

Screenshot the select screen.

- [ ] **Step 4: Commit**

```bash
git add app/journey/new.tsx
git commit -m "feat(journey): add the journey create screen (starters + custom + hold + reveal)"
```

---

### Task 6: Wire the home card to open the create screen

**Files:**
- Modify: `components/JourneyCard.tsx`
- Modify: `app/(tabs)/index.tsx`

- [ ] **Step 1: Change `JourneyCard` props + invite behavior**

In `components/JourneyCard.tsx`, replace the `Props` type:

```typescript
type Props = {
  active: Journey | null;
  hasHistory: boolean;
  isGuest: boolean;
  loading?: boolean;
  onContinue: (dayIndex: number) => void;
  onGenerate: () => Promise<unknown>;
  onSignIn: () => void;
};
```

with:

```typescript
type Props = {
  active: Journey | null;
  hasHistory: boolean;
  loading?: boolean;
  onContinue: (dayIndex: number) => void;
  onOpenCreate: () => void;
};
```

- [ ] **Step 2: Replace the component body to remove in-card generation**

Replace the whole `export default function JourneyCard(...) { ... }` body with this (drops the `generating`/`error`/`busy`/guest-generate logic; the invite CTA now just opens the create screen):

```typescript
export default function JourneyCard({
  active,
  hasHistory,
  loading,
  onContinue,
  onOpenCreate,
}: Props) {
  const showInvite = !active;

  const eyebrow = active
    ? 'YOUR JOURNEY'
    : hasHistory
      ? 'WHAT’S NEXT'
      : 'BEGIN YOUR JOURNEY';

  function openCreate() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onOpenCreate();
  }

  return (
    <View style={styles.zone}>
      <Vessel>
        <Text style={[styles.eyebrow, { color: C.gilt }]} numberOfLines={1}>{eyebrow}</Text>

        {loading && showInvite ? (
          <BusyBody label="Your journey" />
        ) : active ? (
          <ActiveBody journey={active} onContinue={onContinue} />
        ) : (
          <InviteBody
            title={hasHistory ? 'Ready for what’s next' : 'A path made for you'}
            body={
              hasHistory
                ? 'Pick a path or shape your own — a little each day.'
                : 'Choose a starting point or tell Selah what you’re walking through.'
            }
            cta={hasHistory ? 'Begin the next journey' : 'Begin your journey'}
            onPress={openCreate}
          />
        )}
      </Vessel>
    </View>
  );
}
```

- [ ] **Step 3: Remove the now-unused `useState` import**

In `components/JourneyCard.tsx`, the top import is:

```typescript
import { useState } from 'react';
```

`useState` is no longer used. Remove that line entirely.

- [ ] **Step 4: Update the home screen usage**

In `app/(tabs)/index.tsx`, find the `JourneyCard` usage:

```tsx
          <JourneyCard
            active={journey}
            hasHistory={journeyHistory.length > 0}
            isGuest={!user}
            loading={journeyLoading}
            onContinue={openJourneyDay}
            onGenerate={() => generateJourneyPlan({ previousTitle: journeyHistory[0]?.title })}
            onSignIn={goToSignIn}
          />
```

Replace with:

```tsx
          <JourneyCard
            active={journey}
            hasHistory={journeyHistory.length > 0}
            loading={journeyLoading}
            onContinue={openJourneyDay}
            onOpenCreate={() => { router.push('/journey/new'); }}
          />
```

- [ ] **Step 5: Remove the now-unused `generate` destructure**

In `app/(tabs)/index.tsx`, find:

```typescript
  const { active: journey, history: journeyHistory, loading: journeyLoading, generate: generateJourneyPlan } = useJourney();
```

Replace with:

```typescript
  const { active: journey, history: journeyHistory, loading: journeyLoading } = useJourney();
```

> Note: `goToSignIn` / `exitGuest` / `user` may now be unused **only if** they aren't referenced elsewhere in `index.tsx`. They ARE still used (e.g. `user` for other cards, `goToSignIn` may not be). After this edit, run the typecheck/lint below; if lint reports `goToSignIn` or `exitGuest` as unused, remove the unused declaration(s) — do not remove `user`, which is used elsewhere.

- [ ] **Step 6: Typecheck + lint**

Run: `npx tsc --noEmit && npx expo lint`
Expected: PASS. Resolve any "unused variable" lint warnings per the note in Step 5.

- [ ] **Step 7: Run on the simulator and verify the full happy path**

On the simulator:
1. From home, tap the journey card → the create screen opens.
2. Tap a starter → lands in Day 1 of that journey (the `[day]` screen).
3. Go back home → the card now shows the active journey ("Begin today's reading").
4. (Signed-in) Open create again → it warns "Start a different journey? … Replace" → cancel keeps the current journey.
5. (Signed-in) Type a custom focus → "Hold to begin" → wait for the breath → reveal shows title + days → "Begin journey" → Day 1.

Screenshot home (active card) + the reveal screen.

- [ ] **Step 8: Commit**

```bash
git add components/JourneyCard.tsx app/(tabs)/index.tsx
git commit -m "feat(journey): open the create screen from the home card"
```

---

### Task 7: "Start a different journey" from the active journey screen

**Files:**
- Modify: `app/journey/[day].tsx`

- [ ] **Step 1: Add a `⋯` action to the top bar**

In `app/journey/[day].tsx`, find the top bar block:

```tsx
      <View style={[styles.topBar, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={() => router.back()} hitSlop={14} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={25} color={p.bone2} />
        </Pressable>
        <ScrollView ref={stripRef} horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
```

Replace with (adds a trailing `⋯` button after the strip; wraps the strip so layout stays centered):

```tsx
      <View style={[styles.topBar, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={() => router.back()} hitSlop={14} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={25} color={p.bone2} />
        </Pressable>
        <ScrollView ref={stripRef} horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
```

Then find the closing of that top bar (the `</ScrollView>` that ends the strip, followed by `</View>`):

```tsx
          </View>
        </ScrollView>
      </View>
```

Replace with (insert the `⋯` Pressable before the top bar closes):

```tsx
          </View>
        </ScrollView>
        <Pressable onPress={startDifferentJourney} hitSlop={14} style={styles.backBtn}>
          <Ionicons name="ellipsis-horizontal" size={22} color={p.bone3} />
        </Pressable>
      </View>
```

- [ ] **Step 2: Add the handler**

In `app/journey/[day].tsx`, find the `openInReader` function:

```typescript
  function openInReader() {
    if (!day) return;
    Haptics.selectionAsync();
    setVerseTarget(day.verseStart, day.verseEnd);
    setLastRead({ bookId: day.bookId, chapter: day.chapter });
    router.replace('/(tabs)/bible');
  }
```

Immediately AFTER it, add:

```typescript
  function startDifferentJourney() {
    Haptics.selectionAsync();
    Alert.alert(
      'Start a different journey?',
      'You can pick a new path or shape your own. We’ll confirm before replacing this one.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Choose new', onPress: () => router.push('/journey/new') },
      ],
    );
  }
```

- [ ] **Step 3: Import `Alert`**

In `app/journey/[day].tsx`, find the `react-native` import block:

```typescript
import {
  ActivityIndicator,
  Dimensions,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
```

Add `Alert,` at the top of the list:

```typescript
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
```

- [ ] **Step 4: Typecheck + lint**

Run: `npx tsc --noEmit && npx expo lint`
Expected: PASS.

- [ ] **Step 5: Run on the simulator and verify**

Open an active journey day → tap `⋯` → "Choose new" → create screen opens → pick a starter → it warns replace → Replace → lands in the new Day 1. Confirm the old journey is gone from the home card (replaced, not archived).

Screenshot the day screen with the `⋯` and the replace alert.

- [ ] **Step 6: Commit**

```bash
git add app/journey/[day].tsx
git commit -m "feat(journey): start a different journey from the active day screen"
```

---

### Task 8: Integration verification + visual polish pass

**Files:** (polish only — files from Tasks 4–5 as needed)

- [ ] **Step 1: Full typecheck + lint**

Run: `npx tsc --noEmit && npx expo lint`
Expected: PASS, zero errors.

- [ ] **Step 2: Boot the app (dev) and confirm the starter integrity guard passes**

Launch in dev on the simulator. If any starter reference were invalid, the `__DEV__` guard from Task 1 would red-screen with a precise message at boot. Expected: app boots normally → the guard passed.

- [ ] **Step 3: End-to-end manual matrix**

Verify each:
- New user (signed in): home card "Begin your journey" → create → starter → Day 1.
- New user (signed in): create → custom focus → hold → reveal → "shape a different one" regenerates → "Begin journey" → Day 1.
- Guest: starters work; custom area shows the "Sign in…" CTA (no hold button).
- Active journey present: both starter-tap and custom-accept show the replace warning; Cancel preserves the current journey.
- Reveal "Edit my words" returns to the select screen with the typed text intact.
- Generation failure (toggle airplane mode mid-generate): the screen shows the error message, not a crash.

- [ ] **Step 4: Visual polish + screenshots**

Per project memory `design-decisive-no-questions` + `selah-design-reference-onboarding`: refine spacing, type scale, the hold-fill feel, the generating "breath," and the reveal rhythm so the screen matches the onboarding/[day] premium bar (Newsreader, warm paper, terracotta primary action, gilt furniture). Capture final screenshots of: select screen, generating, reveal, home with active card.

- [ ] **Step 5: Final commit**

```bash
git add -A
git commit -m "polish(journey): refine create-screen visuals + verify end-to-end"
```

---

## Self-review (completed against the spec)

- **Spec coverage:** dedicated full screen (Task 5) ✓; pre-authored starters, instant/offline (Task 1, Task 5 grid) ✓; custom-only suspense via hold (Task 4, Task 5) ✓; free-text + example chips (Task 5) ✓; focus leads, profile as context (Task 2) ✓; reveal-then-accept with regenerate (Task 5 `Reveal`) ✓; land straight in Day 1 (Task 5 `router.replace('/journey/0')`, Task 6) ✓; re-entry quiet escape + replace confirm (Task 7 + `withReplaceGuard`) ✓; starters free / custom gated for guests (Task 5 `user` branch) ✓; core 6 set (Task 1) ✓; open from home card (Task 6) ✓.
- **Type consistency:** `buildJourneyFromStarter(key, translation, profile)` defined in Task 1, consumed in Task 3; `buildCustom`/`commit`/`startStarter` defined in Task 3, consumed in Task 5; `HoldToBegin` props `{label,onComplete,disabled}` defined in Task 4, used in Task 5; `JourneyCard` prop `onOpenCreate` defined in Task 6 Step 1, used in Step 4. Consistent.
- **No test runner:** intentional — verification is tsc + lint + `__DEV__` guard + simulator (documented up top).
- **Route safety:** `/journey/new` is a static route; expo-router prefers it over the dynamic `[day]` segment, so `[day].tsx`'s `Number(params.day)` never receives `"new"`.
```
