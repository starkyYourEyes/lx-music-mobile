import { memo } from 'react'
import { useI18n } from '@/lang'
import { clearLyric, clearMusicUrl, clearOtherSource, getMetaCache } from '@/utils/data'
import CacheItem, { useCacheStats } from './CacheItem'

export default memo(() => {
  const t = useI18n()
  const { stats, refresh } = useCacheStats(getMetaCache)
  return (
    <>
      <CacheItem title={t('setting__other_other_source_cache')}
        usage={stats && t('setting__other_other_source_label') + stats.otherSourceKeys.length}
        button={t('setting__other_other_source_clear_btn')} clear={clearOtherSource} refresh={refresh} />
      <CacheItem title={t('setting__other_music_url_cache')}
        usage={stats && t('setting__other_music_url_label') + stats.musicUrlKeys.length}
        button={t('setting__other_music_url_clear_btn')} clear={clearMusicUrl} refresh={refresh} />
      <CacheItem title={t('setting__other_lyric_raw_cache')}
        usage={stats && t('setting__other_lyric_raw_label') + stats.lyricKeys.length}
        button={t('setting__other_lyric_raw_clear_btn')} clear={clearLyric} refresh={refresh} />
    </>
  )
})
