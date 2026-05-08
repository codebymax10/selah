import UIKit

class NativeTabBarManager: NSObject, UITabBarControllerDelegate {
    static let shared = NativeTabBarManager()

    private var tabController: UITabBarController?
    var onTabPress: ((Int) -> Void)?

    func install(tabs: [[String: String]]) {
        DispatchQueue.main.async { self._install(tabs: tabs) }
    }

    private func _install(tabs: [[String: String]]) {
        guard tabController == nil,
              let window = Self.keyWindow(),
              let rootVC = window.rootViewController else { return }

        let tc = UITabBarController()
        if #available(iOS 18.0, *) {
            tc.mode = .tabBar
        }
        tc.delegate = self

        tc.viewControllers = tabs.enumerated().map { i, tab in
            let vc = PassthroughViewController()
            vc.tabBarItem = UITabBarItem(
                title: tab["title"],
                image: UIImage(systemName: tab["icon"] ?? ""),
                selectedImage: UIImage(systemName: tab["selectedIcon"] ?? tab["icon"] ?? "")
            )
            return vc
        }

        let overlay = PassthroughView(frame: rootVC.view.bounds)
        overlay.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        overlay.backgroundColor = .clear

        rootVC.addChild(tc)
        tc.view.frame = overlay.bounds
        tc.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        tc.view.backgroundColor = .clear
        overlay.addSubview(tc.view)
        tc.didMove(toParent: rootVC)

        rootVC.view.addSubview(overlay)
        self.tabController = tc
    }

    func setSelectedIndex(_ index: Int) {
        DispatchQueue.main.async {
            self.tabController?.selectedIndex = index
        }
    }

    // MARK: - UITabBarControllerDelegate

    func tabBarController(_ tc: UITabBarController, didSelect vc: UIViewController) {
        onTabPress?(tc.selectedIndex)
    }

    // MARK: - Helpers

    private static func keyWindow() -> UIWindow? {
        UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .flatMap { $0.windows }
            .first { $0.isKeyWindow }
    }
}

// Transparent VC — lets React Native content show through
private class PassthroughViewController: UIViewController {
    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .clear
        view.isUserInteractionEnabled = false
    }
}

// Passes all touches through UNLESS they land on an interactive subview (the tab bar)
class PassthroughView: UIView {
    override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
        let hit = super.hitTest(point, with: event)
        return hit == self ? nil : hit
    }
}
