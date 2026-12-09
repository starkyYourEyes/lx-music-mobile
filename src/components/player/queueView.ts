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
  return (['current', 'later', 'pending'] as const).flatMap<QueueViewItem>(kind => {
    const rows = sections.find(section => section.kind == kind)?.data ?? []
    if (kind != 'current' && !rows.length) return []
    return [{ kind: 'header', section: kind, count: rows.length, key: 'section:' + kind }, ...rows]
  })
}
