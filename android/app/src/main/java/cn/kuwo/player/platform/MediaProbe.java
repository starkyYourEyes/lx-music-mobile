package cn.kuwo.player.platform;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import androidx.media3.common.*;
import androidx.media3.datasource.DataSource;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.datasource.DataSpec;
import androidx.media3.datasource.TransferListener;
import androidx.media3.datasource.cache.CacheDataSource;
import androidx.media3.datasource.cache.Cache;
import androidx.media3.exoplayer.DefaultLoadControl;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import com.facebook.react.bridge.*;
import com.guichaguri.trackplayer.service.player.AudioCacheStore;
import java.io.IOException;
import java.util.HashMap;
import java.util.List;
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
    boolean warm;
    Cache cache;
    ProbeDataSources sources;
    String cacheKey;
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
    if (probe.player != null) probe.player.release();
    Runnable settle = () -> {
      if (!success && !"cancel request".equals(message) && probe.cache != null) {
        probe.cache.removeResource(probe.cacheKey);
      }
      if (success) probe.promise.resolve(true);
      else probe.promise.reject("MEDIA_UNAVAILABLE", message);
    };
    if (probe.sources == null) settle.run();
    else probe.sources.afterClose(settle);
  }

  // ExoPlayer releases its loader asynchronously. A close can commit a final span after
  // player.release(), so settle the promise and purge failed writes only after it finishes.
  static final class ProbeDataSources implements DataSource.Factory {
    private final DataSource.Factory factory;
    private int openSources;
    private Runnable settled;

    ProbeDataSources(DataSource.Factory factory) { this.factory = factory; }

    synchronized void afterClose(Runnable action) {
      settled = action;
      if (openSources == 0) action.run();
    }

    @Override public DataSource createDataSource() {
      DataSource source = factory.createDataSource();
      return new DataSource() {
        private boolean opened;

        @Override public long open(DataSpec spec) throws IOException {
          synchronized (ProbeDataSources.this) {
            if (settled != null) throw new IOException("Media probe has finished");
            opened = true;
            openSources++;
          }
          return source.open(spec);
        }

        @Override public void close() throws IOException {
          if (!opened) return;
          try { source.close(); }
          finally {
            synchronized (ProbeDataSources.this) {
              opened = false;
              if (--openSources == 0 && settled != null) settled.run();
            }
          }
        }

        @Override public Uri getUri() { return source.getUri(); }
        @Override public void addTransferListener(TransferListener listener) { source.addTransferListener(listener); }
        @Override public Map<String, List<String>> getResponseHeaders() { return source.getResponseHeaders(); }
        @Override public int read(byte[] buffer, int offset, int length) throws IOException {
          return source.read(buffer, offset, length);
        }
      };
    }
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
      if (source instanceof CacheDataSource.Factory) {
        probe.cache = ((CacheDataSource.Factory) source).getCache();
        probe.sources = new ProbeDataSources(source);
        source = probe.sources;
      }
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
        @Override public void onPlayerError(PlaybackException error) {
          if (probes.get(id) == probe) finish(id, false, "Audio could not be loaded");
        }
      });
      probe.player.setMediaItem(new MediaItem.Builder().setUri(url).setCustomCacheKey(probe.cacheKey).build());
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

  @ReactMethod public void validate(String id, String url, ReadableMap headers, String cacheKey, boolean cacheWrite, Promise promise) {
    startPreparation(id, url, headers, cacheKey, cacheWrite, promise, false);
  }

  @ReactMethod public void warm(String id, String url, ReadableMap headers, String cacheKey, boolean cacheWrite, Promise promise) {
    startPreparation(id, url, headers, cacheKey, cacheWrite, promise, true);
  }

  private void startPreparation(String id, String url, ReadableMap headers, String cacheKey, boolean cacheWrite,
                                Promise promise, boolean warm) {
    handler.post(() -> {
      Probe probe = begin(id, promise, warm);
      if (probe == null) return;
      try {
        probe.cacheKey = cacheKey;
        DataSource.Factory source = http(headers);
        if (cacheKey != null) source = AudioCacheStore.get(getReactApplicationContext()).wrap(source, cacheWrite);
        if (warm && (!cacheWrite || !(source instanceof CacheDataSource.Factory))) finish(id, true, "");
        else prepare(id, probe, url, source);
      } catch (Exception error) { finish(id, false, "Audio cache unavailable"); }
    });
  }

  @ReactMethod public void cancel(String id) { handler.post(() -> finish(id, false, "cancel request")); }
  @Override public void invalidate() {
    handler.post(() -> { for (String id : probes.keySet().toArray(new String[0])) finish(id, false, "cancel request"); });
    super.invalidate();
  }
}
