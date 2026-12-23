package cn.kuwo.player.ui;

import android.view.View;

import com.facebook.react.uimanager.SimpleViewManager;
import com.facebook.react.uimanager.ThemedReactContext;

/** Inside a Modal it lets the window reach behind the navigation bar, which React Native has no option for. */
public class BehindBarsViewManager extends SimpleViewManager<View> {
  @Override
  public String getName() {
    return "LXBehindBarsView";
  }

  @Override
  @SuppressWarnings("deprecation")
  protected View createViewInstance(ThemedReactContext context) {
    View view = new View(context);
    view.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    return view;
  }
}
