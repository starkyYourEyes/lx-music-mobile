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
  items.push({ id: 'love', kind: 'love', title: i18n.t('home_liked') }, { id: 'recent', kind: 'recent', title: i18n.t('recent_play') })
  return items
}
