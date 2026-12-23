package cn.kuwo.player.ui;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.SweepGradient;
import android.view.View;

import com.facebook.react.uimanager.SimpleViewManager;
import com.facebook.react.uimanager.ThemedReactContext;
import com.facebook.react.uimanager.annotations.ReactProp;

/**
 * The record and the tonearm of the play page.
 * Drawn as vectors so that they cost no bitmap memory at any size.
 */
public class TurntableViewManager extends SimpleViewManager<TurntableViewManager.TurntableView> {
  @Override
  public String getName() {
    return "LXTurntableView";
  }

  @Override
  protected TurntableView createViewInstance(ThemedReactContext context) {
    return new TurntableView(context);
  }

  @ReactProp(name = "part")
  public void setPart(TurntableView view, String part) {
    view.arm = "arm".equals(part);
    view.prepare();
  }

  @ReactProp(name = "tint", customType = "Color", defaultInt = Color.WHITE)
  public void setTint(TurntableView view, int tint) {
    view.tint = tint;
    view.invalidate();
  }

  public static class TurntableView extends View {
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path tube = new Path();
    private final Path tubeLight = new Path();
    private final Path lift = new Path();
    private final RectF rect = new RectF();
    private Shader sheen;
    private Shader metal;
    private Shader mount;
    private Shader head;
    private boolean arm;
    private int tint = Color.WHITE;

    TurntableView(Context context) {
      super(context);
      // Straight down from the pivot, then bent towards the center of the record.
      tube.moveTo(0, 0);
      tube.lineTo(-26, 142);
      tube.quadTo(-30, 163.6f, -46.4f, 186.3f);
      tubeLight.moveTo(-1.6f, 0);
      tubeLight.lineTo(-27.6f, 141.5f);
      tubeLight.quadTo(-31.5f, 162.6f, -47, 184);
      lift.moveTo(7.5f, 10);
      lift.quadTo(15, 12, 16.5f, 18.5f);
    }

    @Override
    protected void onSizeChanged(int width, int height, int oldWidth, int oldHeight) {
      super.onSizeChanged(width, height, oldWidth, oldHeight);
      prepare();
    }

    private void prepare() {
      invalidate();
      sheen = metal = mount = head = null;
      if (getWidth() == 0) return;
      if (arm) {
        metal = new LinearGradient(-8, 0, 8, 2,
          new int[]{0xFFF2F4F6, 0xFFC3C8CD, 0xFF8E949B}, null, Shader.TileMode.MIRROR);
        mount = new RadialGradient(-6, -9, 34,
          new int[]{0xFFFAFAFA, 0xFFCDD1D6, 0xFF8B9198}, new float[]{0, .62f, 1}, Shader.TileMode.CLAMP);
        head = new LinearGradient(-8, 0, 8, 28, 0xFF4A4F55, 0xFF1B1D20, Shader.TileMode.CLAMP);
      } else {
        float center = getWidth() / 2f;
        // Two opposite pairs of light streaks, as on a real record under one lamp.
        sheen = new SweepGradient(center, center,
          new int[]{0x05FFFFFF, 0x05FFFFFF, 0x30FFFFFF, 0x05FFFFFF, 0x05FFFFFF, 0x05FFFFFF, 0x22FFFFFF, 0x05FFFFFF, 0x05FFFFFF},
          new float[]{0, .54f, .625f, .71f, .75f, .04f + .75f, .125f + .75f, .21f + .75f, 1});
      }
    }

    @Override
    protected void onDraw(Canvas canvas) {
      super.onDraw(canvas);
      if (getWidth() == 0) return;
      if (arm) drawArm(canvas);
      else drawRecord(canvas);
    }

