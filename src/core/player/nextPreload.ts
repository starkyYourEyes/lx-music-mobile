import type { PlayerResourceInput } from '@/plugins/player/utils'
import { createPlayerMusicIdentity } from './helpers'

interface Entry {
  identity: string
  revision: number
  created: number
  controller: AbortController
  resource: Promise<PlayerResourceInput>
  promoted: boolean
  detach: () => void
}

// One reserved track. Foreground playback can adopt the very same URL request.
export const createNextPreload = (deps: {
  revision: () => number
  now?: () => number
  warm: (resource: PlayerResourceInput, signal: AbortSignal) => Promise<void>
}) => {
  let entry: Entry | null = null
  const now = deps.now ?? Date.now
  const cancel = () => { entry?.detach(); entry?.controller.abort(); entry = null }
  return {
    cancel,
    cancelPending() { if (!entry?.promoted) cancel() },
    retain(info: LX.Player.PlayMusic | null) {
      if (!info || entry?.identity != createPlayerMusicIdentity(info)) cancel()
      else if (entry) { entry.promoted = true; entry.detach() }
    },
    async start(info: LX.Player.PlayMusic, resolve: (signal: AbortSignal) => Promise<PlayerResourceInput>, signal: AbortSignal) {
      cancel()
      const controller = new AbortController()
      const abort = () => { controller.abort() }
      signal.addEventListener('abort', abort, { once: true })
      if (signal.aborted) abort()
      const current: Entry = {
        identity: createPlayerMusicIdentity(info),
        revision: deps.revision(),
        created: now(),
        controller,
        promoted: false,
        detach: () => { signal.removeEventListener('abort', abort) },
        resource: Promise.resolve().then(async() => {
          if (controller.signal.aborted) throw new Error('cancel request')
          const result = await resolve(controller.signal)
          if (controller.signal.aborted || current.revision != deps.revision()) throw new Error('cancel request')
          return result
        }),
      }
      entry = current
      try {
        const resource = await current.resource
        await deps.warm(resource, controller.signal)
      } catch (error) {
        if (entry == current) cancel()
        throw error
      } finally { signal.removeEventListener('abort', abort) }
    },
    take(info: LX.Player.PlayMusic, signal: AbortSignal): Promise<PlayerResourceInput> | null {
      const current = entry
      if (!current || current.identity != createPlayerMusicIdentity(info) || current.controller.signal.aborted ||
          current.revision != deps.revision() || now() - current.created >= 10 * 60 * 1000) {
        cancel()
        return null
      }
      entry = null
      current.detach()
      const abort = () => { current.controller.abort() }
      signal.addEventListener('abort', abort, { once: true })
      if (signal.aborted) abort()
      return current.resource.finally(() => {
        // Once the URL is ready the foreground player owns loading the audio.
        current.controller.abort()
        signal.removeEventListener('abort', abort)
      })
    },
  }
}
