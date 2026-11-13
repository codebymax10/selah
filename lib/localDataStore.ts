import AsyncStorage from '@react-native-async-storage/async-storage';
import { isTranslation, type Translation } from '@/constants/BibleBooks';
import type { AskHistoryItem } from '@/lib/useAskHistory';
import type { ReadingHistoryItem } from '@/lib/useReadingHistory';
import type {
  SavedHighlight,
  SavedInsight,
  SavedNote,
  SavedReflection,
} from '@/lib/useLibrary';
import type { BibleReaderSettings } from '@/lib/useBibleReaderSettings';
import type { NotificationPreference } from '@/lib/useNotificationPreference';
import type { NotificationRhythm } from '@/lib/useNotificationRhythm';
import { EMPTY_JOURNEY_STATE, type Journey, type JourneyState } from '@/lib/journey/types';
import { scopedStorageKey } from '@/lib/localDataScope';

export type LastRead = { bookId: string; chapter: number };

export type LibraryData = {
  highlights: SavedHighlight[];
  notes: SavedNote[];
  reflections: SavedReflection[];
  insights: SavedInsight[];
};

export type LocalDataArea =
  | 'library'
  | 'askHistory'
  | 'readingHistory'
  | 'translation'
  | 'lastRead'
  | 'readerSettings'
  | 'notificationPreference'
  | 'notificationRhythm'
  | 'onboardingProfile'
  | 'journey'
  | 'firstReading'
  | 'roadStops'
  | 'widgetChoice';

type Listener = () => void;

const HIGHLIGHTS_KEY = 'bible_highlights_v2';
const NOTES_KEY = 'bible_notes_v1';
const REFLECTIONS_KEY = 'bible_reflections_v1';
const INSIGHTS_KEY = 'bible_saved_insights_v1';
const ASK_HISTORY_KEY = 'bible_ask_recent_v1';
const READING_HISTORY_KEY = 'bible_reading_history_v1';
const TRANSLATION_KEY = 'bible_translation';
const LAST_READ_KEY = 'bible_last_read_v1';
const READER_SETTINGS_KEY = 'bible_reader_settings_v1';
const NOTIFICATION_KEY = 'selah_notification_preference';
const NOTIFICATION_RHYTHM_KEY = 'selah_notification_rhythm';
export const JOURNEY_STORAGE_KEY = 'selah_journey_v1';
const WIDGET_CHOICE_KEY = 'selah_widget_choice_v1';

const DEFAULT_TRANSLATION: Translation = 'nlt';
const DEFAULT_LAST_READ: LastRead = { bookId: 'genesis', chapter: 1 };
export const DEFAULT_READER_SETTINGS: BibleReaderSettings = {
  theme: 'light',
  font: 'newsreader',
  fontSize: 20,
  lineSpacing: 12,
  layout: 'paragraph',
};
const DEFAULT_NOTIFICATION: NotificationPreference = 'off';
const DEFAULT_RHYTHM: NotificationRhythm = 'morning';

const listeners = new Map<LocalDataArea, Set<Listener>>();

export function subscribeLocalData(area: LocalDataArea, listener: Listener) {
  const set = listeners.get(area) ?? new Set<Listener>();
  set.add(listener);
  listeners.set(area, set);
  return () => {
    set.delete(listener);
  };
}

export function notifyLocalData(area: LocalDataArea) {
  listeners.get(area)?.forEach(listener => listener());
}

function parseStored(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

async function readJson<T>(key: string): Promise<T | null> {
  const storageKey = scopedStorageKey(key);
  try {
    const raw = await AsyncStorage.getItem(storageKey);
    if (raw) return parseStored(raw) as T;
  } catch {
    return null;
  }
  return null;
}

async function writeJson(key: string, value: unknown) {
  const storageKey = scopedStorageKey(key);
  await AsyncStorage.setItem(storageKey, JSON.stringify(value));
}

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? value as T[] : [];
}

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;
}

export async function readLibraryData(): Promise<LibraryData> {
  const [highlights, notes, reflections, insights] = await Promise.all([
    readJson<SavedHighlight[]>(HIGHLIGHTS_KEY),
    readJson<SavedNote[]>(NOTES_KEY),
    readJson<SavedReflection[]>(REFLECTIONS_KEY),
    readJson<SavedInsight[]>(INSIGHTS_KEY),
  ]);
  return {
    highlights: asArray<SavedHighlight>(highlights),
    notes: asArray<SavedNote>(notes),
    reflections: asArray<SavedReflection>(reflections),
    insights: asArray<SavedInsight>(insights),
  };
}

