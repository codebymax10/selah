export type SupabaseErrorLike = {
  message?: string;
  code?: string;
  details?: string;
  hint?: string;
};

export type SupabaseResult<T> = {
  data: T;
  error: SupabaseErrorLike | null;
};

export type SyncErrorInfo = {
  operation: string;
  message: string;
  code: string | null;
};

export class SyncOperationError extends Error {
  readonly operation: string;
  readonly code: string | null;
  readonly details: string | null;
  readonly hint: string | null;

  constructor(operation: string, error: SupabaseErrorLike) {
    const message = error.message?.trim() || 'Unknown Supabase error';
    const codeSuffix = error.code ? ` (${error.code})` : '';
    super(`Sync operation "${operation}" failed${codeSuffix}: ${message}`);
    this.name = 'SyncOperationError';
    this.operation = operation;
    this.code = error.code ?? null;
    this.details = error.details ?? null;
    this.hint = error.hint ?? null;
  }
}

export function requireSupabaseData<T>(operation: string, result: SupabaseResult<T>): T {
  if (result.error) throw new SyncOperationError(operation, result.error);
  return result.data;
}

export function toSyncErrorInfo(error: unknown, fallbackOperation = 'user data sync'): SyncErrorInfo {
  if (error instanceof SyncOperationError) {
    return {
      operation: error.operation,
      message: error.message,
      code: error.code,
    };
  }

  return {
    operation: fallbackOperation,
    message: error instanceof Error ? error.message : String(error),
    code: null,
  };
}

export type DirtyArea = 'profile' | 'preferences' | 'progress' | 'library' | 'askHistory';
export type DirtyVersions = Partial<Record<DirtyArea, number>>;

export function clearMatchingDirtyVersions(
  current: DirtyVersions,
  completedSnapshot: DirtyVersions,
): DirtyVersions {
  const next = { ...current };
  for (const area of Object.keys(completedSnapshot) as DirtyArea[]) {
    if (next[area] === completedSnapshot[area]) delete next[area];
  }
  return next;
}

export function hasDirtyVersions(versions: DirtyVersions): boolean {
  return Object.keys(versions).length > 0;
}

export type ScalarSyncAction = {
  applyRemote: boolean;
  pushLocal: boolean;
};

/**
 * Decide the direction for a single-row, last-write-wins area such as profile,
 * preferences, or reading progress.
 *
 * A clean local copy is only a cache of the server row, so a background sync
 * may hydrate it but must never upload it. A dirty-at-start copy is the local
 * mutation this pass is responsible for uploading. A mutation made after the
 * pass took its snapshot blocks hydration and remains dirty for the follow-up
 * pass, preventing the fetched remote value from clobbering an in-flight edit.
 */
export function resolveScalarSyncAction(args: {
  remoteExists: boolean;
  bootstrapLocal: boolean;
  dirtyAtStart: number | undefined;
  dirtyNow: number | undefined;
}): ScalarSyncAction {
  const wasDirtyAtStart = args.dirtyAtStart !== undefined;
  const isDirtyNow = args.dirtyNow !== undefined;
  return {
    applyRemote:
      args.remoteExists &&
      !args.bootstrapLocal &&
      !wasDirtyAtStart &&
      !isDirtyNow,
    pushLocal: args.bootstrapLocal || !args.remoteExists || wasDirtyAtStart,
  };
}

export type PendingRemoteDelete =
  | {
      id: string;
      kind: 'clientId';
      table: 'reflections' | 'saved_insights' | 'ask_history';
      clientId: string;
    }
  | {
      id: string;
      kind: 'highlight';
      bookId: string;
      chapter: number;
      verse: number;
      translation: string;
      before: number;
    }
  | {
      id: string;
      kind: 'note';
      clientId: string;
      before: number;
    }
  | {
      id: string;
      kind: 'clearAskHistory';
      before: number;
    }
  | {
      id: string;
      kind: 'clearLibrary';
      before: number;
    };

type LibraryForDeletes<
  H extends {
    bookId: string;
    chapter: number;
    verse: number;
    translation: string;
    savedAt: number;
  },
  N extends { id: string; savedAt: number },
  R extends { id: string; savedAt: number },
  I extends { id: string; savedAt: number },
> = {
  highlights: H[];
  notes: N[];
  reflections: R[];
  insights: I[];
};

export function applyPendingDeletes<
  H extends {
    bookId: string;
    chapter: number;
    verse: number;
    translation: string;
    savedAt: number;
  },
  N extends { id: string; savedAt: number },
  R extends { id: string; savedAt: number },
  I extends { id: string; savedAt: number },
  A extends { id: string; createdAt: number },
>(
  library: LibraryForDeletes<H, N, R, I>,
  askHistory: A[],
  pending: PendingRemoteDelete[],
): { library: LibraryForDeletes<H, N, R, I>; askHistory: A[] } {
  let nextLibrary = library;
  let nextAskHistory = askHistory;

  for (const deletion of pending) {
    switch (deletion.kind) {
      case 'clearLibrary':
        nextLibrary = {
          highlights: nextLibrary.highlights.filter(item => item.savedAt >= deletion.before),
          notes: nextLibrary.notes.filter(item => item.savedAt >= deletion.before),
          reflections: nextLibrary.reflections.filter(item => item.savedAt >= deletion.before),
          insights: nextLibrary.insights.filter(item => item.savedAt >= deletion.before),
        };
        break;
      case 'clearAskHistory':
        nextAskHistory = nextAskHistory.filter(item => item.createdAt >= deletion.before);
        break;
      case 'highlight':
        nextLibrary = {
          ...nextLibrary,
          highlights: nextLibrary.highlights.filter(item => !(
            item.bookId === deletion.bookId &&
            item.chapter === deletion.chapter &&
            item.verse === deletion.verse &&
            item.translation === deletion.translation &&
            item.savedAt < deletion.before
          )),
        };
        break;
      case 'note':
        nextLibrary = {
          ...nextLibrary,
          notes: nextLibrary.notes.filter(item => (
            item.id !== deletion.clientId || item.savedAt >= deletion.before
          )),
        };
        break;
      case 'clientId':
        if (deletion.table === 'ask_history') {
          nextAskHistory = nextAskHistory.filter(item => item.id !== deletion.clientId);
        } else if (deletion.table === 'reflections') {
          nextLibrary = {
            ...nextLibrary,
            reflections: nextLibrary.reflections.filter(item => item.id !== deletion.clientId),
          };
        } else {
          nextLibrary = {
            ...nextLibrary,
            insights: nextLibrary.insights.filter(item => item.id !== deletion.clientId),
          };
        }
        break;
    }
  }

  return { library: nextLibrary, askHistory: nextAskHistory };
}

export function retryDelayMs(attempt: number): number {
  const safeAttempt = Math.max(0, Math.floor(attempt));
  return Math.min(60_000, 2_000 * (2 ** Math.min(safeAttempt, 5)));
}
