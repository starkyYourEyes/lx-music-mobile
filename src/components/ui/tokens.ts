export const font = {
  largeTitle: 28,
  pageTitle: 22,
  sectionTitle: 19,
  title: 16,
  card: 14,
  secondary: 13,
  caption: 12,
  badge: 10,
  bold: '700',
  medium: '600',
} as const

export const space = { tiny: 4, small: 8, medium: 12, gutter: 16, panel: 20, large: 24 } as const
// Covers are record sleeves: nearly square corners. Panels are softer.
export const radius = { badge: 3, cover: 5, coverLarge: 8, card: 12, sheet: 20, pill: 999 } as const
export const size = {
  touch: 44,
  row: 64,
  setting: 56,
  cover: 48,
  play: 64,
  transport: 56,
  playSmall: 40,
  icon: 22,
  iconSmall: 16,
  iconLarge: 26,
  iconTransport: 32,
  header: 56,
  headerThreshold: 240,
  action: 52,
  quickCard: 56,
  chip: 34,
  tile: 84,
  tileCover: 72,
  shelfCard: 136,
} as const
/** The symbol on a tile that has no picture. */
export const symbolSize = (side: number) => Math.round(Math.min(side * 0.45, 56))
