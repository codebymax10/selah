import SwiftUI
import WidgetKit

// The app's type and color, carried into the widgets. Values are copied from
// app/(tabs)/index.tsx (the Home verse card) and components/JourneyCard.tsx so a
// widget reads as the same object as the card it mirrors.

enum Serif {
  static func light(_ size: CGFloat) -> Font { .custom("Newsreader-Light", size: size) }
  static func regular(_ size: CGFloat) -> Font { .custom("Newsreader-Regular", size: size) }
  static func medium(_ size: CGFloat) -> Font { .custom("Newsreader-Medium", size: size) }
}

extension Color {
  init(hex: UInt32, opacity: Double = 1) {
    self.init(
      .sRGB,
      red: Double((hex >> 16) & 0xFF) / 255,
      green: Double((hex >> 8) & 0xFF) / 255,
      blue: Double(hex & 0xFF) / 255,
      opacity: opacity
    )
  }
}

/// The home widgets' page: flat, in the app's own ground and ink (Home's
/// parchment / espresso), so a widget reads as a quiet piece of the app.
struct Page {
  let ground: Color
  let ink: Color
  let caption: Color

  static func of(_ scheme: ColorScheme) -> Page {
    scheme == .dark
      ? Page(ground: Color(hex: 0x151312), ink: Color(hex: 0xF6F4F0), caption: Color(hex: 0xA8A49C))
      : Page(ground: Color(hex: 0xF5EFE5), ink: Color(hex: 0x33241A), caption: Color(hex: 0x9A8876))
  }
}

/// A home widget's size, and the spacing that goes with it.
enum HomeSize {
  case small, medium, large

  init(_ family: WidgetFamily) {
    switch family {
    case .systemSmall: self = .small
    case .systemLarge: self = .large
    default: self = .medium
    }
  }

  var padding: EdgeInsets {
    switch self {
    case .small: EdgeInsets(top: 20, leading: 16, bottom: 20, trailing: 16)
    case .medium: EdgeInsets(top: 22, leading: 24, bottom: 22, trailing: 24)
    case .large: EdgeInsets(top: 36, leading: 32, bottom: 36, trailing: 32)
    }
  }

  var captionSize: CGFloat { self == .small ? 8.5 : self == .medium ? 9.5 : 10 }
  var captionTracking: CGFloat { self == .small ? 1.4 : self == .medium ? 1.8 : 2 }
  var spacing: CGFloat { self == .small ? 8 : self == .medium ? 10 : 12 }
  var lineSpacing: CGFloat { self == .small ? 1.5 : self == .medium ? 3 : 4 }
}

/// A home widget's content: text centered in Newsreader with a small tracked
/// caption under it. `fixed` makes the text report its full height (for
/// ViewThatFits measuring); `trimmed` keeps the caption whole and ends the text
/// in "…" where it runs out of room; otherwise it may shrink a little to fit.
struct CenteredBlock: View {
  let text: String
  let caption: String?
  let size: HomeSize
  let font: Font
  var fixed = false
  var trimmed = false

  @Environment(\.colorScheme) private var scheme
  @Environment(\.widgetRenderingMode) private var renderingMode

  var body: some View {
    let page = Page.of(scheme)
    let fullColor = renderingMode == .fullColor
    VStack(spacing: size.spacing) {
      Text(text)
        .font(font)
        .lineSpacing(size.lineSpacing)
        .multilineTextAlignment(.center)
        .foregroundStyle(fullColor ? page.ink : Color.primary)
        .minimumScaleFactor(fixed || trimmed ? 1 : 0.6)
        .truncationMode(.tail)
        .fixedSize(horizontal: false, vertical: fixed)
      if let caption {
        Text(caption.uppercased())
          .font(Serif.medium(size.captionSize))
          .tracking(size.captionTracking)
          .lineLimit(1)
          .minimumScaleFactor(0.7)
          .foregroundStyle(fullColor ? page.caption : Color.secondary)
          .widgetAccentable()
          .layoutPriority(1)
      }
    }
    .frame(maxWidth: .infinity)
  }
}

/// The home widgets' padding, with their content centered in what's left.
struct HomePage<Content: View>: View {
  let size: HomeSize
  @ViewBuilder let content: Content

  var body: some View {
    content
      .padding(size.padding)
      .frame(maxWidth: .infinity, maxHeight: .infinity)
  }
}

/// Tracked small caps, the app's eyebrow voice.
struct Eyebrow: View {
  let text: String
  var size: CGFloat = 10
  var tracking: CGFloat = 2

  var body: some View {
    Text(text)
      .font(Serif.medium(size))
      .tracking(tracking)
      .lineLimit(1)
      .minimumScaleFactor(0.6)
  }
}
