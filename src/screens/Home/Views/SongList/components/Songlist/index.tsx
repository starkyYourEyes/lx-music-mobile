import { forwardRef } from 'react'
import { navigations } from '@/navigation'
import List, { type ListProps, type ListType } from './List'

export type SonglistProps = Omit<ListProps, 'onOpenDetail'> & { componentId: string }
export type SonglistType = ListType

export default forwardRef<SonglistType, SonglistProps>(({ componentId, ...props }, ref) =>
  <List ref={ref} {...props} onOpenDetail={item => { navigations.pushSonglistDetailScreen(componentId, item) }} />)
