// 播放器实际打开的音频格式（来自原生 playback-audio-format 事件），未知的数值为 -1 或 0
export interface AudioFormat {
  mimeType?: string | null
  sampleRate?: number
  bitsPerSample?: number
  bitrate?: number
}

const lossless = ['audio/flac', 'audio/x-flac', 'audio/alac']

// 按实际播放的流判断音质：无损看采样率和位深（超过 48 kHz 或 16 bit 算 24bit），有损按码率归到 320k / 192k / 128k。
// 判断不了就返回 null，交给音源报告的音质
export const qualityFromFormat = ({ mimeType, sampleRate = -1, bitsPerSample = 0, bitrate = -1 }: AudioFormat): LX.Quality | null => {
  const mime = mimeType?.toLowerCase() ?? ''
  if (!mime) return null
  if (lossless.includes(mime)) return sampleRate > 48000 || bitsPerSample > 16 ? 'flac24bit' : 'flac'
  if (mime == 'audio/raw' || mime == 'audio/wav') return 'wav'
  if (!(bitrate > 0)) return null
  const kbps = bitrate / 1000
  if (kbps >= 280) return '320k'
  if (kbps >= 170) return '192k'
  return '128k'
}
