import { useSyncExternalStore } from 'react'
import type { ListInfoItem } from '@/store/songlist/state'
import { DAILY_RECOMMEND_CARD_ID } from '@/core/netease/helpers'

export interface RecentList extends ListInfoItem { platformDetail?: boolean, kind?: 'leaderboard' }
interface Visit { list: RecentList, scope: string }
let visits: Visit[] = []
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }
const snapshot = () => visits

export function rememberList(list: RecentList, scope: string = list.source) {
  if (!list.name || list.id == DAILY_RECOMMEND_CARD_ID) return
  visits = [{ scope, list }, ...visits.filter(visit => visit.scope != scope || visit.list.id != list.id)].slice(0, 64)
  for (const listener of listeners) listener()
}

export function useRecentLists(source: string, account: string) {
  const visits = useSyncExternalStore(subscribe, snapshot)
  const lists = new Map<string, RecentList>()
  for (const { scope, list } of visits) {
    if ((scope == source || scope == source + ':' + account) && !lists.has(list.id)) lists.set(list.id, list)
  }
  return [...lists.values()]
}
