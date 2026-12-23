import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FlatList, StyleSheet, TouchableOpacity, useWindowDimensions, View, type ViewToken } from 'react-native'
import { useNavigationComponentDidAppear, useNavigationComponentDidDisappear } from '@/navigation'
import PageContent from '@/components/PageContent'
import TrackArtwork from '@/components/TrackArtwork'
import { useCoverColor } from '@/utils/useCoverColor'
import StatusBar from '@/components/common/StatusBar'
import MiniPlayer from '@/components/player/PlayerBar'
import { ActionSheet, CoverVisible, EmptyState, IconButton, PageHeader, PlayButton, Refresh, SelectionBar, Skeleton, TrackRow, font, radius, size, space } from '@/components/ui'
import { qualityBadge } from '@/components/ui/quality'
import Text from '@/components/ui/Text'
import { COMPONENT_IDS } from '@/config/constant'
import { setComponentId, updateSetting } from '@/core/common'
import { getTargetMusicInfo } from '@/core/player/helpers'
import { togglePlay } from '@/core/player/player'
import { assertGeneration, generation, getPlatformStatus, platformFeedback } from '@/core/platform'
import { removeFromPlatformLiked } from '@/core/platform/liked'
import { useI18n } from '@/lang'
import { pop } from '@/navigation/utils'
import { useStatusbarHeight } from '@/store/common/hook'
import { useIsPlay, usePlayInfo, usePlayMusicInfo } from '@/store/player/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { durationText } from '@/utils/durationText'
import { useBackHandler } from '@/utils/hooks/useBackHandler'
import { errorText } from '@/utils/errorText'
import { toast } from '@/utils/tools'
import ListProfileEdit, { type ListProfileEditType } from '../Home/Views/Mylist/MyList/ListProfileEdit'
import { platformHomeCache } from '../Home/Views/Recommend/platformHome'
import { AccountScope } from './AccountScope'
import Header from './Header'
import Search from './Search'
import TrackActions, { type TrackActionsRef } from './TrackActions'
import { getDetailLayout } from './layout'
import { isActiveRow, locatePlayingTrack, personalListId, playingTime, selectTrack, selectedTracks, trackKey, type ListDetailParams, type Selection } from './model'
import { availableTrack, isCurrentList, playDetailTrack } from './playback'
import { useDetailData } from './useDetailData'
import { useDetailProfile } from './useDetailProfile'
import { useDetailScroll } from './useDetailScroll'

const report = (error: unknown) => { toast(errorText(error)) }
const emptySelection: Selection = { keys: [], anchor: '' }
const viewability = { itemVisiblePercentThreshold: 0 }

interface Props { componentId: string, params: ListDetailParams }

export default function ListDetail(props: Props) {
  const { params, componentId } = props
  let provider
  if (params.kind == 'platform' || params.kind == 'liked') provider = params.provider
  if (params.kind == 'virtual' && params.id != 'recent' && params.id != 'love') provider = params.provider ?? 'netease'
  return provider ? <AccountScope provider={provider} componentId={componentId}><Detail {...props} /></AccountScope> : <Detail {...props} />
}

