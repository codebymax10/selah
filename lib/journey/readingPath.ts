import { READING_PATH, type PathSection } from '@/constants/bookJourneys/path';
import { STARTER_JOURNEYS } from '@/constants/StarterJourneys';
import { daySealedToday, type Journey } from '@/lib/journey/types';
import { isBookJourney } from '@/constants/StarterJourneys';

// Where the reader stands on the reading path, derived from the journeys they
// already have (the active plan and finished history), so the road needs no
// state of its own: a chapter stop is done when its book journey's day is
// complete, the current stop is the active book's next day (or the first stop
// not yet done), and special stops and milestones light up once the road has
// passed them. Pure: no React, no storage.

export type StopState = 'done' | 'current' | 'locked';
/** A quiz or detour: locked until the road reaches it, then open until the
 *  reader plays it (or marks the detour done). */
export type SpecialState = 'locked' | 'open' | 'done';

export type PathNode =
  | {
      kind: 'chapter';
      key: string;
      chapter: number;
      label: string;
      /** What the stop's token shows: the reading day in its plan ("3", set
       *  under a small DAY), or the chapter when no plan day exists yet. */
      seal: string;
      /** The seal is a day number (drawn with a DAY caption), not a chapter. */
      sealIsDay: boolean;
      /** The book journey's day index for this chapter, when the guide exists. */
      dayIndex: number | null;
      theme: string | null;
      hook: string | null;
      state: StopState;
      /** The latest chapter the reader finished today on the active plan. The
       *  road marks it so a finished day reads as finished, not as one still
       *  waiting to be read. */
      readToday: boolean;
    }
  // A diamond's caption is `label  ·  detail`: "Quick quiz · Mark 1–2",
  // "Detour · Jonah 1–2". The stop's own title is kept for its screen.
  | { kind: 'quiz'; key: string; label: string; detail: string; title: string; state: SpecialState }
  | { kind: 'detour'; key: string; label: string; detail: string; title: string; state: SpecialState }
  | { kind: 'milestone'; key: string; title: string; initial: string; state: StopState };

export type PathSectionView = {
  section: PathSection;
  nodes: PathNode[];
  chaptersDone: number;
  chapterCount: number;
  /** The section's book journey is the reader's active plan. */
  isActive: boolean;
  state: 'done' | 'current' | 'upcoming';
};

export type ReadingPathView = {
  /** 'plan' = a short or custom plan drawn as its own road; 'road' = the big
   *  road (Mark, Acts, Philippians). */
  mode: 'road' | 'plan';
  sections: PathSectionView[];
  /** Key of the stop the reader is on, if any. */
  currentKey: string | null;
  /** Today's chapter is already read; the current stop opens tomorrow. */
  restingUntilTomorrow: boolean;
  /** Key of the chapter the reader finished today (the one marked readToday). */
  readTodayKey: string | null;
  /** Where the light and today's card sit: today's chapter, or, once the day
   *  is done, the chapter read today (so the card talks about what it points at). */
  lampKey: string | null;
};

// The plan section's key: a short or custom plan drawn as its own road.
export const PLAN_SECTION_KEY = 'plan';

function journeyFor(
  section: PathSection,
  active: Journey | null,
  history: Journey[],
  paused: Journey[],
): { journey: Journey | null; isActive: boolean } {
  if (section.key === PLAN_SECTION_KEY) return { journey: active, isActive: true };
  if (!section.starterKey) return { journey: null, isActive: false };
  if (active?.starterKey === section.starterKey) return { journey: active, isActive: true };
  // A book set aside for a short plan still shows how far the reader got.
  const set = paused.find(j => j.starterKey === section.starterKey)
    ?? history.find(j => j.starterKey === section.starterKey);
  return { journey: set ?? null, isActive: false };
}

/** A short or custom plan as a road of its own: a stop a day, no quizzes or
 *  detours, a milestone at the end. */
function planSection(plan: Journey): PathSection {
  return {
    key: PLAN_SECTION_KEY,
    starterKey: plan.starterKey ?? null,
    bookName: 'Day',
    title: plan.title,
    subtitle: plan.subtitle,
    firstChapter: 1,
    lastChapter: plan.days.length,
    specials: [],
    milestone: 'Plan complete',
    goal: 'Finish the plan',
    initial: (plan.title.trim().charAt(0) || 'S').toUpperCase(),
    noun: 'day',
  };
}

