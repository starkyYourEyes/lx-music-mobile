package cn.kuwo.player.platform;

import android.content.Context;
import android.content.ContextWrapper;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import androidx.media3.common.AudioAttributes;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.DataSource;
import androidx.media3.datasource.DataSourceInputStream;
import androidx.media3.datasource.DataSpec;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.datasource.cache.SimpleCache;
import androidx.media3.exoplayer.ExoPlayer;
import cn.kuwo.player.cache.AudioCacheModule;
import com.facebook.react.bridge.*;
import com.guichaguri.trackplayer.service.models.Track;
import com.guichaguri.trackplayer.service.player.AudioCacheStore;
import java.io.*;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static cn.kuwo.player.platform.SourceSyncChecks.check;
import static cn.kuwo.player.platform.SourceSyncChecks.main;

@UnstableApi
public final class AudioCacheChecks {
  private static final int LIMIT = 4 * 1024 * 1024;
  private final ReactApplicationContext context;
  private final AudioCacheStore store;
  private final AudioCacheModule module;
  private final ServerSocket server;
  private final AtomicInteger requests = new AtomicInteger();
  private final byte[] wav = SourceSyncChecks.wave();
  private volatile byte[] body = wav;

  private AudioCacheChecks(ReactApplicationContext context, AudioCacheStore store) throws IOException {
    this.context = context;
    this.store = store;
    module = new AudioCacheModule(context);
    server = new ServerSocket(0, 8, InetAddress.getByName("127.0.0.1"));
    Thread http = new Thread(() -> {
      while (!server.isClosed()) {
        try (Socket client = server.accept()) {
          BufferedReader reader = new BufferedReader(new InputStreamReader(client.getInputStream(), StandardCharsets.US_ASCII));
          String path = reader.readLine();
          String line;
          while ((line = reader.readLine()) != null && !line.isEmpty()) { }
          requests.incrementAndGet();
          byte[] response = body;
          OutputStream out = client.getOutputStream();
          out.write(("HTTP/1.1 200 OK\r\nContent-Type: application/octet-stream\r\nContent-Length: " +
            response.length + "\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
          if (path != null && path.contains("/trickle")) {
            for (byte value : response) {
              out.write(value);
              out.flush();
              SystemClock.sleep(600);
            }
          } else out.write(response);
        } catch (IOException ignored) { }
      }
    }, "audio-cache-fixture");
    http.setDaemon(true);
    http.start();
  }

  public static String run(Context target) throws Exception {
    // Select an isolated files directory before any playback or cache module is initialized.
    File root = target.getDir("audio-cache-checks", Context.MODE_PRIVATE);
    Context isolated = new ContextWrapper(target) {
      @Override public Context getApplicationContext() { return this; }
      @Override public File getFilesDir() { return root; }
    };
    AudioCacheStore store = AudioCacheStore.get(isolated);
    check(store.cache() != null && SimpleCache.isCacheFolderLocked(new File(root, "TrackPlayer")), "isolated cache directory");
    AudioCacheChecks test = new AudioCacheChecks(new ReactApplicationContext(target), store);
    try {
      test.configure(true, LIMIT);
      test.clear();
      test.sameKeyDifferentUrlHitsCache();
      test.readOnlyTrackWritesNothing();
      test.validateFailureDropsWrittenBytes();
      test.clearKeepsExceptedKeys();
      test.shrinkEvictsImmediately();
      test.statsCountCompleteAndPartial();
      test.exportDetectsExtension();
      test.purgeLegacyRemovesUrlKeys();
      test.placeholderUrlPlaysFromCompleteCache();
      return "Audio cache: 9 checks passed (loopback WAV, stable keys, LRU and cache-only export).\n";
    } finally {
      test.server.close();
      try { test.clear(); } finally { test.module.invalidate(); }
    }
  }

  private interface Call { void invoke(Promise promise); }

  private Object call(Call call) throws Exception {
    SourceSyncChecks.Result result = new SourceSyncChecks.Result();
    call.invoke(result.promise);
    result.await();
    return result.value;
  }

  private void rejects(Call call, String message) throws Exception {
    SourceSyncChecks.Result result = new SourceSyncChecks.Result();
    call.invoke(result.promise);
    check(result.done.await(15, TimeUnit.SECONDS) && result.rejected, message);
  }

  private void configure(boolean enabled, long bytes) throws Exception {
    call(p -> module.configure(enabled, bytes, p));
  }

  private void clear(String... except) throws Exception {
    call(p -> module.clear(JavaOnlyArray.of((Object[]) except), p));
  }

  private boolean complete(String key) throws Exception {
    return (Boolean) call(p -> module.isComplete(key, p));
  }

  private String url(String path) { return "http://127.0.0.1:" + server.getLocalPort() + "/" + path; }

  private void seed(String key, byte[] bytes, int count) throws Exception {
    body = bytes;
    DataSource source = store.wrap(new DefaultHttpDataSource.Factory(), true).createDataSource();
    DataSpec spec = new DataSpec.Builder().setUri(url("fixture")).setKey(key).build();
    try (DataInputStream in = new DataInputStream(new DataSourceInputStream(source, spec))) {
      byte[] actual = new byte[count];
      in.readFully(actual);
      check(Arrays.equals(actual, Arrays.copyOf(bytes, count)), "fixture bytes " + key);
    } finally {
      body = wav;
    }
  }

  private void play(String url, String key, Boolean write) throws Exception {
    Bundle bundle = new Bundle();
    bundle.putString("url", url);
    bundle.putString("cacheKey", key);
    if (write != null) bundle.putBoolean("cacheWrite", write);
    CountDownLatch ended = new CountDownLatch(1);
    AtomicReference<ExoPlayer> player = new AtomicReference<>();
    AtomicReference<PlaybackException> failure = new AtomicReference<>();
    try {
      main(() -> {
        Track track = new Track(context, bundle, 0);
        ExoPlayer exo = new ExoPlayer.Builder(context).build();
        player.set(exo);
        exo.setAudioAttributes(AudioAttributes.DEFAULT, false);
        exo.setVolume(0);
        exo.addListener(new Player.Listener() {
          @Override public void onPlaybackStateChanged(int state) {
            if (state == Player.STATE_ENDED) ended.countDown();
          }
          @Override public void onPlayerError(PlaybackException error) { failure.set(error); ended.countDown(); }
        });
        exo.addMediaSource(0, track.toMediaSource(context));
        exo.prepare();
        exo.setPlayWhenReady(true);
      });
      check(ended.await(15, TimeUnit.SECONDS) && failure.get() == null, "track playback " + key + ": " + failure.get());
    } finally {
      if (player.get() != null) main(() -> player.get().release());
    }
  }

  private void sameKeyDifferentUrlHitsCache() throws Exception {
    String key = "wy_song_320k_a";
    play(url("first.wav"), key, null);
    int filled = requests.get();
    check(filled > 0 && complete(key), "default write completed stable key");
    play(url("second.wav"), key, false);
    check(requests.get() == filled, "second URL added a request");
  }

  private void readOnlyTrackWritesNothing() throws Exception {
    int before = requests.get();
    long bytes = store.cache().getCacheSpace();
    play(url("read-only.wav"), "wy_other_320k_a", false);
    play(url("no-key.wav"), null, true);
    check(requests.get() >= before + 2 && store.cache().getCacheSpace() == bytes, "uncached tracks added spans");
  }

  private void validateFailureDropsWrittenBytes() throws Exception {
    String key = "wy_bad_320k_a";
    byte[] html = "<html>not audio</html>".getBytes(StandardCharsets.US_ASCII);
    seed(key, html, 1);
    check(store.cache().getCacheSpace() > 0 && store.cache().getKeys().contains(key), "bad partial exists");
    body = html;
    MediaProbe probe = new MediaProbe(context);
    try {
      rejects(p -> probe.validate("invalid", url("bad"), new JavaOnlyMap(), key, true, p), "invalid media rejected");
      check(!store.cache().getKeys().contains(key), "validation retained bad spans");
      rejects(p -> probe.validate("timed-out", url("trickle"), new JavaOnlyMap(), key, true, p), "slow invalid media rejected");
      check(!store.cache().getKeys().contains(key), "loader committed bytes after timeout cleanup");
      body = wav;
      call(p -> probe.validate("retry", url("retry.wav"), new JavaOnlyMap(), key, true, p));
    } finally { probe.invalidate(); body = wav; }
  }

  private void clearKeepsExceptedKeys() throws Exception {
    clear();
    String playing = "wy_playing_320k_a";
    seed(playing, wav, wav.length);
    seed("wy_discard_320k_a", wav, 64);
    DataSource writer = store.wrap(new DefaultHttpDataSource.Factory(), true).createDataSource();
    try (DataInputStream in = new DataInputStream(new DataSourceInputStream(writer,
        new DataSpec.Builder().setUri(url("in-flight")).setKey("in_flight").build()))) {
      in.readFully(new byte[32]);
      configure(false, 0);
      in.readFully(new byte[32]);
    }
    check(!store.storage().getKeys().contains("in_flight"), "disabled cache retained a late write");
    check(store.cache() == null, "disabled playback bypass");
    clear(playing);
    ReadableMap stats = (ReadableMap) call(module::getStats);
    check(stats.getDouble("bytes") == wav.length, "disabled cache management retains playing bytes");
    configure(true, LIMIT);
    check(complete(playing) && store.cache().getKeys().size() == 1, "clear kept only playing key");
  }

  private void shrinkEvictsImmediately() throws Exception {
    clear();
    String first = "wy_lru_320k_a", second = "wy_lru_320k_b";
    seed(first, wav, wav.length);
    seed(second, wav, wav.length);
    SystemClock.sleep(10);
    play(url("touch.wav"), first, false);
    check(first.equals(call(p -> module.findComplete("wy_lru_320k_", p))), "find most recently read source");
    configure(true, wav.length);
    check(store.cache().getCacheSpace() == wav.length && complete(first) && !complete(second), "immediate LRU eviction");
    configure(true, LIMIT);
  }

  private void statsCountCompleteAndPartial() throws Exception {
    clear();
    seed("wy_stats_320k_a", wav, wav.length);
    seed("wy_stats_320k_b", wav, 31);
    ReadableMap stats = (ReadableMap) call(module::getStats);
    check(stats.getDouble("bytes") == wav.length + 31 && stats.getInt("complete") == 1 &&
      stats.getInt("partial") == 1, "complete and partial byte totals");
    ReadableArray keys = (ReadableArray) call(p -> module.listComplete("wy_stats_", p));
    check(keys.size() == 1 && "wy_stats_320k_a".equals(keys.getString(0)), "list complete excludes partial");
    call(p -> module.removeKey("wy_stats_320k_a", p));
    check(call(p -> module.findComplete("wy_stats_", p)) == null, "no complete entry after removal");
  }

  private void exportDetectsExtension() throws Exception {
    byte[][] headers = { {'f','L','a','C'}, {'I','D','3'}, {(byte) 0xff, (byte) 0xfb},
      {0,0,0,20,'f','t','y','p'}, {'O','g','g','S'}, Arrays.copyOf(wav, 44), {'R','I','F','F'} };
    String[] expected = {"flac", "mp3", "mp3", "m4a", "ogg", "wav", ""};
    File output = new File(context.getCacheDir(), "instrumentation-audio-export.tmp");
    try {
      for (int i = 0; i < headers.length; i++) {
        String key = "export_" + i;
        seed(key, headers[i], headers[i].length);
        int before = requests.get();
        ReadableMap result = (ReadableMap) call(p -> module.exportToFile(key, output.getPath(), p));
        check(expected[i].equals(result.getString("ext")) && result.getDouble("bytes") == headers[i].length,
          "export extension and size " + key);
        try (DataInputStream in = new DataInputStream(new FileInputStream(output))) {
          byte[] bytes = new byte[headers[i].length];
          in.readFully(bytes);
          check(in.read() == -1 && Arrays.equals(bytes, headers[i]) && before == requests.get(), "cache-only export " + key);
        }
        check(output.delete(), "clean exported fixture");
      }
      seed("export_partial", wav, 31);
      rejects(p -> module.exportToFile("export_partial", output.getPath(), p), "partial export rejected");
      check(!output.exists(), "partial export created a file");
    } finally { output.delete(); }
  }

  private void purgeLegacyRemovesUrlKeys() throws Exception {
    clear();
    seed("http://old/audio", wav, 16);
    seed("https://old/audio", wav, 16);
    seed("wy_stable_320k_a", wav, wav.length);
    check(((Number) call(module::purgeLegacyKeys)).intValue() == 2 && complete("wy_stable_320k_a"), "only URL keys purged");
    check(((Number) call(module::purgeLegacyKeys)).intValue() == 0, "purge is repeatable");
  }

  private void placeholderUrlPlaysFromCompleteCache() throws Exception {
    String key = "wy_warm_320k_a";
    MediaProbe probe = new MediaProbe(context);
    try {
      call(p -> probe.warm("warm-placeholder", url("preload.wav"), new JavaOnlyMap(), key, true, p));
      check(complete(key), "warm populated placeholder key");
    } finally { probe.invalidate(); }
    int before = requests.get();
    play("https://lx-audio-cache.invalid/" + Uri.encode(key), key, false);
    check(requests.get() == before, "placeholder used network");
  }
}
