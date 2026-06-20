import ExpoModulesCore
import UIKit

class LiquidGlassView: ExpoView {
    // Optional (not implicitly-unwrapped): prop setters can fire around view
    // recycling under Fabric, so every access is guarded rather than force-unwrapped.
    private var effectView: UIVisualEffectView?

    var cornerRadius: CGFloat = 0 {
        didSet { applyCornerRadius() }
    }

    var glassStyle: String = "regular" {
        didSet { rebuildEffect() }
    }

    var glassTintColor: UIColor? {
        didSet { rebuildEffect() }
    }

    var interactive: Bool = false {
        didSet { rebuildEffect() }
    }

    required init(appContext: AppContext? = nil) {
        super.init(appContext: appContext)
        backgroundColor = .clear
        clipsToBounds = true
        rebuildEffect()
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        effectView?.frame = bounds
    }

    private func buildEffect() {
        let view: UIVisualEffectView
        if #available(iOS 26.0, *) {
            let effect = UIGlassEffect(style: glassStyle == "clear" ? .clear : .regular)
            effect.isInteractive = interactive
            effect.tintColor = glassTintColor
            view = UIVisualEffectView(effect: effect)
        } else {
            // Pre-iOS 26 there is no UIGlassEffect. Fall back to a system blur and
            // approximate the tint with a translucent overlay so the requested
            // colour isn't silently dropped. (`interactive` has no pre-26 analog,
            // so it is intentionally skipped on this path.)
            view = UIVisualEffectView(effect: UIBlurEffect(style: .systemMaterial))
            if let tint = glassTintColor {
                view.contentView.backgroundColor = tint.withAlphaComponent(0.18)
            }
        }
        view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.backgroundColor = .clear
        view.frame = bounds
        effectView = view
        applyCornerRadius()
    }

    private func rebuildEffect() {
        effectView?.removeFromSuperview()
        buildEffect()
        if let effectView {
            insertSubview(effectView, at: 0)
        }
    }

    private func applyCornerRadius() {
        layer.cornerRadius = cornerRadius
        effectView?.layer.cornerRadius = cornerRadius
        effectView?.layer.masksToBounds = cornerRadius > 0
    }
}
