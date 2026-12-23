package cn.kuwo.player.ui;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.drawable.ColorDrawable;
import android.os.Build;

import androidx.core.content.ContextCompat;

import cn.kuwo.player.R;

/**
 * The window before the first screen is there, and wherever a screen does not cover it.
 * The app has a theme of its own, which the system does not know and which JavaScript can only
 * tell once it runs. So the choice is kept here for the next start.
 */
public final class LaunchTheme {
  private static final String MODE = "theme_mode";

  private LaunchTheme() {}

  private static SharedPreferences preferences(Context context) {
    return context.getSharedPreferences("launch", Context.MODE_PRIVATE);
  }

  private static int style(String mode) {
    if ("light".equals(mode)) return R.style.AppTheme_Light;
    if ("system".equals(mode)) return R.style.AppTheme_System;
    return R.style.AppTheme;
  }

  /** Has to be called before the activity is created. */
  public static void apply(Activity activity) {
    activity.setTheme(style(preferences(activity).getString(MODE, null)));
  }

  public static void update(Activity activity, String mode, boolean dark) {
    int color = ContextCompat.getColor(activity, dark ? R.color.launch_dark : R.color.launch_light);
    activity.getWindow().setBackgroundDrawable(new ColorDrawable(color));
    SharedPreferences preferences = preferences(activity);
    if (mode.equals(preferences.getString(MODE, null))) return;
    preferences.edit().putString(MODE, mode).apply();
    // The system draws the first window by itself. It remembers the style by its name.
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) activity.getSplashScreen().setSplashScreenTheme(style(mode));
  }
}
