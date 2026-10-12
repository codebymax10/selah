import AppIntents
import SwiftUI
import WidgetKit

// "Verse": Edit Widget offers three verses — Same as Home (Home's verse card,
// "Worth returning to", day by day), Verse of the Day (a best-loved verse, the
// same for everyone that day), or Chosen in Selah (set in the Bible reader:
// tap a verse → More → Set as Lock/Home Screen widget; one each). Whatever the
// verse, it shows: the type steps down as the verse gets longer, to a floor
// that's still easy to read, and past that the verse is trimmed with "…".

// MARK: - Type sizes

/// The type sizes each widget size tries, largest first; the last is the
/// floor a too-long verse is trimmed at.
enum VerseFit {
  case lock, small, medium, large

  init(_ family: WidgetFamily) {
    switch family {
    case .accessoryRectangular: self = .lock
    case .systemSmall: self = .small
    case .systemLarge: self = .large
    default: self = .medium
    }
  }

  var sizes: [CGFloat] {
    switch self {
    case .lock: [17, 16, 15, 14, 13, 12]
    case .small: [17, 16, 15, 14, 13]
    case .medium: [20, 19, 18, 17, 16, 15]
    case .large: [26, 24, 23, 22, 21, 20, 19, 18]
    }
  }

  /// A very short verse ("Jesus wept.") may go bigger on the home widgets so it
  /// doesn't sit lost in the middle; anything longer at those sizes would fill
  /// the widget edge to edge.
  func sizes(for text: String) -> [CGFloat] {
    guard text.count <= 40 else { return sizes }
    switch self {
    case .lock: return sizes
    case .small: return [22, 20, 18] + sizes
    case .medium: return [26, 24, 22] + sizes
    case .large: return [36, 32, 28] + sizes
    }
  }

  var floor: CGFloat { sizes.last ?? 12 }
}

// MARK: - Lock screen excerpts

/// Shorter versions of a verse for the lock screen, which fits only a sentence
/// or so: cut at a natural pause (comma, semicolon, colon, dash, sentence end)
/// or, failing that, after a whole word — never mid-word — each ending in "…".
/// Ordered so the widget's ViewThatFits takes the best that fits: longest
/// first, with a pause preferred over a word cut unless the word cut keeps
/// clearly more of the verse.
enum LockExcerpts {
  /// How much longer (in characters) a word cut must be to beat a pause.
  static let pauseBonus = 25
  /// An excerpt shorter than this many words says too little to show.
  static let minWords = 4
  /// Word cuts are only offered up to here — beyond it nothing fits anyway.
  static let maxWordCut = 140

  static func of(_ text: String) -> [String] {
    let text = text.trimmingCharacters(in: .whitespacesAndNewlines)
    var scored: [(text: String, score: Int)] = []
    var seen = Set<String>()

    func add(_ cut: Substring, bonus: Int) {
      // Drop the pause mark itself (and any closing quote or space before it);
      // the "…" stands in for it. ? and ! carry meaning, so they stay.
      var head = String(cut)
      while let last = head.last, ",;:.—–-’'”\" ".contains(last) || last.isWhitespace {
        head.removeLast()
      }
      guard head.split(whereSeparator: \.isWhitespace).count >= minWords else { return }
      let excerpt = head + "…"
      guard excerpt.count < text.count, seen.insert(excerpt).inserted else { return }
      scored.append((excerpt, head.count + bonus))
    }

    let pauses: Set<Character> = [",", ";", ":", ".", "!", "?", "—", "–"]
    for i in text.indices where pauses.contains(text[i]) {
      let end = text.index(after: i)
      guard end < text.endIndex else { continue }  // the whole verse, already tried
      add(text[..<end], bonus: pauseBonus)
    }
    for i in text.indices where text[i].isWhitespace {
      guard text.distance(from: text.startIndex, to: i) <= maxWordCut else { break }
      add(text[..<i], bonus: 0)
    }

    return scored.sorted { $0.score > $1.score }.map(\.text)
  }
}

// MARK: - Configuration

struct VerseChoice: AppEntity {
  static let typeDisplayRepresentation: TypeDisplayRepresentation = "Verse"
  static let defaultQuery = VerseChoiceQuery()

  let id: String
  let title: String
  let subtitle: String

  var displayRepresentation: DisplayRepresentation {
    DisplayRepresentation(title: "\(title)", subtitle: "\(subtitle)")
  }

