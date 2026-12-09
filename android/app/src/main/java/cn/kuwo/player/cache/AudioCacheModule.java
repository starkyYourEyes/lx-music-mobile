package cn.kuwo.player.cache;

import android.net.Uri;
import androidx.media3.common.C;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.DataSourceInputStream;
import androidx.media3.datasource.DataSpec;
import androidx.media3.datasource.PlaceholderDataSource;
import androidx.media3.datasource.cache.CacheDataSource;
import androidx.media3.datasource.cache.CacheSpan;
import androidx.media3.datasource.cache.ContentMetadata;
import androidx.media3.datasource.cache.SimpleCache;
import com.facebook.react.bridge.*;
import com.guichaguri.trackplayer.service.player.AudioCacheStore;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@UnstableApi
public final class AudioCacheModule extends ReactContextBaseJavaModule {
  private final AudioCacheStore store;
  private final ExecutorService executor = Executors.newSingleThreadExecutor();

  public AudioCacheModule(ReactApplicationContext context) {
    super(context);
    store = AudioCacheStore.get(context);
  }

  @Override public String getName() { return "AudioCache"; }

  private void run(Promise promise, Callable<Object> operation) {
    executor.execute(() -> {
      try { promise.resolve(operation.call()); }
      catch (Exception error) { promise.reject("AUDIO_CACHE", error); }
    });
  }

  @Override public void invalidate() {
    executor.shutdown();
    super.invalidate();
  }

  @ReactMethod public void configure(boolean enabled, double maxBytes, Promise promise) {
    run(promise, () -> {
      if (!(maxBytes >= 0 && maxBytes <= Long.MAX_VALUE && maxBytes == Math.floor(maxBytes))) {
        throw new IllegalArgumentException("Invalid audio cache capacity");
      }
      store.configure(enabled, (long) maxBytes);
      return null;
    });
  }

  private long completeLength(SimpleCache cache, String key) {
    synchronized (cache) {
      long length = ContentMetadata.getContentLength(cache.getContentMetadata(key));
      if (length < 0 || cache.getCachedBytes(key, 0, C.LENGTH_UNSET) != length) return C.LENGTH_UNSET;
      return length == 0 || cache.isCached(key, 0, length) ? length : C.LENGTH_UNSET;
    }
  }

  @ReactMethod public void findComplete(String prefix, Promise promise) {
    run(promise, () -> {
      SimpleCache cache = store.cache();
      if (cache == null) return null;
      String best = null;
      long latest = Long.MIN_VALUE;
      synchronized (cache) {
        for (String key : cache.getKeys()) {
          if (!key.startsWith(prefix) || completeLength(cache, key) < 0) continue;
          long touched = Long.MIN_VALUE;
          for (CacheSpan span : cache.getCachedSpans(key)) touched = Math.max(touched, span.lastTouchTimestamp);
          if (best == null || touched > latest) {
            best = key;
            latest = touched;
          }
        }
      }
      return best;
    });
  }

  @ReactMethod public void listComplete(String prefix, Promise promise) {
    run(promise, () -> {
      WritableArray result = Arguments.createArray();
      SimpleCache cache = store.cache();
      if (cache != null) synchronized (cache) {
        for (String key : cache.getKeys()) {
          if (key.startsWith(prefix) && completeLength(cache, key) >= 0) result.pushString(key);
        }
      }
      return result;
    });
  }

  @ReactMethod public void isComplete(String key, Promise promise) {
    run(promise, () -> {
      SimpleCache cache = store.cache();
      return cache != null && completeLength(cache, key) >= 0;
    });
  }

  @ReactMethod public void getStats(Promise promise) {
    run(promise, () -> {
      SimpleCache cache = store.storage();
      WritableMap result = Arguments.createMap();
      synchronized (cache) {
        int complete = 0, partial = 0;
        for (String key : cache.getKeys()) {
          if (completeLength(cache, key) >= 0) complete++;
          else if (!cache.getCachedSpans(key).isEmpty()) partial++;
        }
        result.putDouble("bytes", cache.getCacheSpace());
        result.putInt("complete", complete);
        result.putInt("partial", partial);
      }
      return result;
    });
  }

  @ReactMethod public void clear(ReadableArray exceptKeys, Promise promise) {
    run(promise, () -> {
      Set<String> keep = new HashSet<>();
      for (int i = 0; i < exceptKeys.size(); i++) keep.add(exceptKeys.getString(i));
      store.clear(keep);
      return null;
    });
  }

  @ReactMethod public void removeKey(String key, Promise promise) {
    run(promise, () -> { store.storage().removeResource(key); return null; });
  }

  @ReactMethod public void purgeLegacyKeys(Promise promise) {
    run(promise, () -> {
      SimpleCache cache = store.storage();
      int removed = 0;
      synchronized (cache) {
        for (String key : cache.getKeys()) {
          if (key.startsWith("http")) {
            cache.removeResource(key);
            removed++;
          }
        }
      }
      return removed;
    });
  }

  @ReactMethod public void exportToFile(String key, String path, Promise promise) {
    run(promise, () -> {
      SimpleCache cache = store.cache();
      long length = cache == null ? C.LENGTH_UNSET : completeLength(cache, key);
      if (length < 0) throw new IOException("Audio cache entry is incomplete");
      CacheDataSource source = new CacheDataSource.Factory().setCache(cache)
        .setUpstreamDataSourceFactory(PlaceholderDataSource.FACTORY).setCacheWriteDataSinkFactory(null)
        .createDataSource();
      DataSpec spec = new DataSpec.Builder().setUri(Uri.EMPTY).setKey(key).build();
      File target = new File(path).getAbsoluteFile();
      File staging = File.createTempFile("audio-export-", ".tmp", target.getParentFile());
      byte[] header = new byte[12];
      long copied = 0;
      try {
        try (DataSourceInputStream in = new DataSourceInputStream(source, spec);
             FileOutputStream out = new FileOutputStream(staging)) {
          byte[] buffer = new byte[64 * 1024];
          int count;
          while ((count = in.read(buffer)) != -1) {
            if (copied < header.length) {
              System.arraycopy(buffer, 0, header, (int) copied, Math.min(count, header.length - (int) copied));
            }
            out.write(buffer, 0, count);
            copied += count;
          }
        }
        if (copied != length) throw new IOException("Incomplete audio cache export");
        if (!staging.renameTo(target)) throw new IOException("Could not publish audio cache export");
      } finally {
        staging.delete();
      }
      WritableMap result = Arguments.createMap();
      result.putString("ext", extension(header, copied));
      result.putDouble("bytes", copied);
      return result;
    });
  }

  private static String extension(byte[] header, long count) {
    String signature = new String(header, 0, (int) Math.min(count, header.length), java.nio.charset.StandardCharsets.ISO_8859_1);
    if (signature.startsWith("fLaC")) return "flac";
    if (signature.startsWith("ID3") || (count >= 2 && (header[0] & 0xff) == 0xff && (header[1] & 0xe0) == 0xe0)) return "mp3";
    if (signature.startsWith("ftyp", 4)) return "m4a";
    if (signature.startsWith("OggS")) return "ogg";
    if (signature.startsWith("RIFF") && signature.startsWith("WAVE", 8)) return "wav";
    return "";
  }
}
