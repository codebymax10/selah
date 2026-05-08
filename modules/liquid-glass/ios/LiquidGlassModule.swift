import ExpoModulesCore

public class LiquidGlassModule: Module {
    public func definition() -> ModuleDefinition {
        Name("LiquidGlass")

        View(LiquidGlassView.self) {
            Prop("cornerRadius") { (view: LiquidGlassView, value: Double) in
                view.cornerRadius = CGFloat(value)
            }
            Prop("glassStyle") { (view: LiquidGlassView, value: String) in
                view.glassStyle = value
            }
            Prop("tintColor") { (view: LiquidGlassView, value: UIColor?) in
                view.glassTintColor = value
            }
            Prop("interactive") { (view: LiquidGlassView, value: Bool) in
                view.interactive = value
            }
        }
    }
}
