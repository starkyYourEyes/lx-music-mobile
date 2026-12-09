import { memo } from 'react'
import { useI18n } from '@/lang'
import { audioCache } from '@/plugins/player/audioCache'
import { clearAudioCache } from '@/plugins/player/playList'
import { sizeFormate } from '@/utils'
import { getAppCacheSize, clearAppCache } from '@/utils/nativeModules/cache'
import CacheItem, { useCacheStats } from './CacheItem'

export default memo(() => {
  const t = useI18n()
  const audio = useCacheStats(audioCache.getStats)
  const resources = useCacheStats(getAppCacheSize)
  const stats = audio.stats
  return (
    <>
      <CacheItem title={t('setting__other_audio_cache')}
        usage={stats && t('setting__other_audio_cache_size_label') + sizeFormate(stats.bytes) +
          '\n' + t('setting__other_audio_cache_count_label') + `${stats.complete} / ${stats.partial}`}
        button={t('setting__other_audio_cache_clear_btn')} confirmMessage={t('setting__other_audio_cache_clear_tip_confirm')}
        clear={clearAudioCache} refresh={audio.refresh} />
      <CacheItem title={t('setting__other_resource_cache')}
        usage={resources.stats == null ? resources.stats : t('setting_other_cache_size') + sizeFormate(resources.stats)}
        button={t('setting_other_cache_clear_btn')} clear={clearAppCache} refresh={resources.refresh} />
    </>
  )
})
