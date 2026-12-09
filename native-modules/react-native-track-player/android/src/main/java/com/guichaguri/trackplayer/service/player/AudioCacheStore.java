package com.guichaguri.trackplayer.service.player;

import android.content.Context;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.database.StandaloneDatabaseProvider;
import androidx.media3.datasource.DataSource;
import androidx.media3.datasource.cache.CacheDataSource;
import androidx.media3.datasource.cache.SimpleCache;
import java.io.File;
import java.util.Set;

@UnstableApi
public final class AudioCacheStore {
  private static AudioCacheStore instance;
  private final Context context;
  private boolean enabled = true;
  private boolean configured;
  private long maxBytes = 2048L * 1024 * 1024;
  private SimpleCache storage;
  private ResizableLruCacheEvictor evictor;

  public static synchronized AudioCacheStore get(Context context) {
    if (instance == null) instance = new AudioCacheStore(context.getApplicationContext());
    return instance;
  }

  private AudioCacheStore(Context context) { this.context = context; }

  synchronized void configureInitial(long bytes) {
    if (!configured) configure(bytes > 0, Math.max(0, bytes));
  }

  public synchronized void configure(boolean enabled, long maxBytes) {
    if (maxBytes < 0) throw new IllegalArgumentException("Negative audio cache capacity");
    this.enabled = enabled;
    this.maxBytes = maxBytes;
    configured = true;
    if (!enabled && storage == null) return;
    SimpleCache cache = storage();
    synchronized (cache) {
      evictor.setWritesEnabled(enabled);
      if (enabled) evictor.setMaxBytes(maxBytes);
    }
  }

  // Management can inspect and clear retained spans even while playback caching is disabled.
  public synchronized SimpleCache storage() {
    if (storage == null) {
      evictor = new ResizableLruCacheEvictor(enabled ? maxBytes : Long.MAX_VALUE);
      storage = new SimpleCache(new File(context.getFilesDir(), "TrackPlayer"), evictor,
        new StandaloneDatabaseProvider(context));
    }
    return storage;
  }

  public synchronized SimpleCache cache() { return enabled ? storage() : null; }

  public DataSource.Factory wrap(DataSource.Factory upstream, boolean write) {
    SimpleCache cache = cache();
    if (cache == null) return upstream;
    CacheDataSource.Factory factory = new CacheDataSource.Factory()
      .setCache(cache).setUpstreamDataSourceFactory(upstream).setFlags(CacheDataSource.FLAG_IGNORE_CACHE_ON_ERROR);
    if (!write) factory.setCacheWriteDataSinkFactory(null);
    return factory;
  }

  public void clear(Set<String> exceptKeys) {
    SimpleCache cache = storage();
    synchronized (cache) {
      for (String key : cache.getKeys()) {
        if (!exceptKeys.contains(key)) cache.removeResource(key);
      }
    }
  }
}
