import { audioCache } from '@/plugins/player/audioCache'

export const AUDIO_CACHE_SIZE_TIERS_MB = [1024, 2048, 5120, 10240, 20480, 51200] as const

export const migrateAudioCacheSetting = (oldCacheSize: string | undefined) => {
  const size = Number(oldCacheSize)
  if (!Number.isFinite(size) || size == 0) return { enable: false, maxSizeMb: 2048 }
  const maxSizeMb = AUDIO_CACHE_SIZE_TIERS_MB.find(tier => tier >= size) ?? 51200
  return { enable: true, maxSizeMb }
}

export const applyAudioCacheSetting = async(setting: LX.AppSetting): Promise<void> =>
  audioCache.configure(setting['player.audioCache.enable'], setting['player.audioCache.maxSizeMb'] * 1024 * 1024)
