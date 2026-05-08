import ExpoModulesCore
import UIKit

class LiquidGlassView: ExpoView {
    private var effectView: UIVisualEffectView!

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
        buildEffect()
        addSubview(effectView)
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        effectView.frame = bounds
    }

    private func buildEffect() {
        if #available(iOS 26.0, *) {
            let effect = UIGlassEffect.init(
                style: glassStyle == "clear" ? .clear : .regular
            )
            effect.isInteractive = interactive
            effect.tintColor = glassTintColor
            effectView = UIVisualEffectView(effect: effect)
        } else {
            effectView = UIVisualEffectView(
                effect: UIBlurEffect(style: .systemMaterial)
            )
        }
        effectView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        effectView.backgroundColor = .clear
        applyCornerRadius()
    }

    private func rebuildEffect() {
        effectView.removeFromSuperview()
        buildEffect()
        insertSubview(effectView, at: 0)
    }

    private func applyCornerRadius() {
        layer.cornerRadius = cornerRadius
        effectView?.layer.cornerRadius = cornerRadius
        effectView?.layer.masksToBounds = cornerRadius > 0
    }
}
