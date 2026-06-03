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

class NativeTabBarManager: NSObject, UITabBarDelegate {
    static let shared = NativeTabBarManager()

    private var tabBar: UITabBar?
    private weak var containerView: TabBarContainerView?
    private var isSettingProgrammatically = false
    var onTabPress: ((Int) -> Void)?

    func install(tabs: [[String: String]]) {
        DispatchQueue.main.async { self._install(tabs: tabs) }
    }

    private func _install(tabs: [[String: String]]) {
        if let tabBar {
            tabBar.items = makeItems(tabs: tabs)
            if let items = tabBar.items, !items.isEmpty, tabBar.selectedItem == nil {
                tabBar.selectedItem = items[0]
            }
            relayout()
            return
        }

        guard tabBar == nil,
              let window = Self.keyWindow() else { return }

        let nativeTabBar = UITabBar()
        nativeTabBar.delegate = self
        nativeTabBar.tintColor = UIColor(red: 0.769, green: 0.514, blue: 0.290, alpha: 1) // #C4834A terracotta
        nativeTabBar.items = makeItems(tabs: tabs)
        nativeTabBar.selectedItem = nativeTabBar.items?.first
        nativeTabBar.translatesAutoresizingMaskIntoConstraints = false

        let container = TabBarContainerView()
        container.translatesAutoresizingMaskIntoConstraints = false
        container.backgroundColor = .clear
        window.addSubview(container)
        NSLayoutConstraint.activate([
            container.leadingAnchor.constraint(equalTo: window.leadingAnchor),
            container.trailingAnchor.constraint(equalTo: window.trailingAnchor),
            container.topAnchor.constraint(equalTo: window.topAnchor),
            container.bottomAnchor.constraint(equalTo: window.bottomAnchor),
        ])

        container.addSubview(nativeTabBar)
        NSLayoutConstraint.activate([
            nativeTabBar.leadingAnchor.constraint(equalTo: container.leadingAnchor),
            nativeTabBar.trailingAnchor.constraint(equalTo: container.trailingAnchor),
            nativeTabBar.bottomAnchor.constraint(equalTo: container.bottomAnchor),
        ])

        container.tabBar = nativeTabBar
        self.containerView = container
        self.tabBar = nativeTabBar
        relayout()
    }

    private func makeItems(tabs: [[String: String]]) -> [UITabBarItem] {
        tabs.map { tab in
            UITabBarItem(
                title: tab["title"],
                image: UIImage(systemName: tab["icon"] ?? ""),
                selectedImage: UIImage(systemName: tab["selectedIcon"] ?? tab["icon"] ?? "")
            )
        }
    }

    func tabBar(_ tabBar: UITabBar, didSelect item: UITabBarItem) {
        guard !isSettingProgrammatically,
              let index = tabBar.items?.firstIndex(of: item) else { return }
        onTabPress?(index)
    }

    func setSelectedIndex(_ index: Int) {
        DispatchQueue.main.async {
            guard let tabBar = self.tabBar,
                  let items = tabBar.items,
                  index < items.count else { return }
            self.isSettingProgrammatically = true
            tabBar.selectedItem = items[index]
            self.isSettingProgrammatically = false
        }
    }

    func setVisible(_ visible: Bool, animated: Bool) {
        DispatchQueue.main.async {
            guard let tabBar = self.tabBar else { return }
            self.relayout()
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

    private func relayout() {
        containerView?.superview?.setNeedsLayout()
        containerView?.superview?.layoutIfNeeded()
        containerView?.setNeedsLayout()
        containerView?.layoutIfNeeded()
        tabBar?.setNeedsLayout()
        tabBar?.layoutIfNeeded()
    }

    private static func keyWindow() -> UIWindow? {
        UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .flatMap { $0.windows }
            .first { $0.isKeyWindow }
    }
}
