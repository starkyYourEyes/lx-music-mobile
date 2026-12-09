export type LibraryFilter = 'playlist' | 'platform' | 'local' | 'cloud' | null
export interface LibraryItem {
  id: string
  name: string
  kind: 'playlist' | 'platform' | 'cloud'
}

export function filterLibraryLists<T extends LibraryItem>(lists: readonly T[], filter: LibraryFilter, ctx: { hasLocalSongs: (id: string) => boolean }): T[] {
  if (!filter) return [...lists]
  if (filter == 'local') return lists.filter(item => item.kind == 'playlist' && (item.id == 'archive' || ctx.hasLocalSongs(item.id)))
  return lists.filter(item => item.kind == filter)
}

export function sortLibraryLists<T extends Pick<LibraryItem, 'id' | 'name'>>(items: readonly T[], mode: LX.AppSetting['list.librarySort'], profiles: Record<string, { createdAt?: number }>): T[] {
  const sorted = [...items]
  if (mode == 'name') sorted.sort((a, b) => a.name.localeCompare(b.name, 'zh'))
  if (mode == 'created') sorted.sort((a, b) => (profiles[b.id]?.createdAt ?? -1) - (profiles[a.id]?.createdAt ?? -1))
  return sorted
}

export function librarySidebarWidth(width: number, scale: number) {
  const percent = Number.isFinite(scale) ? Math.min(140, Math.max(80, scale)) : 100
  return Math.round(Math.min(width / 2, 224 * percent / 100))
}