type RoadStop = {
  chapter: number;
  key: string;
  label: string;
  dayIndex: number | null;
  done: boolean;
  theme: string | null;
  hook: string | null;
  /** The last stop of its chapter: specials after the chapter follow it. */
  endsChapter: boolean;
};

export type ReadingPathOptions = {
  /** The reader is on a plan that isn't on the road (a short or custom plan):
   *  show progress but no current stop, so the road never offers to replace it. */
  quiet?: boolean;
  /** Quizzes and detours the reader has finished (stop key → when). */
  stopsDone?: Readonly<Record<string, number>>;
  /** Journeys the reader paused (a book set aside for a short plan keeps its
   *  progress on the road). */
  paused?: Journey[];
};

export function buildReadingPath(
  active: Journey | null,
  history: Journey[],
  now: Date = new Date(),
  options: ReadingPathOptions = {},
): ReadingPathView {
  // A short or custom plan replaces the big road with a road of its own.
  const planMode = active != null && !isBookJourney(active);
  const roadSections = planMode ? [planSection(active)] : READING_PATH;
  const paused = options.paused ?? [];

  // First pass: chapter completion per section, and which chapter is current.
  const prepared = roadSections.map(section => {
    const { journey, isActive } = journeyFor(section, active, history, paused);
    const starter = section.starterKey ? STARTER_JOURNEYS.find(s => s.key === section.starterKey) ?? null : null;
    // A stop per reading day. A book reads a chapter a day, except where its
    // plan splits a chapter into short days (Mark 1 is four on journeys
    // started from Nov 26, 2026): those get a stop each, keyed by verse. The
    // reader's own plan decides, so a plan started on the whole-chapter
    // edition keeps its one Mark 1 stop.
    const authoredDays = section.key === PLAN_SECTION_KEY ? journey?.days ?? [] : journey?.days ?? starter?.days ?? [];
    const chapters: RoadStop[] = [];
    for (let c = section.firstChapter; c <= section.lastChapter; c++) {
      const i = c - section.firstChapter;
      if (section.key === PLAN_SECTION_KEY) {
        // A plan's stops read its own days (custom plans have no starter).
        const day = journey?.days[i] ?? null;
        chapters.push({ chapter: c, key: `${section.key}:${c}`, label: `${section.bookName} ${c}`, dayIndex: day ? i : null, done: !!day?.completed, theme: day?.theme ?? null, hook: day?.hook ?? null, endsChapter: true });
        continue;
      }
      const parts = authoredDays
        .map((d, index) => ({ d, index }))
        .filter(({ d }) => d.chapter === c && (d.bookName === section.bookName || d.bookId === section.key));
      if (parts.length <= 1) {
        const at = parts[0]?.index ?? null;
        const authored = at != null ? authoredDays[at] : null;
        const day = at != null ? journey?.days[at] ?? null : null;
        chapters.push({ chapter: c, key: `${section.key}:${c}`, label: `${section.bookName} ${c}`, dayIndex: authored ? at : null, done: !!day?.completed, theme: authored?.theme ?? null, hook: authored?.hook ?? null, endsChapter: true });
        continue;
      }
      parts.forEach(({ d, index }, k) => {
        const day = journey?.days[index] ?? null;
        const verses = d.verseEnd != null ? `${d.verseStart}–${d.verseEnd}` : `${d.verseStart}–`;
        chapters.push({
          chapter: c,
          // The first part keeps the chapter's key, so a stop key never
          // changes meaning for the first stop of the road.
          key: k === 0 ? `${section.key}:${c}` : `${section.key}:${c}.${d.verseStart}`,
          label: `${section.bookName} ${c}:${verses}`,
          dayIndex: index,
          done: !!day?.completed,
          theme: d.theme ?? null,
          hook: d.hook ?? null,
          endsChapter: k === parts.length - 1,
        });
      });
    }
    return { section, isActive, journey, chapters };
  });

  let current: { sectionKey: string; key: string } | null = null;
  const activeSection = prepared.find(s => s.isActive);
  if (options.quiet) {
    // No current stop at all.
  } else if (activeSection) {
    const next = activeSection.chapters.find(c => !c.done);
    if (next) current = { sectionKey: activeSection.section.key, key: next.key };
  }
  if (!current && !options.quiet) {
    for (const s of prepared) {
      const next = s.chapters.find(c => !c.done);
      if (next) { current = { sectionKey: s.section.key, key: next.key }; break; }
    }
  }

  // The stop finished today on the active plan, if any.
  let readTodayKey: string | null = null;
  let restingUntilTomorrow = false;
  if (activeSection?.journey) {
    const { journey, chapters, section } = activeSection;
    const sealed = daySealedToday(journey, now);
    const at = sealed ? journey.days.indexOf(sealed) : -1;
    if (at >= 0) readTodayKey = chapters.find(c => c.dayIndex === at)?.key ?? null;
    restingUntilTomorrow = !!sealed && current?.sectionKey === section.key;
  }

  // Second pass: lay out each section's stops in road order.
  let currentKey: string | null = null;
  const sections: PathSectionView[] = prepared.map(({ section, isActive, chapters }) => {
    const nodes: PathNode[] = [];
    const isCurrentSection = current?.sectionKey === section.key;
    chapters.forEach(({ chapter, key, label, dayIndex, done, theme, hook, endsChapter }) => {
      const isCurrent = isCurrentSection && current!.key === key;
      if (isCurrent) currentKey = key;
      // Stops are numbered by reading day ("Day 3"), the way the day screen
      // counts them, not by verse ("1:21"): a split chapter's short days and
      // a whole-chapter plan both read 1, 2, 3… Each book is its own plan, so
      // Acts starts again at Day 1. The verse stays on the stop's card.
      const sealIsDay = dayIndex != null;
      const seal = sealIsDay ? String(dayIndex + 1) : String(chapter);
      nodes.push({
        kind: 'chapter', key, chapter, label, seal, sealIsDay, dayIndex, theme, hook,
        state: isCurrent ? 'current' : done ? 'done' : 'locked',
        readToday: key === readTodayKey && done,
      });
      if (!endsChapter) return;
      // Specials are keyed by chapter ('mark:1:quiz'), whichever stop ends it.
      const chapterKey = `${section.key}:${chapter}`;
      for (const special of section.specials.filter(s => s.afterChapter === chapter)) {
        nodes.push(special.kind === 'quiz'
          ? { kind: 'quiz', key: `${chapterKey}:quiz`, label: 'Quick quiz', detail: special.covers, title: special.title, state: 'locked' }
          : { kind: 'detour', key: `${chapterKey}:detour`, label: 'Detour', detail: special.ref, title: special.title, state: 'locked' });
      }
    });
    // Counted in chapters ("3 of 16"): a split chapter is done once its last
    // part is.
    const chapterStops = chapters.filter(c => c.endsChapter);
    const chaptersDone = chapterStops.filter(c => chapters.every(o => o.chapter !== c.chapter || o.done)).length;
    const allDone = chapters.every(c => c.done);
    nodes.push({
      kind: 'milestone',
      key: `${section.key}:milestone`,
      title: allDone ? section.milestone : section.goal,
      initial: section.initial,
      state: allDone ? 'done' : 'locked',
    });
    return {
      section,
      nodes,
      chaptersDone,
      chapterCount: chapterStops.length,
      isActive,
      state: allDone ? 'done' : isCurrentSection ? 'current' : 'upcoming',
    };
  });

  // A special stop opens once any later chapter on the road is done or
  // current (its chapter is read), and is done once played. Walk the whole
  // road backwards.
  const stopsDone = withLegacyStopKeys(options.stopsDone ?? {});
  let laterReached = false;
  for (let s = sections.length - 1; s >= 0; s--) {
    const nodes = sections[s].nodes;
    for (let n = nodes.length - 1; n >= 0; n--) {
      const node = nodes[n];
      if (node.kind === 'chapter') {
        if (node.state !== 'locked') laterReached = true;
      } else if (node.kind === 'quiz' || node.kind === 'detour') {
        node.state = !laterReached ? 'locked' : stopsDone[node.key] ? 'done' : 'open';
      }
    }
  }

  const lampKey = restingUntilTomorrow && readTodayKey ? readTodayKey : currentKey;
  return { mode: planMode ? 'plan' : 'road', sections, currentKey, restingUntilTomorrow, readTodayKey, lampKey };
}

// Stops that moved: the first quiz was after Mark 2 until Nov 2026, so a
// reader who already played it there keeps it done on Day 1.
const LEGACY_STOP_KEYS: Record<string, string> = { 'mark:1:quiz': 'mark:2:quiz' };

function withLegacyStopKeys(done: Readonly<Record<string, number>>): Readonly<Record<string, number>> {
  let out: Record<string, number> | null = null;
  for (const [key, legacy] of Object.entries(LEGACY_STOP_KEYS)) {
    if (done[key] == null && done[legacy] != null) {
      out = out ?? { ...done };
      out[key] = done[legacy];
    }
  }
  return out ?? done;
}
