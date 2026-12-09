import { useEffect, useReducer, useRef, useState } from 'react'
import { FlatList, Modal, RefreshControl, ScrollView, StyleSheet, TouchableOpacity, useWindowDimensions, View } from 'react-native'
import { IconButton, font, size, space } from '@/components/ui'
import { useVisibleRows } from '@/components/ui/useVisibleRows'
import Text from '@/components/ui/Text'
import { useI18n } from '@/lang'
import { useFontSize } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import { type Comment, getHotComment, getNewComment, initialComments, reduceComments } from '../utils'
import CommentFloor from './CommentFloor'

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
  const { fontScale } = useWindowDimensions()
  const appScale = useFontSize()
  // Reserve space for the name, timestamp and two preview lines at the active text scale.
  const rowHeight = space.gutter * 2 + Math.max(size.touch, Math.ceil((font.title * 3 + font.caption) * 1.5 * appScale * fontScale))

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

  const footer = status == 'error' ? <TouchableOpacity accessibilityRole="button" style={styles.footer} onPress={() => { dispatch({ type: 'retry' }) }}>
    <Text size={font.secondary} color={theme['c-accent']}>{t('list_error')}</Text>
  </TouchableOpacity> : (status == 'end' || status == 'loading') && <View style={styles.footer}>
    <Text size={font.secondary} color={theme['c-text-sub']}>{t(status == 'end' ? 'list_end' : 'list_loading')}</Text>
  </View>
  return <>
    <FlatList data={comments} onViewableItemsChanged={onViewableItemsChanged} viewabilityConfig={viewabilityConfig} keyExtractor={item => String(item.id)}
      getItemLayout={(_, index) => ({ index, length: rowHeight, offset: rowHeight * index })}
      renderItem={({ item }) => <View style={[styles.preview, { height: rowHeight, borderColor: theme['c-divider'] }]}>
        <CommentFloor comment={item} showAvatar={active && visibleKeys.has(String(item.id))} onOpen={() => { setThread(item) }} />
      </View>}
      initialNumToRender={8} windowSize={7} onEndReachedThreshold={0.5} onEndReached={() => { dispatch({ type: 'more' }) }}
      refreshControl={<RefreshControl refreshing={status == 'refreshing'} colors={[theme['c-accent']]} progressBackgroundColor={theme['c-surface-1']}
        onRefresh={() => { dispatch({ type: 'refresh' }) }} />}
      ListFooterComponent={footer || null}
    />
    {thread && <Modal visible animationType="slide" onRequestClose={() => { setThread(null) }}>
      <View style={[styles.thread, { backgroundColor: theme['c-bg'] }]}>
        <View style={styles.bar}>
          <IconButton icon="chevron-left" accessibilityLabel={t('phase1_back')} onPress={() => { setThread(null) }} />
          <Text size={font.pageTitle} style={styles.title}>{t('player_comments')}</Text>
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          <CommentFloor comment={thread} onClose={() => { setThread(null) }} />
        </ScrollView>
      </View>
    </Modal>}
  </>
}

const styles = StyleSheet.create({
  preview: { paddingHorizontal: space.gutter, justifyContent: 'center', borderBottomWidth: StyleSheet.hairlineWidth },
  footer: { minHeight: size.touch, alignItems: 'center', justifyContent: 'center' },
  thread: { flex: 1 },
  bar: { minHeight: size.header, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.small },
  title: { fontWeight: font.bold, marginLeft: space.small },
  content: { padding: space.gutter },
})
