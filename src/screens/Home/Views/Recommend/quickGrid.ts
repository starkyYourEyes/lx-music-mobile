export type HomePlatform = 'wy' | 'tx' | 'kg'
type QuickKind = 'daily' | 'fm' | 'love' | 'recent' | 'list'
export interface QuickItem { id: string, kind: QuickKind, title: string, cover?: string }

interface QuickGridInput {
  platform: HomePlatform
  loggedIn: boolean
  hasDaily: boolean
  hasFm: boolean
  loveCount: number
  recentLists: Array<{ id: string, name: string, cover?: string }>
}

export function buildQuickGrid({ platform, loggedIn, hasDaily, hasFm, recentLists }: QuickGridInput): QuickItem[] {
  const items: QuickItem[] = []
  const { i18n } = global
  if (loggedIn && hasDaily) items.push({ id: platform + '_daily', kind: 'daily', title: i18n.t('home_daily') })
  if (loggedIn && hasFm) items.push({ id: platform + '_fm', kind: 'fm', title: i18n.t('home_fm') })
  items.push({ id: 'love', kind: 'love', title: i18n.t('home_liked') }, { id: 'recent', kind: 'recent', title: i18n.t('recent_play') })
  for (const { id, name, cover } of recentLists.slice(0, 8 - items.length)) {
    items.push({ id, kind: 'list', title: name, cover })
  }
  return items
}
