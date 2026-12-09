import type { ListInfoItem } from '@/store/songlist/state'

export function chartPlaylists(charts: LX.Netease.HomeChart[]): ListInfoItem[] {
  return charts.map(chart => ({
    id: chart.id,
    source: 'wy',
    name: chart.name,
    img: chart.img,
    desc: chart.desc ?? undefined,
    play_count: chart.play_count,
    author: chart.songs.slice(0, 3).map(song => song.name).join(' · '),
  }))
}
