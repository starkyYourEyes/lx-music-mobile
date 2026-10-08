package cn.kuwo.player.platform;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.ServiceConnection;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import androidx.media3.common.*;
import androidx.media3.datasource.DataSource;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.datasource.cache.CacheDataSource;
import androidx.media3.datasource.cache.Cache;
import androidx.media3.exoplayer.DefaultLoadControl;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import com.facebook.react.bridge.*;
import com.guichaguri.trackplayer.service.MusicBinder;
import com.guichaguri.trackplayer.service.MusicService;
import com.guichaguri.trackplayer.service.Utils;
import com.guichaguri.trackplayer.service.player.LocalPlayback;
import java.util.HashMap;
import java.util.Map;

/** Silent preparation; no native queue, audio focus, notification or listening events. */
@androidx.media3.common.util.UnstableApi
public class MediaProbe extends ReactContextBaseJavaModule {
  private final Handler handler = new Handler(Looper.getMainLooper());
  private final Map<String, Probe> probes = new HashMap<>();
  private static class Probe {
    ExoPlayer player;
    Promise promise;
    Runnable timeout;
    Runnable bindTimeout;
    ServiceConnection connection;
    boolean bound;
    boolean warm;
    Cache cache;
    String url;
  }
  public MediaProbe(ReactApplicationContext context) { super(context); }
  @Override public String getName() { return "MediaProbe"; }

  @ReactMethod public void isNetworkAvailable(Promise promise) {
    ConnectivityManager manager = (ConnectivityManager) getReactApplicationContext().getSystemService(Context.CONNECTIVITY_SERVICE);
    NetworkInfo network = manager == null ? null : manager.getActiveNetworkInfo();
    promise.resolve(network != null && network.isConnected());
  }

  private void finish(String id, boolean success, String message) {
    Probe probe = probes.remove(id);
    if (probe == null) return;
    handler.removeCallbacks(probe.timeout);
    if (probe.bindTimeout != null) handler.removeCallbacks(probe.bindTimeout);
    if (probe.player != null) probe.player.release();
    if (probe.bound) getReactApplicationContext().unbindService(probe.connection);
    // Invalid media must not poison a later retry at the same URL. Cancellation
    // keeps valid partial spans, just like stopping ordinary cached playback.
    if (!success && !"cancel request".equals(message) && probe.cache != null) {
      try { probe.cache.removeResource(probe.url); } catch (Exception ignored) { }
    }
    if (success) probe.promise.resolve(true);
    else probe.promise.reject("MEDIA_UNAVAILABLE", message);
  }

  private DataSource.Factory http(ReadableMap headers) {
    Map<String, String> requestHeaders = new HashMap<>();
    ReadableMapKeySetIterator keys = headers.keySetIterator();
    while (keys.hasNextKey()) {
      String key = keys.nextKey();
      requestHeaders.put(key, headers.getString(key));
    }
    return new DefaultHttpDataSource.Factory()
      .setUserAgent("Mozilla/5.0 (Linux; Android 10; Pixel 3) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/79.0.3945.79 Mobile Safari/537.36")
      .setConnectTimeoutMs(6000).setReadTimeoutMs(6000)
      .setAllowCrossProtocolRedirects(true).setDefaultRequestProperties(requestHeaders);
  }

  private void prepare(String id, Probe probe, String url, DataSource.Factory source) {
    if (probes.get(id) != probe) return;
    try {
      probe.url = url;
      if (source instanceof CacheDataSource.Factory) probe.cache = ((CacheDataSource.Factory) source).getCache();
      probe.player = new ExoPlayer.Builder(getReactApplicationContext())
        .setMediaSourceFactory(new DefaultMediaSourceFactory(source))
        .setLoadControl(new DefaultLoadControl.Builder().setBufferDurationsMs(5000, 10000, 1500, 2000)
          .setTargetBufferBytes(2 * 1024 * 1024).setPrioritizeTimeOverSizeThresholds(false).build())
        .setAudioAttributes(AudioAttributes.DEFAULT, false).build();
      probe.player.setVolume(0);
      probe.player.setPlayWhenReady(false);
      probe.player.addListener(new Player.Listener() {
        @Override public void onPlaybackStateChanged(int state) {
          if (state != Player.STATE_READY || probes.get(id) != probe) return;
          boolean audio = false;
          for (Tracks.Group group : probe.player.getCurrentTracks().getGroups()) {
            if (group.getType() == C.TRACK_TYPE_AUDIO && group.isSupported()) audio = true;
          }
          finish(id, audio, audio ? "" : "No decodable audio track");
        }
        @Override public void onPlayerError(PlaybackException error) { finish(id, false, "Audio could not be loaded"); }
      });
      probe.player.setMediaItem(MediaItem.fromUri(url));
      probe.player.prepare();
    } catch (Exception error) { finish(id, false, "Audio preparation failed"); }
  }

