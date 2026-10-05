import ExpoModulesCore
import WidgetKit

// The app's side of the iOS widgets (targets/widget). The JS widget sync
// (lib/widgets/syncWidgets.ts) hands over a pre-rendered JSON snapshot; this
// stores it in the App Group the widget extension reads and asks WidgetKit to
// rebuild every timeline. The App Group id must match app.json's
// ios.entitlements and targets/widget/Snapshot.swift.
public class SelahWidgetsModule: Module {
  static let appGroup = "group.com.selahbible.reader"
  static let snapshotKey = "selah.widgets.snapshot"

  public func definition() -> ModuleDefinition {
    Name("SelahWidgets")

    AsyncFunction("setSnapshot") { (json: String) -> Bool in
      guard let defaults = UserDefaults(suiteName: Self.appGroup) else { return false }
      defaults.set(json, forKey: Self.snapshotKey)
      WidgetCenter.shared.reloadAllTimelines()
      return true
    }

    // Kinds of the widgets the reader currently has installed (for analytics).
    AsyncFunction("installedKinds") { (promise: Promise) in
      WidgetCenter.shared.getCurrentConfigurations { result in
        switch result {
        case .success(let infos):
          promise.resolve(Array(Set(infos.map { $0.kind })).sorted())
        case .failure:
          promise.resolve([String]())
        }
      }
    }
  }
}
