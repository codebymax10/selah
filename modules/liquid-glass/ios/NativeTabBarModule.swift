import ExpoModulesCore

public class NativeTabBarModule: Module {
    public func definition() -> ModuleDefinition {
        Name("NativeTabBar")

        Events("onTabPress")

        OnCreate {
            NativeTabBarManager.shared.onTabPress = { [weak self] index in
                self?.sendEvent("onTabPress", ["index": index])
            }
        }

        Function("install") { (tabs: [[String: String]]) in
            NativeTabBarManager.shared.install(tabs: tabs)
        }

        Function("setSelectedIndex") { (index: Int) in
            NativeTabBarManager.shared.setSelectedIndex(index)
        }

        Function("setVisible") { (visible: Bool, animated: Bool) in
            NativeTabBarManager.shared.setVisible(visible, animated: animated)
        }

        Function("setAppearance") { (scheme: String, windowStyle: String) in
            NativeTabBarManager.shared.setAppearance(scheme, windowStyle: windowStyle)
        }
    }
}