  private Probe begin(String id, Promise promise, boolean warm) {
    if (probes.size() >= 2 || probes.containsKey(id)) {
      promise.reject("MEDIA_BUSY", "Media preparation is busy");
      return null;
    }
    // Never let an obsolete prefetch compete with the new one.
    if (warm) for (String previous : probes.keySet().toArray(new String[0])) {
      if (probes.get(previous).warm) finish(previous, false, "cancel request");
    }
    Probe probe = new Probe();
    probe.promise = promise;
    probe.warm = warm;
    probe.timeout = () -> finish(id, false, "Audio preparation timed out");
    probes.put(id, probe);
    handler.postDelayed(probe.timeout, 10000);
    return probe;
  }

  @ReactMethod public void validate(String id, String url, ReadableMap headers, Promise promise) {
    startPreparation(id, url, headers, promise, false);
  }

  @ReactMethod public void warm(String id, String url, ReadableMap headers, Promise promise) {
    startPreparation(id, url, headers, promise, true);
  }

  private void withoutCache(String id, Probe probe, String url, ReadableMap headers) {
    if (probe.warm) finish(id, true, "");
    else prepare(id, probe, url, http(headers));
  }

  private void startPreparation(String id, String url, ReadableMap headers, Promise promise, boolean warm) {
    handler.post(() -> {
      Probe probe = begin(id, promise, warm);
      if (probe == null) return;
      probe.connection = new ServiceConnection() {
        @Override public void onServiceConnected(ComponentName name, IBinder service) {
          if (probes.get(id) != probe) return;
          if (probe.bindTimeout != null) handler.removeCallbacks(probe.bindTimeout);
          try {
            MusicBinder binder = (MusicBinder) service;
            if (!(binder.getPlayback() instanceof LocalPlayback)) { withoutCache(id, probe, url, headers); return; }
            DataSource.Factory source = ((LocalPlayback) binder.getPlayback()).enableCaching(http(headers));
            // With the user's cache disabled there is no reusable buffer to fill.
            if (!(source instanceof CacheDataSource.Factory)) { withoutCache(id, probe, url, headers); return; }
            prepare(id, probe, url, source);
          } catch (Exception error) { finish(id, false, "Audio cache unavailable"); }
        }
        @Override public void onServiceDisconnected(ComponentName name) { finish(id, false, "cancel request"); }
        @Override public void onNullBinding(ComponentName name) { withoutCache(id, probe, url, headers); }
      };
      Intent intent = new Intent(getReactApplicationContext(), MusicService.class).setAction(Utils.CONNECT_INTENT);
      // Bind only to the already-playing service; prefetch must never start playback.
      try {
        probe.bound = getReactApplicationContext().bindService(intent, probe.connection, 0);
        if (!probe.bound) withoutCache(id, probe, url, headers);
        else {
          // Binding without AUTO_CREATE may return true for a stopped service
          // without ever delivering a binder. Cold URL validation still works.
          probe.bindTimeout = () -> {
            if (probes.get(id) != probe || probe.player != null) return;
            if (probe.bound) {
              getReactApplicationContext().unbindService(probe.connection);
              probe.bound = false;
            }
            withoutCache(id, probe, url, headers);
          };
          handler.postDelayed(probe.bindTimeout, 500);
        }
      } catch (Exception error) { finish(id, false, "Audio cache unavailable"); }
    });
  }

  @ReactMethod public void cancel(String id) { handler.post(() -> finish(id, false, "cancel request")); }
  @Override public void invalidate() {
    handler.post(() -> { for (String id : probes.keySet().toArray(new String[0])) finish(id, false, "cancel request"); });
    super.invalidate();
  }
}
