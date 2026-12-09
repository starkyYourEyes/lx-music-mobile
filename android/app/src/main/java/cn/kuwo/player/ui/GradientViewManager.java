package cn.kuwo.player.ui;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Shader;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.GradientDrawable.Orientation;
import android.os.Build;
import android.view.View;

import com.facebook.react.bridge.ReadableArray;
import com.facebook.react.uimanager.SimpleViewManager;
import com.facebook.react.uimanager.ThemedReactContext;
import com.facebook.react.uimanager.annotations.ReactProp;

public class GradientViewManager extends SimpleViewManager<GradientViewManager.GradientView> {
  @Override
  public String getName() {
    return "LXGradientView";
  }

  @Override
  protected GradientView createViewInstance(ThemedReactContext context) {
    return new GradientView(context);
  }

  @ReactProp(name = "colors", customType = "ColorArray")
  public void setColors(GradientView view, ReadableArray values) {
    int[] colors = null;
    if (values != null && values.size() >= 2 && values.size() <= 4) {
      colors = new int[values.size()];
      for (int i = 0; i < colors.length; i++) colors[i] = values.getInt(i);
    }
    view.colors = colors;
  }

  @ReactProp(name = "locations")
  public void setLocations(GradientView view, ReadableArray values) {
    view.locations = null;
    if (values == null || values.size() < 2 || values.size() > 4) return;
    float[] stops = new float[values.size()];
    float previous = 0;
    for (int i = 0; i < stops.length; i++) {
      float stop = (float) values.getDouble(i);
      if (!(stop >= previous && stop <= 1)) return;
      stops[i] = previous = stop;
    }
    view.locations = stops;
  }

  @ReactProp(name = "angle", defaultFloat = 0)
  public void setAngle(GradientView view, float angle) {
    view.angle = Float.isNaN(angle) || Float.isInfinite(angle) ? 0 : ((angle % 360) + 360) % 360;
  }

  @Override
  protected void onAfterUpdateTransaction(GradientView view) {
    super.onAfterUpdateTransaction(view);
    view.updateGradient();
  }

  public static class GradientView extends View {
    private static final Orientation[] DIRECTIONS = {
      Orientation.TOP_BOTTOM, Orientation.LEFT_RIGHT, Orientation.BOTTOM_TOP, Orientation.RIGHT_LEFT
    };
    private final Paint paint = new Paint(Paint.DITHER_FLAG);
    private final GradientDrawable gradient = new GradientDrawable();
    private int[] colors;
    private float[] locations;
    private float angle;

    GradientView(Context context) {
      super(context);
    }

    @Override
    protected void onSizeChanged(int width, int height, int oldWidth, int oldHeight) {
      super.onSizeChanged(width, height, oldWidth, oldHeight);
      updateGradient();
    }

    private void updateGradient() {
      invalidate();
      int width = getWidth();
      int height = getHeight();
      if (colors == null || width == 0 || height == 0) return;
      float[] stops = locations != null && locations.length == colors.length ? locations : null;
      if (angle % 90 == 0 && (stops == null || Build.VERSION.SDK_INT >= 29)) {
        paint.setShader(null);
        gradient.setOrientation(DIRECTIONS[(int) angle / 90]);
        if (Build.VERSION.SDK_INT >= 29) gradient.setColors(colors, stops);
        else gradient.setColors(colors);
        gradient.setBounds(0, 0, width, height);
        return;
      }
      // GradientDrawable has fixed orientations and only gained custom stops in API 29.
      double radians = Math.toRadians(angle);
      double dx = Math.sin(radians);
      double dy = Math.cos(radians);
      double span = Math.abs(width * dx) + Math.abs(height * dy);
      float halfX = (float) (span * dx / 2);
      float halfY = (float) (span * dy / 2);
      paint.setShader(new LinearGradient(width / 2f - halfX, height / 2f - halfY,
        width / 2f + halfX, height / 2f + halfY, colors, stops, Shader.TileMode.CLAMP));
    }

    @Override
    protected void onDraw(Canvas canvas) {
      super.onDraw(canvas);
      if (colors == null) return;
      if (paint.getShader() == null) gradient.draw(canvas);
      else canvas.drawRect(0, 0, getWidth(), getHeight(), paint);
    }
  }
}
