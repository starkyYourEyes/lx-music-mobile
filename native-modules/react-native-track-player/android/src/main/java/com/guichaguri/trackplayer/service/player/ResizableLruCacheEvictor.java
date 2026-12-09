package com.guichaguri.trackplayer.service.player;

import androidx.media3.common.C;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.cache.Cache;
import androidx.media3.datasource.cache.CacheEvictor;
import androidx.media3.datasource.cache.CacheSpan;
import java.util.TreeSet;

@UnstableApi
final class ResizableLruCacheEvictor implements CacheEvictor {
  private final TreeSet<CacheSpan> spans = new TreeSet<>((a, b) -> {
    int order = Long.compare(a.lastTouchTimestamp, b.lastTouchTimestamp);
    return order == 0 ? a.compareTo(b) : order;
  });
  private long maxBytes;
  private long bytes;
  private Cache owner;
  private boolean writesEnabled = true;

  ResizableLruCacheEvictor(long maxBytes) {
    this.maxBytes = maxBytes;
  }

  // Called under the same SimpleCache monitor that serializes all evictor callbacks.
  void setMaxBytes(long maxBytes) {
    this.maxBytes = maxBytes;
    if (owner != null) evict(owner, 0);
  }

  void setWritesEnabled(boolean enabled) { writesEnabled = enabled; }

  @Override public boolean requiresCacheSpanTouches() { return true; }
  @Override public void onCacheInitialized() { }

  @Override public void onStartFile(Cache cache, String key, long position, long length) {
    if (writesEnabled && length != C.LENGTH_UNSET) evict(cache, length);
  }

  @Override public void onSpanAdded(Cache cache, CacheSpan span) {
    owner = cache;
    spans.add(span);
    bytes += span.length;
    // A writer opened before disable may still commit as its stream closes.
    if (writesEnabled) evict(cache, 0);
    else cache.removeSpan(span);
  }

  @Override public void onSpanRemoved(Cache cache, CacheSpan span) {
    spans.remove(span);
    bytes -= span.length;
  }

  @Override public void onSpanTouched(Cache cache, CacheSpan oldSpan, CacheSpan newSpan) {
    spans.remove(oldSpan);
    spans.add(newSpan);
  }

  private void evict(Cache cache, long incomingBytes) {
    while (bytes > maxBytes - incomingBytes && !spans.isEmpty()) {
      cache.removeSpan(spans.first());
    }
  }
}
