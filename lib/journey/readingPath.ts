import { READING_PATH, type PathSection } from '@/constants/bookJourneys/path';
import { STARTER_JOURNEYS } from '@/constants/StarterJourneys';
import { daySealedToday, type Journey } from '@/lib/journey/types';

// Where the reader stands on the reading path, derived from the journeys they
// already have (the active plan and finished history), so the road needs no
// state of its own: a chapter stop is done when its book journey's day is
// complete, the current stop is the active book's next day (or the first stop
// not yet done), and special stops and milestones light up once the road has
// passed them. Pure: no React, no storage.

export type StopState = 'done' | 'current' | 'locked';

export type PathNode =
  | { kind: 'part'; key: string; number: number; title: string; reached: boolean }
  | {
      kind: 'chapter';
      key: string;
      chapter: number;
      label: string;
      /** The book journey's day index for this chapter, when the guide exists. */
      dayIndex: number | null;
      theme: string | null;
      hook: string | null;
      state: StopState;
    }
  | { kind: 'quiz'; key: string; label: string; detail: string; state: StopState }
  | { kind: 'detour'; key: string; label: string; detail: string; state: StopState }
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
  sections: PathSectionView[];
  /** Key of the stop the reader is on, if any. */
  currentKey: string | null;
  /** Today's chapter is already read; the current stop opens tomorrow. */
  restingUntilTomorrow: boolean;
};

function journeyFor(section: PathSection, active: Journey | null, history: Journey[]): { journey: Journey | null; isActive: boolean } {
  if (!section.starterKey) return { journey: null, isActive: false };
  if (active?.starterKey === section.starterKey) return { journey: active, isActive: true };
  return { journey: history.find(j => j.starterKey === section.starterKey) ?? null, isActive: false };
}

export type ReadingPathOptions = {
  /** The reader is on a plan that isn't on the road (a short or custom plan):
   *  show progress but no current stop, so the road never offers to replace it. */
  quiet?: boolean;
};

export function buildReadingPath(
  active: Journey | null,
  history: Journey[],
  now: Date = new Date(),
  options: ReadingPathOptions = {},
): ReadingPathView {
  // First pass: chapter completion per section, and which chapter is current.
  const prepared = READING_PATH.map(section => {
    const { journey, isActive } = journeyFor(section, active, history);
    const starter = section.starterKey ? STARTER_JOURNEYS.find(s => s.key === section.starterKey) ?? null : null;
    const chapters: { chapter: number; dayIndex: number | null; done: boolean; theme: string | null; hook: string | null }[] = [];
    for (let c = section.firstChapter; c <= section.lastChapter; c++) {
      const i = c - section.firstChapter;
      const authored = starter?.days[i] ?? null;
      const day = journey?.days[i] ?? null;
      chapters.push({
        chapter: c,
        dayIndex: authored ? i : null,
        done: !!day?.completed,
        theme: authored?.theme ?? null,
        hook: authored?.hook ?? null,
      });
    }
    return { section, isActive, journey, chapters };
  });

  let current: { sectionKey: string; chapter: number } | null = null;
  const activeSection = prepared.find(s => s.isActive);
  if (options.quiet) {
    // No current stop at all.
  } else if (activeSection) {
    const next = activeSection.chapters.find(c => !c.done);
    if (next) current = { sectionKey: activeSection.section.key, chapter: next.chapter };
  }
  if (!current && !options.quiet) {
    for (const s of prepared) {
      const next = s.chapters.find(c => !c.done);
      if (next) { current = { sectionKey: s.section.key, chapter: next.chapter }; break; }
    }
  }

  const restingUntilTomorrow = !!(activeSection?.journey && current?.sectionKey === activeSection.section.key &&
    daySealedToday(activeSection.journey, now));

  // Second pass: lay out each section's stops in road order.
  let currentKey: string | null = null;
  const sections: PathSectionView[] = prepared.map(({ section, isActive, chapters }) => {
    const nodes: PathNode[] = [];
    const isCurrentSection = current?.sectionKey === section.key;
    chapters.forEach(({ chapter, dayIndex, done, theme, hook }) => {
      const partIndex = section.parts.findIndex(p => p.fromChapter === chapter);
      // The book's title page names its first stretch; signs mark later turns.
      if (partIndex > 0) {
        nodes.push({
          kind: 'part',
          key: `${section.key}:part:${partIndex}`,
          number: partIndex + 1,
          title: section.parts[partIndex].title,
          reached: false,
        });
      }
      const isCurrent = isCurrentSection && current!.chapter === chapter;
      const key = `${section.key}:${chapter}`;
      if (isCurrent) currentKey = key;
      nodes.push({
        kind: 'chapter', key, chapter, label: `${section.bookName} ${chapter}`, dayIndex, theme, hook,
        state: isCurrent ? 'current' : done ? 'done' : 'locked',
      });
      for (const special of section.specials.filter(s => s.afterChapter === chapter)) {
        nodes.push(special.kind === 'quiz'
          ? { kind: 'quiz', key: `${key}:quiz`, label: 'Quick quiz', detail: special.covers, state: 'locked' }
          : { kind: 'detour', key: `${key}:detour`, label: `Detour · ${special.ref}`, detail: special.title, state: 'locked' });
      }
    });
    const chaptersDone = chapters.filter(c => c.done).length;
    const allDone = chaptersDone === chapters.length;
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
      chapterCount: chapters.length,
      isActive,
      state: allDone ? 'done' : isCurrentSection ? 'current' : 'upcoming',
    };
  });

  // A part heading or special stop counts as passed once any later chapter on
  // the road is done or current. Walk the whole road backwards.
  let laterReached = false;
  for (let s = sections.length - 1; s >= 0; s--) {
    const nodes = sections[s].nodes;
    for (let n = nodes.length - 1; n >= 0; n--) {
      const node = nodes[n];
      if (node.kind === 'chapter') {
        if (node.state !== 'locked') laterReached = true;
      } else if (node.kind === 'part') {
        node.reached = laterReached;
      } else if (node.kind === 'quiz' || node.kind === 'detour') {
        node.state = laterReached ? 'done' : 'locked';
      }
    }
  }

  return { sections, currentKey, restingUntilTomorrow };
}
