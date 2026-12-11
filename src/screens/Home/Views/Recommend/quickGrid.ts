import type { Provider } from '@/core/platform'
import type { ListDetailParams } from '@/screens/ListDetail/model'

export type HomePlatform = 'wy' | 'tx' | 'kg'
type QuickKind = 'daily' | 'fm' | 'love' | 'recent'
export interface QuickItem { id: string, kind: QuickKind, title: string, cover?: string }

interface QuickGridInput {
  platform: HomePlatform
  loggedIn: boolean
  hasDaily: boolean
  hasFm: boolean
}

export function buildQuickGrid({ platform, loggedIn, hasDaily, hasFm }: QuickGridInput): QuickItem[] {
  const items: QuickItem[] = []
  const { i18n } = global
  if (loggedIn && hasDaily) items.push({ id: platform + '_daily', kind: 'daily', title: i18n.t('home_daily') })
  if (loggedIn && hasFm) items.push({ id: platform + '_fm', kind: 'fm', title: i18n.t('home_fm') })
  // 网易云和 QQ 的卡片打开平台"我喜欢"，没登录就不显示；酷狗这一轮仍打开本地"我喜欢"，始终显示
  if (loggedIn || platform == 'kg') items.push({ id: 'love', kind: 'love', title: i18n.t('home_liked') })
  items.push({ id: 'recent', kind: 'recent', title: i18n.t('recent_play') })
  return items
}

// love 卡片打开的页面；cover 是平台"我喜欢"歌单的封面，取不到就不传
export const likedTarget = (provider: Provider, cover?: string): ListDetailParams => {
  if (provider == 'kugou') return { kind: 'virtual', id: 'love' }
  return cover ? { kind: 'liked', provider, cover } : { kind: 'liked', provider }
}
