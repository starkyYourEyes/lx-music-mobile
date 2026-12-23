import { useEffect, useReducer, useRef, useState } from 'react'
import { FlatList, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { EmptyState, Sheet, Skeleton, font, size, space } from '@/components/ui'
import { useVisibleRows } from '@/components/ui/useVisibleRows'
import Text from '@/components/ui/Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { type Comment, getHotComment, getNewComment, initialComments, reduceComments } from '../utils'
import CommentFloor, { CommentRow } from './CommentFloor'

type Tab = 'hot' | 'new'
export default function List({ active, tab, musicInfo, onUpdateTotal }: {
  active: boolean
  tab: Tab
  musicInfo: LX.Music.MusicInfoOnline
  onUpdateTotal: (tab: Tab, total: number) => void
}) {
  const theme = useTheme()
  const t = useI18n()
  const [{ comments, page, status }, dispatch] = useReducer(reduceComments, initialComments)
  const cursors = useRef(new Map<string, unknown>())
  const [thread, setThread] = useState<Comment | null>(null)
  const { visibleKeys, viewabilityConfig, onViewableItemsChanged } = useVisibleRows()

  useEffect(() => {
    if (status != 'loading' && status != 'refreshing') return
    let subscribed = true
    if (page == 1) cursors.current = new Map()
    const request = tab == 'hot' ? getHotComment(musicInfo, page, 15) : getNewComment(musicInfo, page, 15, cursors.current)
    void request.then(result => {
      if (!subscribed) return
      dispatch({ type: 'received', comments: result.comments, maxPage: result.maxPage })
      onUpdateTotal(tab, result.total)
    }, () => { if (subscribed) dispatch({ type: 'failed' }) })
    return () => { subscribed = false }
  }, [musicInfo, tab, page, status, onUpdateTotal])

  const footer = status == 'error'
    ? <EmptyState icon="warning" title={t('ui_load_failed')} action={{ label: t('ui_retry'), onPress: () => { dispatch({ type: 'retry' }) } }} />
    : !comments.length
        ? status == 'end' ? <EmptyState icon="comment" title={t('comment_empty')} /> : <>{Array.from({ length: 6 }, (_, index) => <Skeleton key={index} variant="row" />)}</>
        : (status == 'end' || status == 'loading') && <View style={styles.footer}>
            <Text size={font.secondary} color={theme['c-text-sub']}>{t(status == 'end' ? 'list_end' : 'list_loading')}</Text>
          </View>
  return <>
    <FlatList data={comments} onViewableItemsChanged={onViewableItemsChanged} viewabilityConfig={viewabilityConfig} keyExtractor={item => String(item.id)}
      renderItem={({ item }) => <CommentRow comment={item} showAvatar={active && visibleKeys.has(String(item.id))} onOpen={setThread} />}
      initialNumToRender={8} windowSize={7} onEndReachedThreshold={0.5} onEndReached={() => { dispatch({ type: 'more' }) }}
      refreshControl={<RefreshControl refreshing={status == 'refreshing'} colors={[theme['c-accent']]} progressBackgroundColor={theme['c-surface-1']}
        onRefresh={() => { dispatch({ type: 'refresh' }) }} />}
      ListFooterComponent={footer || null}
    />
    {thread && <Sheet title={t('player_comments')} onClose={() => { setThread(null) }}>
      <ScrollView contentContainerStyle={styles.thread}>
        <CommentFloor comment={thread} />
      </ScrollView>
    </Sheet>}
  </>
}

const styles = StyleSheet.create({
  footer: { minHeight: size.touch, alignItems: 'center', justifyContent: 'center' },
  thread: { paddingHorizontal: space.gutter, paddingTop: space.small, paddingBottom: space.large },
})