export async function writeLibraryData(data: LibraryData, notify = true) {
  await Promise.all([
    writeJson(HIGHLIGHTS_KEY, data.highlights),
    writeJson(NOTES_KEY, data.notes),
    writeJson(REFLECTIONS_KEY, data.reflections),
    writeJson(INSIGHTS_KEY, data.insights),
  ]);
  if (notify) notifyLocalData('library');
}

export async function clearLibraryData() {
  await writeLibraryData({ highlights: [], notes: [], reflections: [], insights: [] });
}

export async function readAskHistoryData(): Promise<AskHistoryItem[]> {
  const items = asArray<AskHistoryItem>(await readJson<AskHistoryItem[]>(ASK_HISTORY_KEY));
  // Legacy records persisted before follow-ups existed lack the array. One
  // malformed record must never wedge every future sync run or crash the Ask
  // tab, so normalize at the single place both consumers read from.
  return items.map(item => (
    Array.isArray(item.followUps) ? item : { ...item, followUps: [] }
  ));
}

export async function writeAskHistoryData(items: AskHistoryItem[], notify = true) {
  await writeJson(ASK_HISTORY_KEY, items);
  if (notify) notifyLocalData('askHistory');
}

export async function clearAskHistoryData() {
  await writeAskHistoryData([]);
}

export async function readReadingHistoryData(): Promise<ReadingHistoryItem[]> {
  return asArray<ReadingHistoryItem>(await readJson<ReadingHistoryItem[]>(READING_HISTORY_KEY));
}

export async function writeReadingHistoryData(items: ReadingHistoryItem[], notify = true) {
  await writeJson(READING_HISTORY_KEY, items);
  if (notify) notifyLocalData('readingHistory');
}

export async function clearReadingHistoryData() {
  await writeReadingHistoryData([]);
}

export async function readTranslationData(): Promise<Translation> {
  const stored = await readJson<unknown>(TRANSLATION_KEY);
  return isTranslation(stored) ? stored : DEFAULT_TRANSLATION;
}

export async function writeTranslationData(translation: Translation, notify = true) {
  await writeJson(TRANSLATION_KEY, translation);
  if (notify) notifyLocalData('translation');
}

export async function readLastReadData(): Promise<LastRead> {
  const stored = await readJson<Partial<LastRead>>(LAST_READ_KEY);
  if (
    stored &&
    typeof stored.bookId === 'string' &&
    typeof stored.chapter === 'number' &&
    stored.chapter > 0
  ) {
    return { bookId: stored.bookId, chapter: stored.chapter };
  }

  return DEFAULT_LAST_READ;
}

export async function writeLastReadData(lastRead: LastRead, notify = true) {
  await writeJson(LAST_READ_KEY, lastRead);
  if (notify) notifyLocalData('lastRead');
}

export function normalizeReaderSettings(value: unknown): BibleReaderSettings {
  const parsed = typeof value === 'object' && value !== null ? value as Partial<BibleReaderSettings> : {};
  return {
    theme: parsed.theme === 'dark' ? 'dark' : 'light',
    font: parsed.font === 'sourceSerif' || parsed.font === 'system' ? parsed.font : 'newsreader',
    fontSize: clamp(parsed.fontSize, 16, 28, DEFAULT_READER_SETTINGS.fontSize),
    lineSpacing: clamp(parsed.lineSpacing, 8, 18, DEFAULT_READER_SETTINGS.lineSpacing),
    // Paragraph unless the reader explicitly chose verses — a saved settings
    // object from before the Layout toggle existed gets the default too.
    layout: parsed.layout === 'verses' ? 'verses' : DEFAULT_READER_SETTINGS.layout,
  };
}

export async function readReaderSettingsData(): Promise<BibleReaderSettings> {
  return normalizeReaderSettings(await readJson<unknown>(READER_SETTINGS_KEY));
}

export async function writeReaderSettingsData(settings: BibleReaderSettings, notify = true) {
  await writeJson(READER_SETTINGS_KEY, normalizeReaderSettings(settings));
  if (notify) notifyLocalData('readerSettings');
}

export async function readNotificationPreferenceData(): Promise<NotificationPreference> {
  const stored = await readJson<unknown>(NOTIFICATION_KEY);
  if (stored === 'off' || stored === 'daily') return stored;
  if (stored === 'weekly') return 'daily'; // legacy: weekly cadence removed → keep them notified
  return DEFAULT_NOTIFICATION;
}

