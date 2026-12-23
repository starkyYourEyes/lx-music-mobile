package cn.kuwo.player.ui;

import android.annotation.SuppressLint;
import android.view.MotionEvent;
import android.view.VelocityTracker;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.ViewGroup;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.common.MapBuilder;
import com.facebook.react.uimanager.PixelUtil;
import com.facebook.react.uimanager.ThemedReactContext;
import com.facebook.react.uimanager.UIManagerHelper;
import com.facebook.react.uimanager.events.Event;
import com.facebook.react.uimanager.events.EventDispatcher;
import com.facebook.react.uimanager.events.NativeGestureUtil;
import com.facebook.react.views.view.ReactViewGroup;
import com.facebook.react.views.view.ReactViewManager;

import java.util.Map;

/**
 * Reports a finger that pulls downwards, also on a list that is already at its top. A gesture written in JavaScript
 * cannot do that, because the list takes the touch away from it.
 */
public class PullViewManager extends ReactViewManager {
  @NonNull
  @Override
  public String getName() {
    return "LXPullView";
  }

  @NonNull
  @Override
  public ReactViewGroup createViewInstance(@NonNull ThemedReactContext context) {
    return new PullView(context);
  }

  @Override
  public Map<String, Object> getExportedCustomDirectEventTypeConstants() {
    Map<String, Object> events = super.getExportedCustomDirectEventTypeConstants();
    events.put("topPull", MapBuilder.of("registrationName", "onPull"));
    events.put("topPullEnd", MapBuilder.of("registrationName", "onPullEnd"));
    return events;
  }

  /** `y` in dp from where the pull began, `velocity` in dp per millisecond. */
  private static class PullEvent extends Event<PullEvent> {
    private final String name;
    private final float y;
    private final float velocity;

    PullEvent(View view, String name, float y, float velocity) {
      super(UIManagerHelper.getSurfaceId(view), view.getId());
      this.name = name;
      this.y = y;
      this.velocity = velocity;
    }

    @NonNull
    @Override
    public String getEventName() {
      return name;
    }

    @Override
    protected WritableMap getEventData() {
      WritableMap data = Arguments.createMap();
      data.putDouble("y", PixelUtil.toDIPFromPixel(y));
      data.putDouble("velocity", PixelUtil.toDIPFromPixel(velocity));
      return data;
    }
  }

  private static class PullView extends ReactViewGroup {
    private final ThemedReactContext context;
    private final int slop;
    /** Set while the touch can still become a pull, and during the pull. */
    private @Nullable VelocityTracker tracker;
    private boolean pulling;
    // Positions on the screen, because the view itself may move with the finger.
    private float downX;
    private float downY;
    private float startY;
    // Where in the view the finger came down.
    private float touchX;
    private float touchY;

    PullView(ThemedReactContext context) {
      super(context);
      this.context = context;
      slop = ViewConfiguration.get(context).getScaledTouchSlop();
    }

    @Override
    public boolean onInterceptTouchEvent(MotionEvent event) {
      return super.onInterceptTouchEvent(event) || startsPull(event);
    }

    @SuppressLint("ClickableViewAccessibility")
    @Override
    public boolean onTouchEvent(MotionEvent event) {
      if (!pulling) {
        // The finger came down beside all children: such a touch does not pass `onInterceptTouchEvent` again.
        startsPull(event);
        return super.onTouchEvent(event);
      }
      track(event);
      float y = Math.max(0, event.getRawY() - startY);
      switch (event.getActionMasked()) {
        case MotionEvent.ACTION_MOVE:
          send("topPull", y, 0);
          break;
        case MotionEvent.ACTION_UP:
          tracker.computeCurrentVelocity(1);
          finish(event, y, tracker.getYVelocity());
          break;
        default:
          // Taken away by the system, or a second finger came.
          finish(event, 0, 0);
      }
      return true;
    }

    @Override
    protected void onDetachedFromWindow() {
      stop();
      super.onDetachedFromWindow();
    }

    /** Watches a touch from its beginning. True once it has become a pull. */
    private boolean startsPull(MotionEvent event) {
      switch (event.getActionMasked()) {
        case MotionEvent.ACTION_DOWN:
          stop();
          tracker = VelocityTracker.obtain();
          track(event);
          downX = event.getRawX();
          downY = event.getRawY();
          touchX = event.getX();
          touchY = event.getY();
          return false;
        case MotionEvent.ACTION_MOVE:
          if (tracker == null) return false;
          track(event);
          float aside = Math.abs(event.getRawX() - downX);
          float down = event.getRawY() - downY;
          if (down > slop && down > aside && !canScrollUp(this, touchX, touchY)) {
            pulling = true;
            startY = event.getRawY();
            getParent().requestDisallowInterceptTouchEvent(true);
            NativeGestureUtil.notifyNativeGestureStarted(this, event);
            return true;
          }
          // Another gesture, such as swiping the cover aside.
          if (aside > slop || down < -slop) stop();
          return false;
        default:
          stop();
          return false;
      }
    }

    private void finish(MotionEvent event, float y, float velocity) {
      stop();
      NativeGestureUtil.notifyNativeGestureEnded(this, event);
      send("topPullEnd", y, velocity);
    }

    private void stop() {
      pulling = false;
      if (tracker != null) tracker.recycle();
      tracker = null;
    }

    private void track(MotionEvent event) {
      MotionEvent onScreen = MotionEvent.obtain(event);
      onScreen.setLocation(event.getRawX(), event.getRawY());
      tracker.addMovement(onScreen);
      onScreen.recycle();
    }

    private void send(String name, float y, float velocity) {
      EventDispatcher dispatcher = UIManagerHelper.getEventDispatcherForReactTag(context, getId());
      if (dispatcher != null) dispatcher.dispatchEvent(new PullEvent(this, name, y, velocity));
    }

    /** Whether a view at this point has content above its upper edge. */
    private static boolean canScrollUp(View view, float x, float y) {
      if (view.canScrollVertically(-1)) return true;
      if (!(view instanceof ViewGroup)) return false;
      ViewGroup group = (ViewGroup) view;
      for (int i = 0; i < group.getChildCount(); i++) {
        View child = group.getChildAt(i);
        float childX = x + group.getScrollX() - child.getX();
        float childY = y + group.getScrollY() - child.getY();
        if (childX >= 0 && childX < child.getWidth() && childY >= 0 && childY < child.getHeight() && canScrollUp(child, childX, childY)) return true;
      }
      return false;
    }
  }
}
