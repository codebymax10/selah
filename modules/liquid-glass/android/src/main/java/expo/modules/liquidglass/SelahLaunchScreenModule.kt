package expo.modules.liquidglass

import android.view.View
import android.view.ViewGroup
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class SelahLaunchScreenModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SelahLaunchScreen")

    Function("hide") {
      appContext.currentActivity?.runOnUiThread {
        val decorView = appContext.currentActivity?.window?.decorView ?: return@runOnUiThread
        val overlay = decorView.findViewWithTag<View>(LAUNCH_OVERLAY_TAG) ?: return@runOnUiThread

        overlay.animate()
          .alpha(0f)
          .setDuration(300L)
          .withEndAction {
            (overlay.parent as? ViewGroup)?.removeView(overlay)
          }
          .start()
      }
    }
  }

  private companion object {
    const val LAUNCH_OVERLAY_TAG = "selah_launch_overlay"
  }
}