export async function writeNotificationPreferenceData(
  preference: NotificationPreference,
  notify = true,
) {
  await writeJson(NOTIFICATION_KEY, preference);
  if (notify) notifyLocalData('notificationPreference');
}

export async function readNotificationRhythmData(): Promise<NotificationRhythm> {
  const stored = await readJson<unknown>(NOTIFICATION_RHYTHM_KEY);
  return stored === 'morning' || stored === 'evening' ? stored : DEFAULT_RHYTHM;
}

export async function writeNotificationRhythmData(
  rhythm: NotificationRhythm,
  notify = true,
) {
  await writeJson(NOTIFICATION_RHYTHM_KEY, rhythm);
  if (notify) notifyLocalData('notificationRhythm');
}

function normalizeJourney(value: unknown): Journey | null {
  if (!value || typeof value !== 'object') return null;
  const j = value as Partial<Journey>;
  if (
    typeof j.id !== 'string' ||
    typeof j.title !== 'string' ||
    !Array.isArray(j.days) ||
    j.days.length === 0
  ) {
    return null;
  }
  const days = j.days
    .filter((d): d is Journey['days'][number] =>
      !!d && typeof d.bookId === 'string' && typeof d.chapter === 'number')
    .map((d, index) => ({ ...d, index, completed: !!d.completed }));
  if (days.length === 0) return null;
  return { ...(j as Journey), days };
}

export function normalizeJourneyState(value: unknown): JourneyState {
  if (!value || typeof value !== 'object') return EMPTY_JOURNEY_STATE;
  const s = value as Partial<JourneyState>;
  const paused = Array.isArray(s.paused)
    ? s.paused.map(normalizeJourney).filter((j): j is Journey => j !== null)
    : [];
  return {
    version: 1,
    active: normalizeJourney(s.active),
    history: Array.isArray(s.history)
      ? s.history.map(normalizeJourney).filter((j): j is Journey => j !== null)
      : [],
    ...(paused.length ? { paused } : {}),
    updatedAt: typeof s.updatedAt === 'number' && Number.isFinite(s.updatedAt) ? s.updatedAt : 0,
  };
}

export async function readJourneyData(): Promise<JourneyState> {
  return normalizeJourneyState(await readJson<unknown>(JOURNEY_STORAGE_KEY));
}

export async function writeJourneyData(state: JourneyState, notify = true) {
  await writeJson(JOURNEY_STORAGE_KEY, state);
  if (notify) notifyLocalData('journey');
}

/** A verse the reader set from the Bible reader (More → Set as … widget). */
export type WidgetChosenVerse = {
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  verseEnd?: number;
  text: string;
  translation: Translation;
};

/** The verses the iOS Verse widget shows when set to "Chosen in Selah": one
 *  for the Lock Screen, one for the Home Screen. */
export type WidgetChoice = { lock?: WidgetChosenVerse; home?: WidgetChosenVerse };

function asChosenVerse(value: unknown): WidgetChosenVerse | undefined {
  const v = value as Partial<WidgetChosenVerse> | null;
  return v && typeof v.bookId === 'string' && typeof v.text === 'string'
    && typeof v.chapter === 'number' && typeof v.verse === 'number'
    ? (v as WidgetChosenVerse)
    : undefined;
}

export async function readWidgetChoiceData(): Promise<WidgetChoice> {
  const raw = await readJson<WidgetChoice>(WIDGET_CHOICE_KEY);
  const lock = asChosenVerse(raw?.lock);
  const home = asChosenVerse(raw?.home);
  return { ...(lock ? { lock } : {}), ...(home ? { home } : {}) };
}

// Read-modify-write, so writes queue: setting Lock then Home in quick
// succession must keep both.
let widgetChoiceWrites: Promise<void> = Promise.resolve();

export function writeWidgetChosenVerse(place: keyof WidgetChoice, verse: WidgetChosenVerse): Promise<void> {
  const write = widgetChoiceWrites.then(async () => {
    const current = await readWidgetChoiceData();
    await writeJson(WIDGET_CHOICE_KEY, { ...current, [place]: verse });
    notifyLocalData('widgetChoice');
  });
  widgetChoiceWrites = write.catch(() => {});
  return write;
}

export async function clearJourneyData() {
  await writeJourneyData(EMPTY_JOURNEY_STATE);
}
