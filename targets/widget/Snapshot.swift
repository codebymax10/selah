import Foundation

// The data the app hands the widgets. Mirrors lib/widgets/widgetSnapshot.ts
// exactly — change both together. The app writes it to the shared App Group
// (modules/liquid-glass/ios/SelahWidgetsModule.swift) and reloads every
// timeline; the widgets only read it.

struct WidgetSnapshot: Decodable {
  let v: Int
  let writtenAt: Double
  let days: [DailyVerse]
  /// Verse of the Day, one per day ahead (optional: older app builds don't
  /// write it).
  let votd: [DailyVerse]?
  /// Verses set from the Bible reader (More → Set as … widget).
  let chosen: ChosenVerses?
  /// Saved verses, kept only so a widget pinned to one under the old picker
  /// keeps showing it.
  let saved: [SavedVerse]
  let journey: [JourneyEntry]
  let lastRead: LastRead?
}

struct DailyVerse: Decodable {
  /// Local calendar day, yyyy-MM-dd.
  let date: String
  let label: String
  let text: String
  let reference: String
  let link: String
}

struct SavedVerse: Decodable {
  let id: String
  let text: String
  let reference: String
  let link: String
}

struct PlainVerse: Decodable {
  let text: String
  let reference: String
  let link: String
}

struct ChosenVerses: Decodable {
  let lock: PlainVerse?
  let home: PlainVerse?
}

struct JourneyCard: Decodable {
  /// active | rest | next | invite — the Home JourneyCard's states.
  let kind: String
  let eyebrow: String
  let title: String
  let body: String?
  let meta: String?
  let reference: String?
  let cta: String?
  let dayNumber: Int?
  let totalDays: Int?
  let completedDays: Int?
  let link: String
}

struct JourneyEntry: Decodable {
  /// Local calendar day the card starts showing, yyyy-MM-dd.
  let from: String
  let card: JourneyCard
}

struct LastRead: Decodable {
  let reference: String
  let short: String
  let link: String
}

enum SnapshotStore {
  static let appGroup = "group.com.selahbible.reader"
  static let key = "selah.widgets.snapshot"

  static func load() -> WidgetSnapshot? {
    guard
      let json = UserDefaults(suiteName: appGroup)?.string(forKey: key),
      let data = json.data(using: .utf8)
    else { return nil }
    return try? JSONDecoder().decode(WidgetSnapshot.self, from: data)
  }
}

enum DayKey {
  /// The local calendar day of `date`, as the app writes it (yyyy-MM-dd).
  static func key(for date: Date, calendar: Calendar = .current) -> String {
    let c = calendar.dateComponents([.year, .month, .day], from: date)
    return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
  }

  /// Local midnight at the start of the day `key` names.
  static func start(of key: String, calendar: Calendar = .current) -> Date? {
    let parts = key.split(separator: "-").compactMap { Int($0) }
    guard parts.count == 3 else { return nil }
    return calendar.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2]))
  }
}

/// Picks, from items keyed by the local day they start, the one showing now and
/// the ones still to come — the shape every date-driven timeline here needs.
enum DaySchedule {
  static func split<T>(_ items: [T], key: (T) -> String, now: Date = Date()) -> (current: T?, upcoming: [(Date, T)]) {
    let today = DayKey.key(for: now)
    let sorted = items.sorted { key($0) < key($1) }
    // The latest item that has started (ISO dates compare as strings); a
    // snapshot whose first day is still ahead (clock moved back) shows it now.
    let current = sorted.last(where: { key($0) <= today }) ?? sorted.first
    let upcoming = sorted
      .filter { key($0) > today }
      .compactMap { item in DayKey.start(of: key(item)).map { ($0, item) } }
    return (current, upcoming)
  }

  /// Reload a day after the last scheduled change — or tomorrow, for a snapshot
  /// that has run out (the app may have written a fresh one by then).
  static func refreshDate<T>(after upcoming: [(Date, T)], now: Date = Date()) -> Date {
    let calendar = Calendar.current
    let base = upcoming.last?.0 ?? calendar.startOfDay(for: now)
    return calendar.date(byAdding: .day, value: 1, to: base) ?? now.addingTimeInterval(86_400)
  }
}

/// A snapshot link, tagged with which widget sent the tap (for the app's analytics).
func tapURL(_ link: String?, source: String) -> URL? {
  guard let link, !link.isEmpty else { return nil }
  let separator = link.contains("?") ? "&" : "?"
  return URL(string: "\(link)\(separator)src=\(source)")
}
