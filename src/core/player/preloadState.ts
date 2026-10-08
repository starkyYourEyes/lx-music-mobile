import { createPlayerMusicIdentity } from './helpers'

// Only the current listening run is affected; saved playlists are never edited.
export const createPreloadFailureState = () => {
  const failed = new Set<string>()
  return {
    failed,
    get stopped() { return failed.size >= 5 },
    add(info: LX.Player.PlayMusic) {
      const identity = createPlayerMusicIdentity(info)
      if (failed.has(identity)) return false
      failed.add(identity)
      return true
    },
    reset() { failed.clear() },
  }
}

export const preloadFailureState = createPreloadFailureState()
