import { builtinSources } from '@/core/music/builtinSources'
import type { I18n } from '@/lang'

export function getPlaybackSourceName(
  info: LX.Player.MusicInfo,
  platform: LX.Source | undefined,
  scripts: ReadonlyArray<{ id: string, name: string }>,
  t: I18n['t'],
): string {
  const source = scripts.find(item => item.id == info.sourceId) ?? builtinSources.find(item => item.id == info.sourceId)
  if (info.fromCache) {
    const cache = t('player_source_cache')
    return source?.name ? `${cache} · ${source.name}` : cache
  }
  const sourceName = source?.name ?? info.sourceId
  if (sourceName) return sourceName
  if (platform == 'local') return t('player_local')
  if (platform == 'webdav') return 'WebDAV'
  return ''
}
