import UIKit

// Only forwards touches that land within the tab bar's frame.
// Everything else returns nil so touches fall through to React Native.
private class TabBarContainerView: UIView {
    weak var tabBar: UITabBar?

    override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
        guard let tabBar else { return nil }
        let tabBarFrame = tabBar.convert(tabBar.bounds, to: self)
        guard tabBarFrame.contains(point) else { return nil }
        return super.hitTest(point, with: event)
    }
}

class NativeTabBarManager: NSObject, UITabBarControllerDelegate {
    static let shared = NativeTabBarManager()

    private var tabBarController: UITabBarController?
    private var isSettingProgrammatically = false
    var onTabPress: ((Int) -> Void)?

    func install(tabs: [[String: String]]) {
        DispatchQueue.main.async { self._install(tabs: tabs) }
    }

    private func _install(tabs: [[String: String]]) {
        if let tbc = tabBarController {
            tbc.viewControllers = makeViewControllers(tabs: tabs)
            if tbc.selectedIndex >= tabs.count {
                tbc.selectedIndex = max(tabs.count - 1, 0)
            }
            return
        }

        guard tabBarController == nil,
              let window = Self.keyWindow(),
              let rootVC = window.rootViewController else { return }

        let tbc = UITabBarController()
        tbc.delegate = self
        tbc.tabBar.tintColor = UIColor(red: 0.769, green: 0.514, blue: 0.290, alpha: 1) // #C4834A terracotta

        tbc.viewControllers = makeViewControllers(tabs: tabs)

        let container = TabBarContainerView(frame: rootVC.view.bounds)
        container.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        container.backgroundColor = .clear

        rootVC.addChild(tbc)
        tbc.view.frame = container.bounds
        tbc.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        tbc.view.backgroundColor = .clear
        container.addSubview(tbc.view)
        tbc.didMove(toParent: rootVC)
        rootVC.view.addSubview(container)

        container.tabBar = tbc.tabBar
        self.tabBarController = tbc
    }

    private func makeViewControllers(tabs: [[String: String]]) -> [UIViewController] {
        tabs.map { tab in
            let vc = UIViewController()
            vc.view.backgroundColor = .clear
            vc.view.isUserInteractionEnabled = false
            vc.tabBarItem = UITabBarItem(
                title: tab["title"],
                image: UIImage(systemName: tab["icon"] ?? ""),
                selectedImage: UIImage(systemName: tab["selectedIcon"] ?? tab["icon"] ?? "")
            )
            return vc
        }
    }

    func tabBarController(_ tabBarController: UITabBarController, didSelect viewController: UIViewController) {
        guard !isSettingProgrammatically,
              let index = tabBarController.viewControllers?.firstIndex(of: viewController) else { return }
        onTabPress?(index)
    }

    func setSelectedIndex(_ index: Int) {
        DispatchQueue.main.async {
            guard let tbc = self.tabBarController,
                  index < (tbc.viewControllers?.count ?? 0) else { return }
            self.isSettingProgrammatically = true
            tbc.selectedIndex = index
            self.isSettingProgrammatically = false
        }
    }

    func setVisible(_ visible: Bool, animated: Bool) {
        DispatchQueue.main.async {
            guard let tabBar = self.tabBarController?.tabBar else { return }
            let target: CGAffineTransform = visible ? .identity : CGAffineTransform(translationX: 0, y: 200)
            if animated {
                UIView.animate(
                    withDuration: 0.62,
                    delay: 0,
                    usingSpringWithDamping: 0.80,
                    initialSpringVelocity: 0.05,
                    options: [.allowUserInteraction]
                ) { tabBar.transform = target }
            } else {
                tabBar.transform = target
            }
        }
    }

    private static func keyWindow() -> UIWindow? {
        UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .flatMap { $0.windows }
            .first { $0.isKeyWindow }
    }
}
