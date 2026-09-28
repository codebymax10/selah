import AppIntents
import SwiftUI
import WidgetKit

// "Verse": the same verse as Home's verse card ("Worth returning to" — the
// reader's saved verses resurfaced, or a curated opener for a new reader), day
// by day. Edit Widget can instead pin one saved verse. Each size has its own
// length limit (VerseFit): a verse over it is never squeezed in — the day's
// verse gives way to a short stand-in, a pinned one to the day's verse.

// MARK: - Length limits

/// How long a verse each widget size shows, and the type sizes it tries
/// (largest first). Measured with Newsreader: a verse at the limit fits whole at
/// the smallest size on a standard (390pt) iPhone. On the SE the longest lock
/// screen and medium verses shrink slightly (the last-resort layouts below);
/// medium's 145 lets in John 3:16 and Psalm 23:4. lib/widgets/widgetSnapshot.ts caps saved verses at
/// the largest limit — keep WIDGET_VERSE_MAX_CHARS equal to `large.maxChars`.
enum VerseFit: CaseIterable {
  case lock, small, medium, large

  init(_ family: WidgetFamily) {
    switch family {
    case .accessoryRectangular: self = .lock
    case .systemSmall: self = .small
    case .systemLarge: self = .large
    default: self = .medium
    }
  }

  var maxChars: Int {
    switch self {
    case .lock: 80
    case .small: 80
    case .medium: 145
    case .large: 220
    }
  }