function Detail({ componentId, params }: Props) {
  const t = useI18n()
  const theme = useTheme()
  const inset = useStatusbarHeight()
  const { width, height } = useWindowDimensions()
  const [viewport, setViewport] = useState(0)
  const scale = useSettingValue('list.playlistProfileScale')
  const layout = getDetailLayout(width, height, viewport - inset, scale)
  const showAlbum = useSettingValue('list.isShowAlbumName')
  const showTime = useSettingValue('list.isShowInterval')
  const { data, status, load, removeTrack } = useDetailData(params)
  const profile = useDetailProfile(params, data)
  // The cover of a list of one's own can be the one of its first song, which has to be loaded first.
  const coverColor = useCoverColor(profile.cover, true, status == 'loading' && !data.list.length ? theme['c-surface-1'] : undefined)
  const actions = useRef<TrackActionsRef>(null)
  const edit = useRef<ListProfileEditType>(null)
  const [searching, setSearching] = useState(false)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [range, setRange] = useState(false)
  const [visible, setVisible] = useState<Set<string>>(() => new Set())
  const onViewable = useCallback(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    setVisible(new Set(viewableItems.map(item => item.key)))
  }, [])
  useEffect(() => { setComponentId(COMPONENT_IDS.listDetail, componentId) }, [componentId])
  const focused = useRef(true)
  useNavigationComponentDidAppear(componentId, useCallback(() => { focused.current = true }, []))
  useNavigationComponentDidDisappear(componentId, useCallback(() => { focused.current = false }, []))

  const songs = data.list
  const playing = useIsPlay()
  const { musicInfo, listId: playingListId } = usePlayMusicInfo()
  const { playIndex, playerListId } = usePlayInfo()
  const current = musicInfo && getTargetMusicInfo(musicInfo)
  const listId = personalListId(params)
  const currentIndex = useMemo(() => locatePlayingTrack(songs, current, listId, playingListId, playIndex),
    [songs, current, listId, playingListId, playIndex])
  const recent = params.kind == 'virtual' && params.id == 'recent'
  const scroll = useDetailScroll(recent ? '__recent_play_page__' : listId, layout, viewport, status == 'end', songs.length,
    params.kind == 'my' && params.locateCurrent ? currentIndex : undefined, inset)
  // The player goes through this list, whatever song it is at.
  const isCurrent = !!current && isCurrentList(params, playerListId)
  const count = !data.hasMore ? songs.length : data.total ? data.total : songs.length + '+'
  const duration = useMemo(() => playingTime(songs), [songs])
  const meta = !songs.length ? '' : duration && !data.hasMore
    ? t('detail_meta', { count, duration: durationText(t, duration) }) : t('detail_tracks', { count })
  const selectedKeys = useMemo(() => new Set(selection?.keys), [selection])
  const playable = useMemo(() => songs.filter(song => availableTrack(params, song)), [params, songs])
  const allSelected = !!selection && playable.length > 0 && playable.every(item => selectedKeys.has(trackKey(item)))
  const clearSelection = () => { setSelection(null); setRange(false) }
  const selecting = selection != null
  useBackHandler(useCallback(() => {
    if (!focused.current || !(searching || selecting)) return false
    if (searching) setSearching(false)
    else {
      setSelection(null)
      setRange(false)
    }
    return true
  }, [searching, selecting]))
  const startSelection = (index?: number) => {
    setRange(false)
    setSelection(index == null ? emptySelection : selectTrack(songs, emptySelection, index, false))
  }

  const play = (index: number, from: 'row' | 'menu' | 'all') => {
    void playDetailTrack(params, songs, index, from, profile).then(ok => {
      if (!ok) toast(t('phase1_record_unavailable'))
    }).catch(report)
  }
  const playAll = (random = false) => {
    if (!playable.length) { toast(t(status == 'loading' ? 'list_loading' : 'no_item')); return }
    const song = playable[random ? Math.floor(Math.random() * playable.length) : 0]
    play(songs.indexOf(song), 'all')
  }
  const shuffle = () => {
    updateSetting({ 'player.togglePlayMethod': 'random' })
    playAll(true)
  }
  const togglePlayback = () => {
    if (isCurrent) togglePlay()
    else playAll()
  }

  const showTrack = (song: LX.Music.MusicInfo, index: number) => {
    const selectedList = selection?.keys.length ? selectedTracks(playable, selection.keys) : []
    actions.current?.show({ musicInfo: song, index, listId: listId ?? '', selectedList, single: !selectedList.length },
      isActiveRow(song, current), availableTrack(params, song))
  }
  const showMenu = () => {
    const items = [
      { id: 'search', icon: 'search-2', label: t('detail_search'), disabled: !songs.length },
      { id: 'locate', icon: 'locate', label: t('detail_locate'), disabled: currentIndex < 0 },
      { id: 'select', icon: 'check', label: t('ui_select_tracks'), disabled: !playable.length },
      { id: 'refresh', icon: 'available_updates', label: t('ui_refresh'), disabled: status == 'refreshing' },
    ]
    if (profile.copy) items.push({ id: 'copy', icon: 'add_folder', label: t('detail_copy'), disabled: !playable.length || status == 'loading' || status == 'refreshing' })
    void ActionSheet.show({
      header: { title: profile.title, cover: profile.cover },
      items,
      onSelect: id => {
        switch (id) {
          case 'search': setSearching(true); break
          case 'locate': scroll.locate(currentIndex); break
          case 'select': startSelection(); break
          case 'refresh': void load(true); break
          case 'copy': void profile.copy?.().catch(report); break
        }
      },
    })
  }
  const feedback = params.kind == 'virtual' && params.provider == 'qq_music' ? async(song: LX.Music.MusicInfo) => {
    const expected = generation('qq_music')
    const account = getPlatformStatus('qq_music').profile?.id ?? 'public'
    assertGeneration('qq_music', expected)
    await platformFeedback('qq_music', song, true)
    assertGeneration('qq_music', expected)
    platformHomeCache('qq_music', account).removeSong(params.id, song.id)
    removeTrack(song)
    toast(t('home_qq_skipped'))
  } : undefined
  // 先删平台再删本地"我喜欢"；平台上已删掉或本来就没有的歌从页面去掉，失败的留着
  const likedRemove = params.kind == 'liked' ? async(list: LX.Music.MusicInfo[]) => {
    const result = await removeFromPlatformLiked(params.provider, list)
    for (const song of [...result.done, ...result.skipped]) removeTrack(song)
  } : undefined

  const playLabel = t(isCurrent ? playing ? 'pause' : 'detail_resume' : 'play_all')
  let empty = null
  if (status == 'loading') empty = Array.from({ length: 6 }, (_, index) => <Skeleton key={index} variant="row" />)
  else if (status == 'error') empty = <EmptyState icon="warning" title={t('ui_load_failed')} action={{ label: t('ui_retry'), onPress: () => { void load() } }} />
  else if (status == 'end') empty = <EmptyState icon="music-folder" title={t('no_item')} />

  return <PageContent>
    <StatusBar />
    <View style={styles.page} onLayout={event => { setViewport(event.nativeEvent.layout.height) }}>
      {viewport > 0 && <FlatList ref={scroll.ref} data={songs} keyExtractor={trackKey} initialNumToRender={12} windowSize={7}
        getItemLayout={(_, index) => ({ index, length: size.row, offset: scroll.headerHeight + index * size.row })}
        onViewableItemsChanged={onViewable} viewabilityConfig={viewability} onScroll={scroll.onScroll} contentContainerStyle={styles.list}
        scrollEventThrottle={16} onScrollBeginDrag={scroll.onScrollBeginDrag} onContentSizeChange={(_, height) => { scroll.setContentHeight(height) }}
        onEndReachedThreshold={0.4} onEndReached={() => { if (status == 'more') void load() }}
        refreshControl={<Refresh refreshing={status == 'refreshing'} onRefresh={() => { void load(true) }} progressViewOffset={size.header + inset} />}
        ListHeaderComponent={<View onLayout={event => { scroll.setHeaderHeight(event.nativeEvent.layout.height) }}>
          <Header {...profile} color={coverColor} meta={meta} layout={layout} top={size.header + inset} scrollY={scroll.scrollY} current={isCurrent} playing={isCurrent && playing} empty={!playable.length && !isCurrent && status != 'loading'}
            onPlay={togglePlayback} onShuffle={shuffle} onEdit={profile.userList && (() => edit.current?.show(profile.userList!))} onCollect={profile.collect} />
        </View>}
        renderItem={({ item, index }) => {
          const available = availableTrack(params, item)
          const quality = item.meta && 'qualitys' in item.meta ? item.meta.qualitys?.[item.meta.qualitys.length - 1]?.type : undefined
          const badges = [item.source.toUpperCase()]
          const label = qualityBadge(quality)
          if (label) badges.push(label)
          const subtitle = available ? [item.singer, showAlbum && item.meta?.albumName].filter(Boolean).join(' · ') : t('phase1_record_unavailable')
          return <CoverVisible.Provider value={visible.has(trackKey(item))}>
            <TrackRow rank={params.kind == 'leaderboard' ? index + 1 : undefined} artwork={visible.has(trackKey(item)) && available && (!item.meta?.picUrl || item.meta.picUrl.startsWith('webdav:'))
              ? <TrackArtwork musicInfo={item} size={size.cover} borderRadius={radius.cover} /> : undefined} cover={item.meta?.picUrl ?? undefined} title={item.name} subtitle={subtitle} badges={badges}
              duration={showTime ? item.interval ?? undefined : undefined} active={isActiveRow(item, current)} playing={playing}
              selected={selection ? selectedKeys.has(trackKey(item)) : undefined}
              onPress={() => {
                if (!selection) play(index, 'row')
                else if (available) setSelection(selectTrack(songs, selection, index, range))
              }}
              onLongPress={() => { if (!selection && available) startSelection(index) }}
              onMore={() => { showTrack(item, index) }} />
          </CoverVisible.Provider>
        }}
        ListEmptyComponent={<>{empty}</>}
        ListFooterComponent={songs.length && (status == 'error' || status == 'loading') ? <TouchableOpacity disabled={status != 'error'} onPress={() => { void load() }}
          style={styles.status} accessibilityRole={status == 'error' ? 'button' : 'text'}>
          <Text size={font.secondary} color={theme[status == 'error' ? 'c-accent' : 'c-text-sub']}>{t(status == 'error' ? 'list_error' : 'list_loading')}</Text></TouchableOpacity> : null} />}
      <PageHeader title={profile.title} showAfter={scroll.showAfter} scrollY={scroll.scrollY} inset={inset}
        onTitleLongPress={scroll.sticky && listId ? scroll.scrollTop : undefined}
        left={<IconButton icon="chevron-left" accessibilityLabel={t('back')} onPress={() => { void pop(componentId) }} />}
        action={scroll.sticky && <PlayButton size={size.playSmall} playing={isCurrent && playing} accessibilityLabel={playLabel} onPress={togglePlayback} />}
        right={<>
          <IconButton icon="search-2" accessibilityLabel={t('detail_search')} disabled={!songs.length} onPress={() => { setSearching(true) }} />
          <IconButton icon="dots-vertical" accessibilityLabel={t('ui_playlist_more')} onPress={showMenu} />
        </>} />
      {selection && <SelectionBar inset={inset} count={selection.keys.length} range={range} allSelected={allSelected} onRange={setRange} onClose={clearSelection}
        onAll={() => { setSelection({ keys: allSelected ? [] : playable.map(trackKey), anchor: playable[0] ? trackKey(playable[0]) : '' }) }}
        onMore={() => {
          const index = songs.findIndex(item => selectedKeys.has(trackKey(item)) && availableTrack(params, item))
          if (index >= 0) showTrack(songs[index], index)
        }} />}
      {scroll.showTop && !selection && <View style={styles.floats}>
        {currentIndex >= 0 && !visible.has(trackKey(songs[currentIndex])) && <View style={[styles.float, { backgroundColor: theme['c-surface-2'] }]}>
          <IconButton icon="locate" accessibilityLabel={t('detail_locate')} onPress={() => { scroll.locate(currentIndex) }} />
        </View>}
        <View style={[styles.float, { backgroundColor: theme['c-surface-2'] }]}>
          <IconButton icon="chevron-up" accessibilityLabel={t('detail_top')} onPress={scroll.scrollTop} />
        </View>
      </View>}
      {searching && <Search songs={songs} inset={inset} onClose={() => { setSearching(false) }}
        onSelect={song => { setSearching(false); scroll.locate(songs.findIndex(item => isActiveRow(item, song))) }} />}
    </View>
    <MiniPlayer componentId={componentId} />
    <TrackActions ref={actions} componentId={componentId} clearSelection={clearSelection} feedback={feedback} likedRemove={likedRemove}
      startSelection={startSelection} play={song => { play(songs.findIndex(item => isActiveRow(item, song)), 'menu') }} />
    <ListProfileEdit ref={edit} />
  </PageContent>
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  list: { paddingBottom: space.large },
  status: { minHeight: size.touch, alignItems: 'center', justifyContent: 'center', padding: space.medium },
  floats: { position: 'absolute', bottom: space.medium, right: space.medium, gap: space.small },
  float: { borderRadius: size.touch / 2, elevation: 3 },
})
