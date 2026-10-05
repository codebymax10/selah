// Deep links from the iOS widgets. Every widget tap opens `bibleapp://widget/…`;
// app/+native-intent.tsx swallows the URL before Expo Router can route it (there
// is no /widget screen) and parks the parsed target for WidgetGate, which acts on
// it once the route gate has settled — the same hand-off notification taps use,
// so a cold launch from the lock screen never races the gate's first redirect.
//
// Pure — no React or native imports — so node's test runner can load it.
import { BIBLE_BOOKS } from '../../constants/BibleBooks.ts';

export const WIDGET_LINK_PREFIX = 'bibleapp://widget/';

export type WidgetTarget =
  /** Just open the app, wherever the reader was (the cross). */
  | { action: 'open'; widget: string }
  /** The Home tab (a sealed journey day, a suggested plan). */
  | { action: 'home'; widget: string }
  /** A journey day. */
  | { action: 'journey'; day: number; widget: string }
  /** The journey chooser (no plan yet). */
  | { action: 'journey-new'; widget: string }
  /** A verse, opened and focused in the Bible reader. */
  | { action: 'verse'; bookId: string; chapter: number; verse: number; verseEnd?: number; widget: string }
  /** A chapter in the Bible reader (Continue reading). */
  | { action: 'read'; bookId: string; chapter: number; widget: string };

function positiveInt(value: string | undefined): number | null {
  if (!value || !/^\d{1,4}$/.test(value)) return null;
  const n = Number(value);
  return n >= 1 ? n : null;
}

function knownChapter(bookId: string | undefined, chapter: number | null): chapter is number {
  const book = BIBLE_BOOKS.find(b => b.id === bookId);
  return !!book && chapter != null && chapter <= book.chapters;
}

function parseQuery(query: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const pair of query.split('&')) {
    if (!pair) continue;
    const eq = pair.indexOf('=');
    const key = eq === -1 ? pair : pair.slice(0, eq);
    const raw = eq === -1 ? '' : pair.slice(eq + 1);
    try {
      out[decodeURIComponent(key)] = decodeURIComponent(raw.replace(/\+/g, '%20'));
    } catch {
      // A malformed escape drops just that pair.
    }
  }
  return out;
}

/** The widget target a URL encodes, or null for any non-widget (or malformed) URL. */
export function parseWidgetLink(url: string): WidgetTarget | null {
  if (typeof url !== 'string' || !url.startsWith(WIDGET_LINK_PREFIX)) return null;
  const rest = url.slice(WIDGET_LINK_PREFIX.length);
  const q = rest.indexOf('?');
  const action = (q === -1 ? rest : rest.slice(0, q)).replace(/\/+$/, '');
  const params = parseQuery(q === -1 ? '' : rest.slice(q + 1));
  const widget = /^[a-z_]{1,24}$/.test(params.src ?? '') ? params.src : 'unknown';

  switch (action) {
    case 'open':
      return { action, widget };
    case 'home':
      return { action, widget };
    case 'journey-new':
      return { action, widget };
    case 'journey': {
      const day = params.day != null && /^\d{1,3}$/.test(params.day) ? Number(params.day) : null;
      return day == null ? { action: 'home', widget } : { action, day, widget };
    }
    case 'verse': {
      const chapter = positiveInt(params.chapter);
      const verse = positiveInt(params.verse);
      const verseEnd = positiveInt(params.end);
      if (!knownChapter(params.book, chapter) || verse == null) return { action: 'home', widget };
      return {
        action,
        bookId: params.book,
        chapter,
        verse,
        ...(verseEnd != null && verseEnd > verse ? { verseEnd } : {}),
        widget,
      };
    }
    case 'read': {
      const chapter = positiveInt(params.chapter);
      if (!knownChapter(params.book, chapter)) return { action: 'home', widget };
      return { action, bookId: params.book, chapter, widget };
    }
    default:
      // A link from a newer widget than this app knows: still just open the app.
      return { action: 'home', widget };
  }
}

function query(params: Record<string, string | number | undefined>): string {
  const pairs = Object.entries(params)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return pairs.length ? `?${pairs.join('&')}` : '';
}

// Builders for the snapshot. The widget appends its own `src=` for analytics.
export const widgetLinks = {
  open: () => `${WIDGET_LINK_PREFIX}open`,
  home: () => `${WIDGET_LINK_PREFIX}home`,
  journey: (day: number) => `${WIDGET_LINK_PREFIX}journey${query({ day })}`,
  journeyNew: () => `${WIDGET_LINK_PREFIX}journey-new`,
  verse: (v: { bookId: string; chapter: number; verse: number; verseEnd?: number }) =>
    `${WIDGET_LINK_PREFIX}verse${query({
      book: v.bookId,
      chapter: v.chapter,
      verse: v.verse,
      end: v.verseEnd && v.verseEnd > v.verse ? v.verseEnd : undefined,
    })}`,
  read: (bookId: string, chapter: number) => `${WIDGET_LINK_PREFIX}read${query({ book: bookId, chapter })}`,
};