  // "daily" predates the other two — existing widgets keep their setting.
  static let daily = VerseChoice(id: "daily", title: "Same as Home", subtitle: "The “Worth returning to” verse · changes daily")
  static let votd = VerseChoice(id: "votd", title: "Verse of the Day", subtitle: "A best-loved verse · changes daily")
  static let chosen = VerseChoice(id: "chosen", title: "Chosen in Selah", subtitle: "In the Bible, tap a verse, then More")
  static let options: [VerseChoice] = [daily, votd, chosen]
}

/// Edit Widget's three options. A widget pinned to a saved verse under the old
/// picker (its id is the save's) still resolves, so it keeps that verse until
/// the reader picks again.
struct VerseChoiceQuery: EntityQuery {
  func entities(for identifiers: [VerseChoice.ID]) async throws -> [VerseChoice] {
    let legacy = (SnapshotStore.load()?.saved ?? []).map {
      VerseChoice(id: $0.id, title: $0.reference, subtitle: $0.text)
    }
    return (VerseChoice.options + legacy).filter { identifiers.contains($0.id) }
  }

  func suggestedEntities() async throws -> [VerseChoice] {
    VerseChoice.options
  }

  func defaultResult() async -> VerseChoice? {
    .daily
  }
}

struct VerseWidgetIntent: WidgetConfigurationIntent {
  static let title: LocalizedStringResource = "Verse"
  static let description = IntentDescription("Show the verse from your Selah Home screen, the Verse of the Day, or one you choose in the Bible reader.")

  @Parameter(title: "Verse")
  var verse: VerseChoice?
}

// MARK: - Timeline

/// The verse a widget shows.
struct ShownVerse {
  let text: String
  let reference: String
  let link: String?
}

struct VerseEntry: TimelineEntry {
  let date: Date
  /// nil: set to Chosen in Selah, but nothing chosen yet for this placement.
  let verse: ShownVerse?

  static let sample = VerseEntry(date: Date(), verse: ShownVerse(
    text: "Thy word is a lamp unto my feet, and a light unto my path.",
    reference: "Psalms 119:105",
    link: nil
  ))
}

struct VerseProvider: AppIntentTimelineProvider {
  func placeholder(in context: Context) -> VerseEntry {
    .sample
  }

  func snapshot(for configuration: VerseWidgetIntent, in context: Context) async -> VerseEntry {
    timeline(for: configuration, family: context.family).entries.first ?? .sample
  }

  func timeline(for configuration: VerseWidgetIntent, in context: Context) async -> Timeline<VerseEntry> {
    timeline(for: configuration, family: context.family)
  }

  private func timeline(for configuration: VerseWidgetIntent, family: WidgetFamily) -> Timeline<VerseEntry> {
    let now = Date()
    guard let snapshot = SnapshotStore.load() else {
      return Timeline(entries: [.sample], policy: .after(DaySchedule.refreshDate(after: [(Date, Int)](), now: now)))
    }
    let choice = configuration.verse?.id ?? VerseChoice.daily.id

    // Chosen in the app: one verse per placement, until the reader sets
    // another (the app reloads every timeline when it does).
    if choice == VerseChoice.chosen.id {
      let pick = family == .accessoryRectangular ? snapshot.chosen?.lock : snapshot.chosen?.home
      let verse = pick.map { ShownVerse(text: $0.text, reference: $0.reference, link: $0.link) }
      return Timeline(entries: [VerseEntry(date: now, verse: verse)], policy: .never)
    }

    // Pinned under the old picker: that save, while it's still saved.
    if !VerseChoice.options.contains(where: { $0.id == choice }),
       let saved = snapshot.saved.first(where: { $0.id == choice }) {
      let verse = ShownVerse(text: saved.text, reference: saved.reference, link: saved.link)
      return Timeline(entries: [VerseEntry(date: now, verse: verse)], policy: .never)
    }

    // Day by day, switching at local midnight. Verse of the Day takes Home's
    // verse on any day whose text the app couldn't fetch (or for a snapshot
    // from an app build that doesn't write it) — same day, never a day early.
    var days = snapshot.days
    if choice == VerseChoice.votd.id, let votd = snapshot.votd, !votd.isEmpty {
      let byDate = Dictionary(votd.map { ($0.date, $0) }, uniquingKeysWith: { first, _ in first })
      days = days.isEmpty ? votd : days.map { byDate[$0.date] ?? $0 }
    }
    func entry(_ day: DailyVerse, at date: Date) -> VerseEntry {
      VerseEntry(date: date, verse: ShownVerse(text: day.text, reference: day.reference, link: day.link))
    }
    let (current, upcoming) = DaySchedule.split(days, key: { $0.date }, now: now)
    guard let current else {
      return Timeline(entries: [.sample], policy: .after(DaySchedule.refreshDate(after: upcoming, now: now)))
    }
    let entries = [entry(current, at: now)] + upcoming.map { entry($0.1, at: $0.0) }
    return Timeline(entries: entries, policy: .after(DaySchedule.refreshDate(after: upcoming, now: now)))
  }
}

