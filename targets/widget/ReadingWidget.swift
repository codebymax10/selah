import SwiftUI
import WidgetKit

// "Continue Reading": a round lock-screen button into the Bible reader, at the
// chapter the reader left off (shown under the book glyph, e.g. "1 Cor 13").

struct ReadingEntry: TimelineEntry {
  let date: Date
  let lastRead: LastRead?
}

struct ReadingProvider: TimelineProvider {
  func placeholder(in context: Context) -> ReadingEntry {
    ReadingEntry(date: Date(), lastRead: LastRead(reference: "John 3", short: "John 3", link: ""))
  }
  func getSnapshot(in context: Context, completion: @escaping (ReadingEntry) -> Void) {
    completion(entry())
  }
  func getTimeline(in context: Context, completion: @escaping (Timeline<ReadingEntry>) -> Void) {
    completion(Timeline(entries: [entry()], policy: .never))
  }
  private func entry() -> ReadingEntry {
    ReadingEntry(date: Date(), lastRead: SnapshotStore.load()?.lastRead)
  }
}

// Set like the system's calendar date: the book in small caps over the chapter
// number ("DEUT" / "12"); an open book when there's nowhere to return to yet.
struct ReadingDial: View {
  let lastRead: LastRead?

  var body: some View {
    Group {
      if let lastRead, let split = lastRead.short.range(of: " ", options: .backwards) {
        VStack(spacing: -1) {
          Text(lastRead.short[..<split.lowerBound].uppercased())
            .font(Serif.medium(9))
            .tracking(1.2)
            .lineLimit(1)
            .minimumScaleFactor(0.7)
            .widgetAccentable()
          Text(lastRead.short[split.upperBound...])
            .font(Serif.regular(25))
            .lineLimit(1)
            .minimumScaleFactor(0.7)
        }
        .padding(.horizontal, 8)
      } else {
        Image(systemName: "book")
          .font(.system(size: 20, weight: .light))
          .widgetAccentable()
      }
    }
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(lastRead.map { "Continue reading \($0.reference)" } ?? "Open the Bible")
  }
}

struct ReadingWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "SelahReading", provider: ReadingProvider()) { entry in
      ReadingDial(lastRead: entry.lastRead)
        .widgetURL(tapURL(entry.lastRead?.link ?? "bibleapp://widget/home", source: "reading"))
        .containerBackground(for: .widget) { AccessoryWidgetBackground() }
    }
    .configurationDisplayName("Continue Reading")
    .description("Pick up the Bible where you left off.")
    .supportedFamilies([.accessoryCircular])
  }
}
