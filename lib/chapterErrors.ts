// Chapter-fetch failures a retry cannot fix. Dependency-free so both
// lib/bibleApi.ts (node-tested) and the lazily loaded proxy can share them.

// The server refused the read: the daily api.bible budget is spent until UTC
// midnight. Carries the server's copy so the reader can say so instead of
// showing a connection error with Retry.
export class ChapterUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ChapterUnavailableError';
  }
}

// A prefetch asked for a chapter the server has not cached. Expected and
// silent: the real read fetches it when the reader opens the chapter.
export class ChapterNotPrefetchedError extends Error {
  constructor() {
    super('Chapter not cached');
    this.name = 'ChapterNotPrefetchedError';
  }
}
