import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FlatList, StyleSheet, TouchableOpacity, useWindowDimensions, View, type ViewToken } from 'react-native'
import PageContent from '@/components/PageContent'
import TrackArtwork from '@/components/TrackArtwork'
import { useCoverColor } from '@/utils/useCoverColor'
import StatusBar from '@/components/common/StatusBar'
import MiniPlayer from '@/components/player/PlayerBar'
import { ActionSheet, CoverVisible, IconButton, PageHeader, PlayButton, TrackRow, font, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { COMPONENT_IDS } from '@/config/constant'
import { setComponentId, updateSetting } from '@/core/common'
import { getTargetMusicInfo } from '@/core/player/helpers'
import { toggleShuffle } from '@/core/player/playModeButtons'
import { assertGeneration, generation, getPlatformStatus, platformFeedback } from '@/core/platform'
import { removeFromPlatformLiked } from '@/core/platform/liked'
import { useI18n } from '@/lang'
import { pop } from '@/navigation/utils'
import { useStatusbarHeight } from '@/store/common/hook'
import { useIsPlay, usePlayInfo, usePlayMusicInfo } from '@/store/player/hook'
import { getLastNonRandomMode } from '@/store/setting/action'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { toast } from '@/utils/tools'
import ListProfileEdit, { type ListProfileEditType } from '../Home/Views/Mylist/MyList/ListProfileEdit'
import { favoriteSong } from '../Home/Views/Recommend/components/SongSection'
import { platformHomeCache } from '../Home/Views/Recommend/platformHome'
import { AccountScope } from './AccountScope'
import Header from './Header'
import Search from './Search'
import TrackActions, { type TrackActionsRef } from './TrackActions'
import { getDetailLayout } from './layout'
import { buildListMeta, isActiveRow, locatePlayingTrack, personalListId, selectTrack, selectedTracks, trackKey, type ListDetailParams, type Selection } from './model'
import { availableTrack, playDetailTrack } from './playback'
import { useDetailData } from './useDetailData'
import { useDetailProfile } from './useDetailProfile'
import { useDetailScroll } from './useDetailScroll'

const report = (error: unknown) => { toast(String(error)) }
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
  const layout = getDetailLayout(width, height, viewport, scale)
  const mode = useSettingValue('player.togglePlayMethod')
  const showAlbum = useSettingValue('list.isShowAlbumName')
  const showTime = useSettingValue('list.isShowInterval')
  const { data, status, load, removeTrack } = useDetailData(params)
  const profile = useDetailProfile(params, data)
  const coverColor = useCoverColor(profile.cover)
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

  const songs = data.list
  const playing = useIsPlay()
  const { musicInfo, listId: playingListId } = usePlayMusicInfo()
  const { playIndex } = usePlayInfo()
  const current = musicInfo && getTargetMusicInfo(musicInfo)
  const listId = personalListId(params)
  const currentIndex = useMemo(() => locatePlayingTrack(songs, current, listId, playingListId, playIndex),
    [songs, current, listId, playingListId, playIndex])
  const recent = params.kind == 'virtual' && params.id == 'recent'
  const scroll = useDetailScroll(recent ? '__recent_play_page__' : listId, layout, viewport, status == 'end', songs.length,
    params.kind == 'my' && params.locateCurrent ? currentIndex : undefined)
  const { count, durationText } = useMemo(() => buildListMeta(songs), [songs])
  const meta = data.hasMore && data.total
    ? t('detail_partial_duration', { count, total: data.total, duration: durationText })
    : t('library_tracks', { count }) + ' · ' + durationText
  const selectedKeys = useMemo(() => new Set(selection?.keys), [selection])
  const playable = useMemo(() => songs.filter(song => availableTrack(params, song)), [params, songs])
  const allSelected = !!selection && playable.length > 0 && playable.every(item => selectedKeys.has(trackKey(item)))
  const selectionLabels = { single: 'list_select_single', range: 'list_select_range', all: allSelected ? 'list_select_unall' : 'list_select_all', exit: 'list_select_cancel' } as const
  const shelfFavorites = params.kind == 'virtual' && (params.id == 'love' || (params.id == 'daily' && (params.provider == 'qq_music' || params.provider == 'kugou')))
  const clearSelection = () => { setSelection(null); setRange(false) }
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
    if (!playable.length) { toast(t('no_item')); return }
    const song = playable[random ? Math.floor(Math.random() * playable.length) : 0]
    play(songs.indexOf(song), 'all')
  }
  const shuffle = () => {
    const next = toggleShuffle(mode, getLastNonRandomMode()).mode
    updateSetting({ 'player.togglePlayMethod': next })
    if (next == 'random') playAll(true)
  }

  const showTrack = (song: LX.Music.MusicInfo, index: number) => {
    const selectedList = selection?.keys.length ? selectedTracks(playable, selection.keys) : []
    actions.current?.show({ musicInfo: song, index, listId: listId ?? '', selectedList, single: !selectedList.length },
      isActiveRow(song, current), availableTrack(params, song))
  }
  const showMenu = () => {
    const items = [
      { id: 'search', icon: 'search-2', label: t('detail_search'), disabled: !songs.length },
      { id: 'locate', icon: 'play-outline', label: t('detail_locate'), disabled: currentIndex < 0 },
      { id: 'select', icon: 'checkbox-marked', label: t('ui_select_tracks'), disabled: !playable.length },
      { id: 'refresh', icon: 'available_updates', label: t('ui_refresh_section', { title: profile.title }), disabled: status == 'refreshing' },
    ]
    if (params.kind == 'platform') items.push({ id: 'copy', icon: 'add_folder', label: t('detail_copy'), disabled: !playable.length || status == 'loading' || status == 'refreshing' })
    void ActionSheet.show({
      header: { title: profile.title, cover: profile.cover },
      items,
      onSelect: id => {
        switch (id) {
          case 'search': setSearching(true); break
          case 'locate': scroll.locate(currentIndex); break
          case 'select': startSelection(); break
          case 'refresh': void load(true); break
          case 'copy': void profile.copy().catch(report); break
        }
      },
    })
  }
  const feedback = params.kind == 'virtual' && params.provider == 'qq_music' ? async(song: LX.Music.MusicInfo, dislike: boolean) => {
    // ♥ 只收藏到本地"我喜欢"，平台同步由列表事件统一处理
    if (!dislike) {
      await favoriteSong(song)
      toast(t('collect_success'))
      return
    }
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

  return <PageContent>
    <StatusBar />
    <View style={{ height: inset, backgroundColor: coverColor }} />
    <View style={[styles.page, { backgroundColor: theme['c-bg'] }]} onLayout={event => { setViewport(event.nativeEvent.layout.height) }}>
      {viewport > 0 && <FlatList ref={scroll.ref} data={songs} keyExtractor={trackKey} initialNumToRender={12} windowSize={7}
        getItemLayout={(_, index) => ({ index, length: size.row, offset: scroll.headerHeight + index * size.row })}
        onViewableItemsChanged={onViewable} viewabilityConfig={viewability} onScroll={scroll.onScroll}
        scrollEventThrottle={16} onScrollBeginDrag={scroll.onScrollBeginDrag} onContentSizeChange={(_, height) => { scroll.setContentHeight(height) }}
        onEndReachedThreshold={0.4} onEndReached={() => { if (status == 'more') void load() }}
        refreshing={status == 'refreshing'} onRefresh={() => { void load(true) }}
        ListHeaderComponent={<View onLayout={event => { scroll.setHeaderHeight(event.nativeEvent.layout.height) }}>
          <Header {...profile} color={coverColor} meta={meta} layout={layout} onMenu={showMenu} onPlay={() => { playAll() }} shuffle={mode == 'random'}
            onShuffle={shuffle} onEdit={profile.userList && (() => edit.current?.show(profile.userList!))} onCollect={profile.collect} />
        </View>}
        renderItem={({ item, index }) => {
          const available = availableTrack(params, item)
          const quality = item.meta && 'qualitys' in item.meta ? item.meta.qualitys?.[item.meta.qualitys.length - 1]?.type : undefined
          const badges = [item.source.toUpperCase()]
          if (quality) badges.push(quality)
          const subtitle = available ? [item.singer, showAlbum && item.meta?.albumName].filter(Boolean).join(' · ') : t('phase1_record_unavailable')
          return <CoverVisible.Provider value={visible.has(trackKey(item))}>
            <TrackRow index={index} artwork={visible.has(trackKey(item)) && available && (!item.meta?.picUrl || item.meta.picUrl.startsWith('webdav:'))
              ? <TrackArtwork musicInfo={item} size={size.cover} /> : undefined} cover={item.meta?.picUrl ?? undefined} title={item.name} subtitle={subtitle} badges={badges}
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
        ListEmptyComponent={status == 'end' ? <Text style={styles.status} size={font.secondary}>{t('no_item')}</Text> : null}
        ListFooterComponent={status == 'error' || status == 'loading' ? <TouchableOpacity disabled={status != 'error'} onPress={() => { void load() }}
          style={styles.status} accessibilityRole={status == 'error' ? 'button' : 'text'}>
          <Text size={font.secondary} color={theme[status == 'error' ? 'c-accent' : 'c-text-sub']}>{t(status == 'error' ? 'list_error' : 'list_loading')}</Text></TouchableOpacity> : null} />}
      <PageHeader title={profile.title} showAfter={scroll.showAfter} scrollY={scroll.scrollY}
        onTitleLongPress={scroll.sticky && listId ? scroll.scrollTop : undefined}
        left={<IconButton icon="chevron-left" accessibilityLabel={t('back')} onPress={() => { void pop(componentId) }} />}
        right={scroll.sticky && <>
          <IconButton icon="search-2" accessibilityLabel={t('detail_search')} onPress={() => { setSearching(true) }} />
          <IconButton icon="dots-vertical" accessibilityLabel={t('ui_playlist_more')} onPress={showMenu} />
          <PlayButton size={40} playing={false} accessibilityLabel={t('play_all')} onPress={() => { playAll() }} />
        </>} />
      {selection && <View style={[styles.selection, { backgroundColor: theme['c-surface-1'] }]}>
        {(['single', 'range', 'all', 'exit'] as const).map(action => {
          const selected = action == 'single' ? !range : action == 'range' && range
          return <TouchableOpacity key={action} style={styles.option} accessibilityRole="button" accessibilityState={{ selected }}
            onPress={() => {
              if (action == 'exit') clearSelection()
              else if (action == 'all') setSelection({ keys: allSelected ? [] : playable.map(trackKey), anchor: playable[0] ? trackKey(playable[0]) : '' })
              else setRange(action == 'range')
            }}>
            <Text size={font.secondary} numberOfLines={1} color={theme[selected ? 'c-accent' : 'c-text']}>{t(selectionLabels[action])}</Text>
          </TouchableOpacity>
        })}
        <IconButton icon="dots-vertical" accessibilityLabel={t('ui_select_tracks')} disabled={!playable.some(item => selectedKeys.has(trackKey(item)))}
          onPress={() => {
            const index = songs.findIndex(item => selectedKeys.has(trackKey(item)) && availableTrack(params, item))
            if (index >= 0) showTrack(songs[index], index)
          }} />
      </View>}
      {scroll.showTop && !!listId && <View style={[styles.float, { backgroundColor: theme['c-surface-2'] }]}>
        <IconButton icon="chevron-left" accessibilityLabel={t('detail_top')} onPress={scroll.scrollTop} />
      </View>}
      {searching && <Search songs={songs} onClose={() => { setSearching(false) }}
        onSelect={song => { setSearching(false); scroll.locate(songs.findIndex(item => isActiveRow(item, song))) }} />}
    </View>
    <MiniPlayer componentId={componentId} />
    <TrackActions ref={actions} componentId={componentId} clearSelection={clearSelection} feedback={feedback} likedRemove={likedRemove} shelfFavorites={shelfFavorites}
      startSelection={startSelection} play={song => { play(songs.findIndex(item => isActiveRow(item, song)), 'menu') }} />
    <ListProfileEdit ref={edit} />
  </PageContent>
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  status: { minHeight: size.touch, textAlign: 'center', alignItems: 'center', justifyContent: 'center', padding: space.medium },
  float: { position: 'absolute', bottom: space.medium, right: space.gutter, borderRadius: size.touch / 2, transform: [{ rotate: '90deg' }] },
  selection: { position: 'absolute', zIndex: 2, left: 0, right: 0, top: 0, height: size.header, flexDirection: 'row', alignItems: 'center' },
  option: { minHeight: size.touch, flex: 1, alignItems: 'center', justifyContent: 'center' },
})