    private void drawRecord(Canvas canvas) {
      float center = getWidth() / 2f;
      float radius = center;
      fill(0xFF131416);
      canvas.drawCircle(center, center, radius, paint);
      float line = Math.max(1, radius * .0055f);
      stroke(0x0FFFFFFF, line);
      for (float r = .955f; r > .3f; r -= .031f) canvas.drawCircle(center, center, radius * r, paint);
      // Gaps between the tracks.
      stroke(0x59000000, line * 2);
      canvas.drawCircle(center, center, radius * .83f, paint);
      canvas.drawCircle(center, center, radius * .71f, paint);
      fill(Color.WHITE);
      paint.setShader(sheen);
      canvas.drawCircle(center, center, radius, paint);
      stroke(0x24FFFFFF, line);
      canvas.drawCircle(center, center, radius - line / 2, paint);
    }

    /**
     * The view is only as large as the mount, with the pivot in its center: a plain rotation turns the arm,
     * and the rest is drawn outside of the bounds (React Native views do not clip their children).
     */
    private void drawArm(Canvas canvas) {
      canvas.save();
      canvas.translate(getWidth() / 2f, getHeight() / 2f);
      canvas.scale(getWidth() / 48f, getWidth() / 48f);

      canvas.save();
      canvas.translate(4, 6);
      stroke(0x2E000000, 8);
      canvas.drawPath(tube, paint);
      canvas.restore();

      fill(Color.WHITE);
      paint.setShader(mount);
      canvas.drawCircle(0, 0, 23, paint);
      stroke(0x33000000, 1.2f);
      canvas.drawCircle(0, 0, 23, paint);
      canvas.drawCircle(0, 0, 17, paint);

      canvas.save();
      canvas.rotate(10.4f);
      stroke(Color.WHITE, 5);
      paint.setShader(metal);
      canvas.drawLine(0, 0, 0, -34, paint);
      fill(Color.WHITE);
      paint.setShader(head);
      rect.set(-9, -44, 9, -25);
      canvas.drawRoundRect(rect, 3.5f, 3.5f, paint);
      stroke(0x4DFFFFFF, 1);
      canvas.drawLine(-8, -38, 8, -38, paint);
      canvas.drawLine(-8, -31.5f, 8, -31.5f, paint);
      canvas.restore();

      stroke(Color.WHITE, 6);
      paint.setShader(metal);
      canvas.drawPath(tube, paint);
      stroke(0x80FFFFFF, 1.3f);
      canvas.drawPath(tubeLight, paint);

      fill(Color.WHITE);
      paint.setShader(mount);
      canvas.drawCircle(0, 0, 12, paint);
      stroke(0x33000000, 1.2f);
      canvas.drawCircle(0, 0, 12, paint);
      fill(0xFF5B6066);
      canvas.drawCircle(0, 0, 4.5f, paint);

      canvas.save();
      canvas.translate(-46.4f, 186.3f);
      canvas.rotate(36);
      fill(0xFF9AA0A7);
      rect.set(-4, -3, 4, 3);
      canvas.drawRoundRect(rect, 1.5f, 1.5f, paint);
      stroke(0xFFB9BEC4, 2.2f);
      canvas.drawPath(lift, paint);
      fill(Color.WHITE);
      paint.setShader(head);
      rect.set(-8.5f, 2, 8.5f, 30);
      canvas.drawRoundRect(rect, 4, 4, paint);
      fill(0x29FFFFFF);
      rect.set(-5.5f, 6, -2.5f, 25);
      canvas.drawRoundRect(rect, 1.5f, 1.5f, paint);
      fill(tint);
      rect.set(-4.5f, 29, 4.5f, 33.5f);
      canvas.drawRoundRect(rect, 1.5f, 1.5f, paint);
      canvas.restore();
      canvas.restore();
    }

    private void fill(int color) {
      paint.setShader(null);
      paint.setStyle(Paint.Style.FILL);
      paint.setColor(color);
    }

    private void stroke(int color, float width) {
      paint.setShader(null);
      paint.setStyle(Paint.Style.STROKE);
      paint.setStrokeCap(Paint.Cap.ROUND);
      paint.setStrokeWidth(width);
      paint.setColor(color);
    }
  }
}
