import SwiftUI
import WidgetKit

@main
struct SelahWidgetBundle: WidgetBundle {
  var body: some Widget {
    VerseWidget()
    JourneyWidget()
    CrossWidget()
    ReadingWidget()
  }
}
