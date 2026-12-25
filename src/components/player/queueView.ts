import type { QueueRow, QueueSection } from '@/core/player/queue'

type MainSection = Exclude<QueueSection['kind'], 'history'>
interface Header {
  kind: 'header'
  section: MainSection
  count: number
  key: string
}
export type QueueViewItem = Header | QueueRow

export function buildQueueView(sections: QueueSection[], played: boolean): QueueViewItem[] {
  if (played) return sections.find(section => section.kind == 'history')?.data ?? []
  if (!sections.some(section => section.kind != 'history' && section.data.length)) return []
  // The room goes on with the list of another member. The own songs that wait are not part of that.
  const isRoomNext = sections.some(({ kind, data }) => kind == 'pending' && data[0]?.kind == 'party')
  const order = isRoomNext ? ['current', 'party', 'pending', 'later'] as const : ['current', 'party', 'later', 'pending'] as const
  return order.flatMap<QueueViewItem>(kind => {
    const rows = sections.find(section => section.kind == kind)?.data ?? []
    if (kind != 'current' && !rows.length) return []
    return [{ kind: 'header', section: kind, count: rows.length, key: 'section:' + kind }, ...rows]
  })
}

export const queueRowHeight = { header: 40, song: 56 } as const

/** Position of a row for the list: the few headings are lower than the songs. */
export function queueItemLayout(headers: readonly number[], index: number) {
  const before = headers.filter(header => header < index).length
  return {
    index,
    length: headers.includes(index) ? queueRowHeight.header : queueRowHeight.song,
    offset: before * queueRowHeight.header + (index - before) * queueRowHeight.song,
  }
}
