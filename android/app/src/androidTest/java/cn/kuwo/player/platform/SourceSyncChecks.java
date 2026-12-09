package cn.kuwo.player.platform;

import android.content.*;
import android.os.*;
import androidx.media3.common.*;
import androidx.media3.datasource.*;
import androidx.media3.datasource.cache.*;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import com.facebook.react.bridge.*;
import com.guichaguri.trackplayer.service.*;
import com.guichaguri.trackplayer.service.player.AudioCacheStore;
import java.lang.reflect.Proxy;
import java.net.*;
import java.io.*;
import java.nio.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;

/** Verifies that silent preparation and playback share the same cache. */
@androidx.media3.common.util.UnstableApi
public class SourceSyncChecks {
  static class Result {
    final CountDownLatch done = new CountDownLatch(1);
    boolean rejected; Object value;
    final Promise promise = (Promise) Proxy.newProxyInstance(Promise.class.getClassLoader(), new Class<?>[]{Promise.class}, (proxy, method, args) -> {
      if (method.getName().equals("resolve") || method.getName().equals("reject")) {
        rejected = method.getName().equals("reject"); value = args == null ? null : args[0]; done.countDown();
      }
      return null;
    });
    void await() throws Exception { check(done.await(15, TimeUnit.SECONDS) && !rejected, "native operation: " + value); }
  }
  static void check(boolean valid, String message) { if (!valid) throw new AssertionError(message); }
  static void main(Runnable run) throws Exception {
    CountDownLatch done = new CountDownLatch(1); AtomicReference<Throwable> failure = new AtomicReference<>();
    new Handler(Looper.getMainLooper()).post(() -> { try { run.run(); } catch (Throwable e) { failure.set(e); } finally { done.countDown(); } });
    check(done.await(10, TimeUnit.SECONDS), "main thread deadline");
    if (failure.get() != null) throw new AssertionError(failure.get());
  }
  public static String run(ReactApplicationContext context) throws Exception {
    AtomicReference<MusicBinder> binder = new AtomicReference<>(); CountDownLatch bound = new CountDownLatch(1);
    ServiceConnection connection = new ServiceConnection() {
      public void onServiceConnected(ComponentName name, IBinder service) { binder.set((MusicBinder) service); bound.countDown(); }
      public void onServiceDisconnected(ComponentName name) { }
    };
    Intent intent = new Intent(context, MusicService.class).setAction(Utils.CONNECT_INTENT);
    // TrackPlayer initializes its manager in onStartCommand, not onCreate.
    // This is test setup; MediaProbe itself must never start the service.
    context.startService(intent);
    check(context.bindService(intent, connection, Context.BIND_AUTO_CREATE), "bind TrackPlayer");
    check(bound.await(10, TimeUnit.SECONDS), "TrackPlayer connected");
    ServerSocket server = new ServerSocket(0); AtomicInteger requests = new AtomicInteger();
    byte[] audio = wave();
    Thread http = new Thread(() -> {
      while (!server.isClosed()) try {
        Socket socket = server.accept();
        try (Socket client = socket) {
          BufferedReader input = new BufferedReader(new InputStreamReader(client.getInputStream()));
          String line; while ((line = input.readLine()) != null && !line.isEmpty()) { }
          requests.incrementAndGet();
          client.getOutputStream().write(("HTTP/1.1 200 OK\r\nContent-Type: audio/wav\r\nContent-Length: " + audio.length + "\r\nConnection: close\r\n\r\n").getBytes("US-ASCII"));
          client.getOutputStream().write(audio); client.getOutputStream().flush();
        }
      } catch (IOException ignored) { }
    }); http.setDaemon(true); http.start();
    MediaProbe probe = new MediaProbe(context);
    try {
      Result setup = new Result(); Bundle options = new Bundle(); options.putDouble("maxCacheSize", 4096); options.putBoolean("autoUpdateMetadata", false);
      main(() -> binder.get().setupPlayer(options, setup.promise)); setup.await();
      String url = "http://127.0.0.1:" + server.getLocalPort() + "/warm.wav";
      AudioCacheStore store = AudioCacheStore.get(context);
      String cacheKey = "source_sync_warm";
      store.configure(true, 4L * 1024 * 1024);
      store.cache().removeResource(cacheKey);
      Result warm = new Result(); probe.warm("source-sync-warm", url, new JavaOnlyMap(), cacheKey, true, warm.promise); warm.await();
      int beforePlay = requests.get(); check(beforePlay > 0, "warm fetched actual audio bytes");
      AtomicLong cachedBytes = new AtomicLong(); AtomicReference<ExoPlayer> player = new AtomicReference<>();
      CountDownLatch ended = new CountDownLatch(1); AtomicReference<String> failure = new AtomicReference<>();
      main(() -> {
        DataSource.Factory source = store.wrap(new DefaultHttpDataSource.Factory(), false);
        check(source instanceof CacheDataSource.Factory, "TrackPlayer cache enabled");
        ((CacheDataSource.Factory) source).setEventListener(new CacheDataSource.EventListener() {
          public void onCachedBytesRead(long cacheSize, long bytes) { cachedBytes.addAndGet(bytes); }
          public void onCacheIgnored(int reason) { failure.set("cache ignored: " + reason); }
        });
        ExoPlayer p = new ExoPlayer.Builder(context).setMediaSourceFactory(new DefaultMediaSourceFactory(source)).build(); player.set(p);
        p.setAudioAttributes(AudioAttributes.DEFAULT, false); p.setVolume(0);
        p.addListener(new Player.Listener() {
          public void onPlaybackStateChanged(int state) { if (state == Player.STATE_ENDED) ended.countDown(); }
          public void onPlayerError(PlaybackException error) { failure.set(error.getErrorCodeName()); ended.countDown(); }
        });
        p.setMediaItem(new MediaItem.Builder().setUri(url).setCustomCacheKey(cacheKey).build()); p.prepare(); p.setPlayWhenReady(true);
      });
      try {
        check(ended.await(15, TimeUnit.SECONDS), "cached playback reaches end");
      } finally { main(() -> player.get().release()); }
      // CacheDataSource reports its byte total when the data source is closed.
      check(failure.get() == null && cachedBytes.get() > 0, "playback reads cached bytes: bytes=" + cachedBytes.get() + ", error=" + failure.get() + ", requests=" + beforePlay + "->" + requests.get());
      check(requests.get() == beforePlay, "cached playback adds no network request");
      store.configure(false, 0);
      int beforeDisabled = requests.get();
      Result disabled = new Result(); probe.warm("source-sync-disabled", url + "?disabled", new JavaOnlyMap(), cacheKey, true, disabled.promise); disabled.await();
      check(requests.get() == beforeDisabled, "disabled cache does not warm bytes");
      Result validation = new Result(); probe.validate("source-sync-uncached", url + "?uncached", new JavaOnlyMap(), cacheKey, true, validation.promise); validation.await();
      check(requests.get() > beforeDisabled, "cache disabled still loads valid media");
      return "TrackPlayer shared cache: " + cachedBytes.get() + " cached bytes read; " + beforePlay + " warm requests; 0 new playback requests; cache-disabled validation passed.\n";
    } finally {
      probe.invalidate(); server.close();
      main(() -> binder.get().destroy()); context.unbindService(connection); context.stopService(intent);
    }
  }
  static byte[] wave() {
    int samples = 44100 * 2, size = samples * 2;
    ByteBuffer b = ByteBuffer.allocate(44 + size).order(ByteOrder.LITTLE_ENDIAN);
    b.put(new byte[]{'R','I','F','F'}).putInt(36+size).put(new byte[]{'W','A','V','E','f','m','t',' '}).putInt(16).putShort((short)1).putShort((short)1).putInt(44100).putInt(88200).putShort((short)2).putShort((short)16).put(new byte[]{'d','a','t','a'}).putInt(size);
    for (int i=0;i<samples;i++) b.putShort((short)(Math.sin(i*2*Math.PI*440/44100)*500));
    return b.array();
  }
}
