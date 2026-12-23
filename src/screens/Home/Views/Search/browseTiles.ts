import type { BrowseParams } from '@/navigation/navigation'

// Dark enough for white text (4.5:1 and better).
export const BROWSE_TILE_COLORS = [
  '#8B4E61', '#915F3F', '#816C39', '#577144', '#437264', '#3E717C',
  '#466A8A', '#535D94', '#6C5C8B', '#835477', '#90564E', '#5C6C6D',
] as const

export interface BrowseTag {
  id: string
  name: string
  source: LX.OnlineSource
}

interface Tile {
  id: string
  title: string
  color: string
  params: BrowseParams
}

// Steps of five go through all colours, so no tile looks like one next to it.
export const tileColor = (index: number) => BROWSE_TILE_COLORS[(index * 5 + 5) % BROWSE_TILE_COLORS.length]

export function buildBrowseTiles({ leaderboardSources, songlistTags }: {
  leaderboardSources: LX.OnlineSource[]
  songlistTags: BrowseTag[]
}, leaderboardTitle: (source: LX.OnlineSource) => string = source => source.toUpperCase()): Tile[] {
  const tiles = new Map<string, Omit<Tile, 'color'>>()
  for (const source of leaderboardSources) {
    const id = 'leaderboard:' + source
    tiles.set(id, { id, title: leaderboardTitle(source), params: { kind: 'leaderboard', source } })
  }
  const limit = tiles.size + 24
  for (const { id, name, source } of songlistTags) {
    const key = `songlist:${source}:${id}`
    if (!tiles.has(key)) tiles.set(key, { id: key, title: name, params: { kind: 'songlist', source, tagId: id } })
    if (tiles.size == limit) break
  }
  return Array.from(tiles.values(), (tile, index) => ({ ...tile, color: tileColor(index) }))
}