// MARK: - Views

struct VerseWidgetView: View {
  let entry: VerseEntry
  @Environment(\.widgetFamily) private var family
  @Environment(\.colorScheme) private var scheme

  private var fit: VerseFit { VerseFit(family) }

  var body: some View {
    switch family {
    case .accessoryRectangular:
      lockScreen
        .containerBackground(for: .widget) { Color.clear }
    default:
      home
        .containerBackground(for: .widget) { Page.of(scheme).ground }
    }
  }

  // Home: the verse centered in Newsreader, its reference underneath — whole
  // at the largest size that fits (ViewThatFits takes the first), else trimmed
  // with "…" at the floor.
  @ViewBuilder private var home: some View {
    let size = HomeSize(family)
    if let verse = entry.verse {
      HomePage(size: size) {
        ViewThatFits(in: .vertical) {
          ForEach(fit.sizes(for: verse.text), id: \.self) { type in
            CenteredBlock(text: "“\(verse.text)”", caption: verse.reference, size: size,
                          font: Serif.regular(type), fixed: true)
          }
          CenteredBlock(text: "“\(verse.text)”", caption: verse.reference, size: size,
                        font: Serif.regular(fit.floor), trimmed: true)
        }
      }
      .widgetURL(tapURL(verse.link, source: "verse"))
    } else {
      HomePage(size: size) {
        CenteredBlock(text: "Choose a verse in the Bible: tap it, then More.", caption: "Chosen in Selah",
                      size: size, font: Serif.regular(fit.sizes.first ?? 17))
      }
      .widgetURL(tapURL("bibleapp://widget/open", source: "verse"))
    }
  }

  // Lock screen: the reference as a small-caps caption, then the verse — whole
  // at the largest size that fits; else, at the floor, the longest excerpt
  // that fits (LockExcerpts), so it reads as a phrase rather than breaking off
  // mid-word; else trimmed with "…".
  @ViewBuilder private var lockScreen: some View {
    Group {
      if let verse = entry.verse {
        ViewThatFits(in: .vertical) {
          ForEach(fit.sizes, id: \.self) { type in
            lockVerse(verse.reference, verse.text, size: type)
          }
          ForEach(LockExcerpts.of(verse.text), id: \.self) { excerpt in
            lockVerse(verse.reference, excerpt, size: fit.floor)
          }
          lockVerse(verse.reference, verse.text, size: fit.floor, trimmed: true)
        }
        .widgetURL(tapURL(verse.link, source: "verse"))
      } else {
        lockVerse("Chosen in Selah", "Choose a verse in the Bible: tap it, then More.", size: 14, trimmed: true)
          .widgetURL(tapURL("bibleapp://widget/open", source: "verse"))
      }
    }
    .padding(.horizontal, 2)
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
  }

  private func lockVerse(_ reference: String, _ text: String, size: CGFloat, trimmed: Bool = false) -> some View {
    VStack(alignment: .leading, spacing: 2) {
      Text(reference.uppercased())
        .font(.system(size: 10.5, weight: .semibold))
        .tracking(0.9)
        .lineLimit(1)
        .minimumScaleFactor(0.8)
        .widgetAccentable()
        .layoutPriority(1)
      if trimmed {
        // Takes the height left under the reference and ends in "…".
        Text(text)
          .font(Serif.regular(size))
          .lineSpacing(0.5)
          .truncationMode(.tail)
      } else {
        Text(text)
          .font(Serif.regular(size))
          .lineSpacing(size >= 14 ? 1 : 0.5)
          .fixedSize(horizontal: false, vertical: true)
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .accessibilityElement(children: .ignore)
    .accessibilityLabel("\(text) \(reference)")
  }
}

struct VerseWidget: Widget {
  var body: some WidgetConfiguration {
    AppIntentConfiguration(kind: "SelahVerse", intent: VerseWidgetIntent.self, provider: VerseProvider()) { entry in
      VerseWidgetView(entry: entry)
    }
    .configurationDisplayName("Verse")
    .description("The verse from your Selah Home screen, the Verse of the Day, or one you choose in the Bible reader.")
    .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular])
    .contentMarginsDisabled()
  }
}
