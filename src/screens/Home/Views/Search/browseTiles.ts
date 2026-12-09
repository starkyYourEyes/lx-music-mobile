import type { BrowseParams } from '@/navigation/navigation'

export const BROWSE_TILE_COLORS = [
  '#A65D73', '#AD714B', '#998044', '#678651', '#508877', '#4A8694',
  '#537EA4', '#636FB0', '#816DA6', '#9C648E', '#AB665D', '#6D8182',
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

function tile(id: string, title: string, params: BrowseParams): Tile {
  let hash = 0
  for (let i = 0; i < id.length; i++) hash = (Math.imul(hash, 31) + id.charCodeAt(i)) >>> 0
  return { id, title, color: BROWSE_TILE_COLORS[hash % BROWSE_TILE_COLORS.length], params }
}

export function buildBrowseTiles({ leaderboardSources, songlistTags }: {
  leaderboardSources: LX.OnlineSource[]
  songlistTags: BrowseTag[]
}, leaderboardTitle: (source: LX.OnlineSource) => string = source => source.toUpperCase()): Tile[] {
  const boards = leaderboardSources.map(source => tile('leaderboard:' + source, leaderboardTitle(source), { kind: 'leaderboard', source }))
  const tags = new Map<string, Tile>()
  for (const { id, name, source } of songlistTags) {
    const key = `songlist:${source}:${id}`
    if (!tags.has(key)) tags.set(key, tile(key, name, { kind: 'songlist', source, tagId: id }))
    if (tags.size == 24) break
  }
  return [...boards, ...tags.values()]
}
