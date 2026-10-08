export const createPreloadScheduler = (deps: {
  now: () => number
  enabled: () => boolean
  stopped: () => boolean
  online: () => Promise<boolean>
  select: () => Promise<LX.Player.PlayMusicInfo | null>
  prepare: (info: LX.Player.PlayMusicInfo) => Promise<void>
  cancel: () => void
  stable: () => void
  failure: (info: LX.Player.PlayMusicInfo) => boolean
}) => {
  let stableSince: number | null = null
  let generation = 0
  let pending = false
  let attempted = false
  let initialized = false
  let retryAfter = 0
  let disposed = false
  const changed = (cancel = true) => {
    generation++
    pending = false
    attempted = false
    retryAfter = 0
    if (cancel) deps.cancel()
  }
  // Every write after an await is guarded by the selection generation.
  /* eslint-disable require-atomic-updates */
  const tick = async() => {
    if (disposed || stableSince == null || deps.now() - stableSince < 5000) return
    if (!initialized) { initialized = true; deps.stable() }
    if (!deps.enabled() || deps.stopped() || pending || attempted || deps.now() < retryAfter) return
    const token = generation
    pending = true
    try {
      const available = await deps.online()
      if (disposed || token != generation) return
      if (!available) { retryAfter = deps.now() + 3000; return }
      const next = await deps.select()
      if (disposed || token != generation) return
      attempted = true
      if (!next) return
      try { await deps.prepare(next) } catch (error: any) {
        if (disposed || token != generation) return
        if (error?.scope == 'source' || error?.scope == 'session' || error?.kind == 'cancelled' || error?.message == 'cancel request' || error?.code == 'MEDIA_BUSY') return
        // Connectivity loss is not evidence that a song is unavailable.
        const online = await deps.online()
        if (disposed || token != generation) return
        if (!online) { attempted = false; retryAfter = deps.now() + 3000; return }
        if (deps.failure(next)) attempted = false
      }
    } catch {
      if (token == generation) retryAfter = deps.now() + 3000
    } finally {
      if (token == generation) pending = false
    }
  }
  /* eslint-enable require-atomic-updates */
  return {
    tick,
    playing() { if (!disposed) stableSince ??= deps.now() },
    unstable() { stableSince = null },
    changed,
    musicChanged() { changed(false); stableSince = null; initialized = false },
    stop() { changed(); stableSince = null },
    dispose() { disposed = true; changed(); stableSince = null },
  }
}