  var sizes: [CGFloat] {
    switch self {
    case .lock: [17, 16, 15, 14, 13]
    case .small: [17, 16, 15, 14]
    case .medium: [20, 19, 18, 17]
    case .large: [26, 24, 23, 22, 21, 20]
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

  func fits(_ text: String) -> Bool { text.count <= maxChars }

  /// The picker's note for a saved verse too long for some sizes.
  static func note(for text: String) -> String? {
    if allCases.allSatisfy({ $0.fits(text) }) { return nil }
    return VerseFit.medium.fits(text) ? "Medium and large widgets only" : "Large widget only"
  }
}

// MARK: - Configuration

struct VerseChoice: AppEntity {
  static let typeDisplayRepresentation: TypeDisplayRepresentation = "Verse"
  static let defaultQuery = VerseChoiceQuery()
  static let dailyID = "daily"

  let id: String
  let title: String
  let subtitle: String

  var displayRepresentation: DisplayRepresentation {
    DisplayRepresentation(title: "\(title)", subtitle: "\(subtitle)")
  }

  // Mirrors Home's verse card (the app has no "verse of the day"). Kept short:
  // Edit Widget's row truncates past ~15 characters ("Worth returning…").
  static let daily = VerseChoice(id: dailyID, title: "Same as Home", subtitle: "The “Worth returning to” verse · changes daily")
}

/// Edit Widget's verse list: "Same as Home" (Home's verse card) on top, then the
/// reader's saved verses (the snapshot drops any too long for every size; ones
/// that only fit the bigger widgets say so), under a header saying how a verse
/// gets there. Searchable by reference or text.
struct VerseChoiceQuery: EntityStringQuery {
  func entities(for identifiers: [VerseChoice.ID]) async throws -> [VerseChoice] {
    ([.daily] + savedChoices()).filter { identifiers.contains($0.id) }
  }

  func suggestedEntities() async throws -> IntentItemCollection<VerseChoice> {
    collection(savedChoices())
  }

  func entities(matching string: String) async throws -> IntentItemCollection<VerseChoice> {
    // Every word must appear somewhere, so "rom 8" finds "Romans 8:1".
    let words = string.split(whereSeparator: \.isWhitespace).map(String.init)
    guard !words.isEmpty else { return collection(savedChoices()) }
    let options: String.CompareOptions = [.caseInsensitive, .diacriticInsensitive]
    return collection(savedChoices().filter { choice in
      let haystack = choice.title + " " + choice.subtitle
      return words.allSatisfy { haystack.range(of: $0, options: options) != nil }
    }, includeDaily: false)
  }

  func defaultResult() async -> VerseChoice? {
    .daily
  }

  private func collection(_ saved: [VerseChoice], includeDaily: Bool = true) -> IntentItemCollection<VerseChoice> {
    var sections: [IntentItemSection<VerseChoice>] = []
    if includeDaily {
      sections.append(IntentItemSection(items: [IntentItem(.daily, title: "\(VerseChoice.daily.title)", subtitle: "\(VerseChoice.daily.subtitle)")]))
    }
    // iOS shows a section's title but not its subtitle, so the how-to lives in
    // the title.
    let savedSection = IntentItemSection(
      "Your saved verses · highlight a verse in Selah to add it here",
      items: saved.map { IntentItem($0, title: "\($0.title)", subtitle: "\($0.subtitle)") }
    )
    sections.append(savedSection)
    return IntentItemCollection(promptLabel: "Choose a verse", sections: sections)
  }

  private func savedChoices() -> [VerseChoice] {
    (SnapshotStore.load()?.saved ?? []).map { verse in
      VerseChoice(
        id: verse.id,
        title: verse.reference,
        // Saved verses are short by construction (≤ the large limit), so show
        // them whole.
        subtitle: VerseFit.note(for: verse.text).map { "\($0) · \(verse.text)" } ?? verse.text
      )
    }
  }
}

struct VerseWidgetIntent: WidgetConfigurationIntent {
  static let title: LocalizedStringResource = "Verse"
  static let description = IntentDescription("Show the “Worth returning to” verse from your Home screen, or pin one of your saved verses. Highlight a verse in Selah to add it to the list.")

  @Parameter(title: "Verse")
  var verse: VerseChoice?
}

// MARK: - Timeline

/// One verse a widget may show.
struct ShownVerse {
  let label: String
  let text: String
  let reference: String
  let link: String?
}

struct VerseEntry: TimelineEntry {
  let date: Date
  /// The day's verse first, then short stand-ins. Each widget size shows the
  /// first one within its length limit that fits whole.
  let verses: [ShownVerse]
  /// The reader's pinned verse, shown instead wherever it's within the limit.
  var pinned: ShownVerse? = nil

  static let sample = VerseEntry(date: Date(), verses: [ShownVerse(
    label: "WORTH RETURNING TO",
    text: "Thy word is a lamp unto my feet, and a light unto my path.",
    reference: "Psalms 119:105",
    link: nil
  )])
}

struct VerseProvider: AppIntentTimelineProvider {
  func placeholder(in context: Context) -> VerseEntry {
    .sample
  }

  func snapshot(for configuration: VerseWidgetIntent, in context: Context) async -> VerseEntry {
    timeline(for: configuration).entries.first ?? .sample
  }

  func timeline(for configuration: VerseWidgetIntent, in context: Context) async -> Timeline<VerseEntry> {
    timeline(for: configuration)
  }

  private func timeline(for configuration: VerseWidgetIntent) -> Timeline<VerseEntry> {
    let now = Date()
    guard let snapshot = SnapshotStore.load() else {
      return Timeline(entries: [.sample], policy: .after(DaySchedule.refreshDate(after: [(Date, Int)](), now: now)))
    }

    // A pinned verse stays until the reader changes it (if the save it pointed
    // at is gone — unhighlighted — it's simply the day's verse again). The day's
    // verses still ride along, for a size the pinned one is too long for.
    var pinned: ShownVerse?
    if let choice = configuration.verse, choice.id != VerseChoice.dailyID,
       let saved = snapshot.saved.first(where: { $0.id == choice.id }) {
      pinned = ShownVerse(label: "YOUR VERSE", text: saved.text, reference: saved.reference, link: saved.link)
    }

    // One entry per day, switching at local midnight.
    let short = snapshot.short ?? []
    func entry(_ day: DailyVerse, at date: Date) -> VerseEntry {
      let verse = ShownVerse(label: day.label, text: day.text, reference: day.reference, link: day.link)
      return VerseEntry(date: date, verses: [verse] + standIns(short, for: day), pinned: pinned)
    }
    let (current, upcoming) = DaySchedule.split(snapshot.days, key: { $0.date }, now: now)
    guard let current else {
      var sample = VerseEntry.sample
      sample.pinned = pinned
      return Timeline(entries: [sample], policy: .after(DaySchedule.refreshDate(after: upcoming, now: now)))
    }
    let entries = [entry(current, at: now)] + upcoming.map { entry($0.1, at: $0.0) }
    return Timeline(entries: entries, policy: .after(DaySchedule.refreshDate(after: upcoming, now: now)))
  }

  /// The stand-ins in a different order each day (so a long-verse day doesn't
  /// always get the same one), minus the day's own verse.
  private func standIns(_ short: [ShortVerse], for day: DailyVerse) -> [ShownVerse] {
    let pool = short.filter { $0.reference != day.reference }
    guard !pool.isEmpty else { return [] }
    let dayNumber = Int((DayKey.start(of: day.date)?.timeIntervalSince1970 ?? 0) / 86_400)
    let offset = ((dayNumber % pool.count) + pool.count) % pool.count
    return (pool[offset...] + pool[..<offset]).map {
      ShownVerse(label: $0.label, text: $0.text, reference: $0.reference, link: $0.link)
    }
  }
}

// MARK: - Views

struct VerseWidgetView: View {
  let entry: VerseEntry
  @Environment(\.widgetFamily) private var family
  @Environment(\.colorScheme) private var scheme

  private var fit: VerseFit { VerseFit(family) }

  /// The verses this size may show, in order: the pinned verse if it's within
  /// the limit, else the day's verse and its stand-ins that are.
  private var candidates: [ShownVerse] {
    if let pinned = entry.pinned, fit.fits(pinned.text) { return [pinned] }
    return entry.verses.filter { fit.fits($0.text) }
  }

  /// Every (verse, size) pairing in order: the first verse at each of this
  /// size's type sizes, then the next. ViewThatFits takes the first that fits.
  private struct Option: Identifiable {
    let id: Int
    let verse: ShownVerse
    let size: CGFloat
  }

  private var options: [Option] {
    var out: [Option] = []
    for verse in candidates {
      for size in fit.sizes(for: verse.text) { out.append(Option(id: out.count, verse: verse, size: size)) }
    }
    return out
  }

  /// Shown only if nothing fits whole (a phone smaller than the limits were
  /// measured on): the first candidate a little smaller, reference kept.
  private var lastResort: ShownVerse? { candidates.first ?? entry.pinned ?? entry.verses.first }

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

  // Home: the verse centered in Newsreader, its reference underneath.
  private var home: some View {
    let size = HomeSize(family)
    return HomePage(size: size) {
      ViewThatFits(in: .vertical) {
        ForEach(options) { option in
          CenteredBlock(text: "“\(option.verse.text)”", caption: option.verse.reference, size: size,
                        font: Serif.regular(option.size), fixed: true)
            .widgetURL(tapURL(option.verse.link, source: "verse"))
        }
        if let verse = lastResort {
          CenteredBlock(text: "“\(verse.text)”", caption: verse.reference, size: size,
                        font: Serif.regular(fit.sizes.last ?? 14))
            .widgetURL(tapURL(verse.link, source: "verse"))
        }
      }
    }
  }

  // Lock screen: the reference as a small-caps caption, then the verse whole.
  private var lockScreen: some View {
    ViewThatFits(in: .vertical) {
      ForEach(options) { option in
        lockVerse(option.verse, size: option.size)
          .widgetURL(tapURL(option.verse.link, source: "verse"))
      }
      if let verse = lastResort {
        lockVerse(verse, size: 12, shrinkToFit: true)
          .widgetURL(tapURL(verse.link, source: "verse"))
      }
    }
    .padding(.horizontal, 2)
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
  }

  private func lockVerse(_ verse: ShownVerse, size: CGFloat, shrinkToFit: Bool = false) -> some View {
    VStack(alignment: .leading, spacing: 2) {
      Text(verse.reference.uppercased())
        .font(.system(size: 10.5, weight: .semibold))
        .tracking(0.9)
        .lineLimit(1)
        .minimumScaleFactor(0.8)
        .widgetAccentable()
        .layoutPriority(1)
      if shrinkToFit {
        Text(verse.text)
          .font(Serif.regular(size))
          .lineSpacing(0.5)
          .minimumScaleFactor(0.85)
      } else {
        Text(verse.text)
          .font(Serif.regular(size))
          .lineSpacing(size >= 14 ? 1 : 0.5)
          .fixedSize(horizontal: false, vertical: true)
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .accessibilityElement(children: .ignore)
    .accessibilityLabel("\(verse.text) \(verse.reference)")
  }
}

struct VerseWidget: Widget {
  var body: some WidgetConfiguration {
    AppIntentConfiguration(kind: "SelahVerse", intent: VerseWidgetIntent.self, provider: VerseProvider()) { entry in
      VerseWidgetView(entry: entry)
    }
    .configurationDisplayName("Verse")
    .description("The “Worth returning to” verse from your Selah Home screen, or one you choose. Highlight a verse in Selah to add it to the list.")
    .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular])
    .contentMarginsDisabled()
  }
}
