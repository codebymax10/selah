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
    private var installAttempts = 0
    private var appearance = "light"
    private var windowStyle = "light"
    var onTabPress: ((Int) -> Void)?

    // Drives UIKit-level surfaces (the bare tab bar's material, alerts, the
    // system keyboard) from the JS-resolved scheme so they can never disagree
    // with the React UI — including when the in-app preference overrides the
    // system setting.
    //
    // `scheme` is the JS-resolved light/dark (drives the bar's tint).
    // `windowStyle` is what the window override must be: "light"/"dark" while
    // the app forces a scheme, "unspecified" when it follows the phone. They
    // differ for "Match system": the resolved scheme is whatever the phone
    // says, but writing THAT to the window override would pin it there and the
    // app could never follow the phone again (the bug where "Match system" on a
    // dark phone stayed light).
    func setAppearance(_ scheme: String, windowStyle: String) {
        DispatchQueue.main.async { self._setAppearance(scheme, windowStyle: windowStyle) }
    }

    private func _setAppearance(_ scheme: String, windowStyle: String) {
        appearance = scheme
        self.windowStyle = windowStyle
        let style: UIUserInterfaceStyle
        switch windowStyle {
        case "dark": style = .dark
        case "light": style = .light
        default: style = .unspecified
        }
        UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .flatMap { $0.windows }
            .forEach { $0.overrideUserInterfaceStyle = style }
        applyTint()
    }

    private func applyTint() {
        guard let tabBar else { return }
        tabBar.tintColor = appearance == "dark"
            ? UIColor(red: 0.831, green: 0.584, blue: 0.416, alpha: 1) // #D4956A lifted terracotta
            : UIColor(red: 0.769, green: 0.514, blue: 0.290, alpha: 1) // #C4834A terracotta
    }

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

        guard let window = Self.keyWindow() else {
            // The key window isn't ready yet (early launch, between scenes, or
            // launched into the background). The JS side has already flipped its
            // `installed` flag, so it won't call us again — retry on the next
            // runloop instead of silently never installing the bar. Bounded so a
            // genuinely window-less state can't spin forever (~5s of attempts).
            installAttempts += 1
            if installAttempts <= 50 {
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) { [weak self] in
                    self?._install(tabs: tabs)
                }
            }
            return
        }
        installAttempts = 0

        let nativeTabBar = UITabBar()
        nativeTabBar.delegate = self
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
        // Re-apply the last scheme pushed from JS: install can land after the
        // first setAppearance call, and the bar must never keep light-mode tint
        // on a dark launch.
        _setAppearance(appearance, windowStyle: windowStyle)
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
            // Derive the off-screen distance from the bar's actual height plus the
            // bottom safe-area inset (a hardcoded 200pt left a visible sliver on
            // taller devices / larger insets). relayout() above ensures the frame
            // is valid; floor the height in case it isn't yet.
            let bottomInset = tabBar.window?.safeAreaInsets.bottom ?? 0
            let hiddenOffset = max(tabBar.frame.height, 60) + bottomInset + 24
            let target: CGAffineTransform = visible ? .identity : CGAffineTransform(translationX: 0, y: hiddenOffset)
            if animated {
                UIView.animate(
                    withDuration: 0.62,
                    delay: 0,
                    usingSpringWithDamping: 0.80,
                    initialSpringVelocity: 0.05,
                    options: [.allowUserInteraction]
                ) { tabBar.transform = target }
            } else {
                // UIView springs on transform are additive: setting the value
                // instantly while one is still running leaves its remaining
                // offset on top, so an instant show mid-hide drew the bar above
                // its spot and slid it down. Cancel the running spring first.
                tabBar.layer.removeAllAnimations()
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
