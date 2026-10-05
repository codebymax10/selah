import SwiftUI
import WidgetKit

// "Journey": the Home JourneyCard on the home screen (same states, same page),
// "Day 4 of 7 · today's reading" on the lock screen, and a progress ring in the
// round lock-screen slot. A sealed day's card turns into the next day's at
// local midnight, exactly when Home's does.

struct JourneyTimelineEntry: TimelineEntry {
  let date: Date
  let card: JourneyCard

  static let sample = JourneyTimelineEntry(
    date: Date(),
    card: JourneyCard(
      kind: "active",
      eyebrow: "GETTING TO KNOW JESUS",
      title: "You Can Start Here",
      body: nil,
      meta: "DAY 1 OF 7",
      reference: "JOHN 1:35-42",
      cta: "Continue your reading",
      dayNumber: 1,
      totalDays: 7,
      completedDays: 0,
      link: "bibleapp://widget/journey?day=0"
    )
  )
}

struct JourneyProvider: TimelineProvider {
  func placeholder(in context: Context) -> JourneyTimelineEntry {
    .sample
  }

  func getSnapshot(in context: Context, completion: @escaping (JourneyTimelineEntry) -> Void) {
    completion(timeline().entries.first ?? .sample)
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<JourneyTimelineEntry>) -> Void) {
    completion(timeline())
  }

  private func timeline() -> Timeline<JourneyTimelineEntry> {
    let now = Date()
    let entries = SnapshotStore.load()?.journey ?? []
    let (current, upcoming) = DaySchedule.split(entries, key: { $0.from }, now: now)
    guard let current else {
      return Timeline(entries: [.sample], policy: .after(DaySchedule.refreshDate(after: upcoming, now: now)))
    }
    let timeline = [JourneyTimelineEntry(date: now, card: current.card)]
      + upcoming.map { JourneyTimelineEntry(date: $0.0, card: $0.1.card) }
    // The card only changes when the app writes a new snapshot (which reloads
    // this timeline) or at a scheduled midnight flip already in the entries.
    return Timeline(entries: timeline, policy: .never)
  }
}

struct JourneyWidgetView: View {
  let entry: JourneyTimelineEntry
  @Environment(\.widgetFamily) private var family
  @Environment(\.colorScheme) private var scheme

  private var card: JourneyCard { entry.card }

  var body: some View {
    content
      .widgetURL(tapURL(card.link, source: family == .accessoryCircular ? "ring" : "journey"))
  }

  @ViewBuilder
  private var content: some View {
    switch family {
    case .accessoryCircular:
      ProgressRing(card: card)
        .containerBackground(for: .widget) { AccessoryWidgetBackground() }
    case .accessoryRectangular:
      lockScreen
        .containerBackground(for: .widget) { Color.clear }
    default:
      HomePage(size: HomeSize(family)) {
        CenteredBlock(
          text: card.title,
          caption: card.kind == "active" ? card.meta : card.eyebrow,
          size: HomeSize(family),
          font: Serif.light(family == .systemSmall ? 23 : 28)
        )
      }
      .containerBackground(for: .widget) { Page.of(scheme).ground }
    }
  }

  // MARK: Lock screen — "DAY 3 OF 7", today's reading, and the plan's progress

  private var lockScreen: some View {
    let caption = card.kind == "active" ? (card.meta ?? card.eyebrow) : card.eyebrow
    let total = card.totalDays ?? 0
    return VStack(alignment: .leading, spacing: 3) {
      Text(caption)
        .font(.system(size: 10.5, weight: .semibold))
        .tracking(0.9)
        .lineLimit(1)
        .minimumScaleFactor(0.8)
        .widgetAccentable()
      Text(card.title)
        .font(Serif.regular(16))
        .lineLimit(total > 0 ? 1 : 2)
        .minimumScaleFactor(0.85)
      if total > 0 {
        Gauge(value: Double(card.completedDays ?? 0), in: 0...Double(total)) { EmptyView() }
          .gaugeStyle(.accessoryLinearCapacity)
          .widgetAccentable()
          .padding(.top, 3)
      }
    }
    .padding(.horizontal, 2)
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    .accessibilityElement(children: .combine)
  }
}

// The round lock-screen slot: the plan's progress as the system's own ring, the
// day's number inside it — a check once today is done, the cross when there's no
// plan yet.
struct ProgressRing: View {
  let card: JourneyCard

  var body: some View {
    Gauge(value: Double(card.completedDays ?? 0), in: 0...Double(max(card.totalDays ?? 1, 1))) {
      EmptyView()
    } currentValueLabel: {
      center
    }
    .gaugeStyle(.accessoryCircularCapacity)
    .widgetAccentable()
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(accessibilityText)
  }

  @ViewBuilder
  private var center: some View {
    switch card.kind {
    case "active":
      Text("\(card.dayNumber ?? 1)")
        .font(Serif.regular(26))
    case "rest":
      Image(systemName: "checkmark")
        .font(.system(size: 17, weight: .regular))
    default:
      CrossShape()
        .fill(Color.primary)
        .frame(width: 12, height: 18)
    }
  }

  private var accessibilityText: String {
    switch card.kind {
    case "active": return "Journey, day \(card.dayNumber ?? 1) of \(card.totalDays ?? 1)"
    case "rest": return "Journey, today’s reading done"
    default: return "Journey, start a reading plan"
    }
  }
}

struct JourneyWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "SelahJourney", provider: JourneyProvider()) { entry in
      JourneyWidgetView(entry: entry)
    }
    .configurationDisplayName("Journey")
    .description("Your reading plan: today’s day, and your progress through it.")
    .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryCircular])
    .contentMarginsDisabled()
  }
}
