export type GdErrorKind = 'unsupported' | 'rateLimit' | 'http' | 'network' | 'timeout' | 'invalidResponse' | 'emptyUrl' | 'cancelled'
export interface GdResult {
  url: string
  quality: LX.Quality | null
  requestedQuality: LX.Quality
  persistentCache: false
}
export const qualityOrder: LX.Quality[] = ['flac24bit', 'flac', '320k', '192k', '128k']
const bitrates: Partial<Record<LX.Quality, number>> = { flac24bit: 999, flac: 740, '320k': 320, '192k': 192, '128k': 128 }
const windowMs = 300000
const maxBytes = 1024 * 1024
const failure = (kind: GdErrorKind, message: string) => Object.assign(new Error(message), {
  kind, scope: kind == 'cancelled' ? 'session' : ['unsupported', 'emptyUrl'].includes(kind) ? 'candidate' : 'source',
})
const readBody = async(response: Response): Promise<string> => {
  if (Number(response.headers.get('content-length')) > maxBytes) throw failure('invalidResponse', 'GD response exceeds 1 MiB')
  // React Native fetch currently buffers text; streaming transports can stop at the bound.
  if (!response.body?.getReader) {
    const text = await response.text()
    if (Buffer.byteLength(text, 'utf8') > maxBytes) throw failure('invalidResponse', 'GD response exceeds 1 MiB')
    return text
  }
  const reader = response.body.getReader() as ReadableStreamDefaultReader<Uint8Array>
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > maxBytes) throw failure('invalidResponse', 'GD response exceeds 1 MiB')
      chunks.push(value)
    }
    return Buffer.concat(chunks).toString('utf8')
  } finally { void reader.cancel().catch(() => {}) }
}
export const createGdStudioClient = ({ fetchImpl, now }: { fetchImpl: typeof fetch, now: () => number }) => {
  const requests: number[] = []
  const quota = { pausedUntil: 0 }
  return {
    async resolve(songId: string, quality: LX.Quality, options: { purpose: 'play' | 'preload' | 'download', signal?: AbortSignal }): Promise<GdResult> {
      if (!/^\d+$/.test(songId) || !qualityOrder.includes(quality)) throw failure('unsupported', 'GD requires a numeric NetEase song ID and supported quality')
      for (const requestedQuality of qualityOrder.slice(qualityOrder.indexOf(quality))) {
        if (options.signal?.aborted) throw failure('cancelled', 'cancel request')
        const time = now()
        while (requests.length && requests[0] <= time - windowMs) requests.shift()
        if (time < quota.pausedUntil || requests.length >= (options.purpose == 'play' ? 50 : 45)) throw failure('rateLimit', 'GD: 50 requests per 5 minutes; last 5 reserved for playback')
        requests.push(time)
        const controller = new AbortController()
        let timer: ReturnType<typeof setTimeout> | undefined
        let abort = () => {}
        let data: Record<string, unknown>
        try {
          const cancelled = new Promise<never>((resolve, reject) => {
            abort = () => { reject(failure('cancelled', 'cancel request')); controller.abort() }
            options.signal?.addEventListener('abort', abort, { once: true })
            timer = setTimeout(() => { reject(failure('timeout', 'GD request timed out')); controller.abort() }, 8000)
          })
          const request = async() => {
            const params = `types=url&source=netease&id=${songId}&br=${bitrates[requestedQuality]}`
            const response = await fetchImpl(`https://music-api.gdstudio.xyz/api.php?${params}`, { method: 'GET', credentials: 'omit', signal: controller.signal })
            if (controller.signal.aborted) throw failure('cancelled', 'cancel request')
            if (response.status == 429) throw failure('rateLimit', 'GD rate limited; try again in 5 minutes')
            if (!response.ok) throw failure('http', `GD HTTP ${response.status}`)
            const body = await readBody(response)
            if (controller.signal.aborted) throw failure('cancelled', 'cancel request')
            let parsed: unknown
            try { parsed = JSON.parse(body) } catch { throw failure('invalidResponse', 'GD returned invalid JSON') }
            if (!parsed || typeof parsed != 'object' || Array.isArray(parsed)) throw failure('invalidResponse', 'GD returned invalid JSON object')
            const record = parsed as Record<string, unknown>
            const detail = [record.error, record.message, record.detail].find(value => typeof value == 'string' && value)
            if (detail) throw failure(/429|too many|rate.?limit|频繁|限流/i.test(String(detail)) ? 'rateLimit' : 'invalidResponse', 'GD service returned an error')
            if (!Object.prototype.hasOwnProperty.call(record, 'url')) throw failure('invalidResponse', 'GD response has no URL field')
            return record
          }
          data = await Promise.race([request(), cancelled])
        } catch (error: any) {
          if (error.kind == 'rateLimit') quota.pausedUntil = Math.max(quota.pausedUntil, now() + windowMs)
          if (error.kind) throw error
          throw failure('network', 'GD network request failed')
        } finally {
          clearTimeout(timer)
          options.signal?.removeEventListener('abort', abort)
        }
        if (options.signal?.aborted) throw failure('cancelled', 'cancel request')
        if (data.url === '' || data.url === null) continue
        let url: URL
        try {
          if (typeof data.url != 'string') throw new Error('invalid')
          url = new URL(data.url)
          if (!['https:', 'http:'].includes(url.protocol) || !url.hostname || url.username || url.password) throw new Error('invalid')
        } catch { throw failure('invalidResponse', 'GD returned an invalid audio URL') }
        const br = typeof data.br == 'number' || typeof data.br == 'string' ? Number(data.br) : NaN
        return { url: url.href, quality: Number.isFinite(br) && br >= 128 ? qualityOrder.find(item => br >= bitrates[item]!) ?? null : null, requestedQuality, persistentCache: false }
      }
      throw failure('emptyUrl', 'GD found no playable URL for this song')
    },
  }
}
// One application-wide quota, including legacy SDK calls and background work.
export default createGdStudioClient({ fetchImpl: async(...args) => fetch(...args), now: Date.now })
