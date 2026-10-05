import SwiftUI
import WidgetKit

// A Latin cross: the upright, and a crossbar a third of the way down. Square,
// crisp ends — no rounding.
struct CrossShape: Shape {
  func path(in rect: CGRect) -> Path {
    let stroke = rect.width * 0.2
    let barY = rect.minY + rect.height * 0.29 - stroke / 2
    var path = Path()
    path.addRect(CGRect(x: rect.midX - stroke / 2, y: rect.minY, width: stroke, height: rect.height))
    path.addRect(CGRect(x: rect.minX, y: barY, width: rect.width, height: stroke))
    return path
  }
}

struct StaticEntry: TimelineEntry {
  let date: Date
}

struct StaticProvider: TimelineProvider {
  func placeholder(in context: Context) -> StaticEntry { StaticEntry(date: Date()) }
  func getSnapshot(in context: Context, completion: @escaping (StaticEntry) -> Void) {
    completion(StaticEntry(date: Date()))
  }
  func getTimeline(in context: Context, completion: @escaping (Timeline<StaticEntry>) -> Void) {
    completion(Timeline(entries: [StaticEntry(date: Date())], policy: .never))
  }
}

// "Cross": a simple cross for the lock screen. Tapping just opens Selah.
struct CrossWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "SelahCross", provider: StaticProvider()) { _ in
      CrossShape()
        .fill(Color.primary)
        // Fills the slot, top to bottom, at a Latin cross's 2:3 proportion.
        .aspectRatio(2.0 / 3.0, contentMode: .fit)
        .padding(.vertical, 3)
        .widgetAccentable()
        .accessibilityLabel("Cross. Open Selah")
        .widgetURL(tapURL("bibleapp://widget/open", source: "cross"))
        .containerBackground(for: .widget) { AccessoryWidgetBackground() }
    }
    .configurationDisplayName("Cross")
    .description("A simple cross. Tap to open Selah.")
    .supportedFamilies([.accessoryCircular])
  }
}
