import { useCallback, useEffect, useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Navigation } from 'react-native-navigation'
import { Provider as StoreProvider } from '@/store/Provider'
import { EmptyState, PlatformMark, font, radius, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { COMPONENT_IDS, LIST_IDS } from '@/config/constant'
import { getListMusics } from '@/core/list'
import { normalizeRecommendHomeSectionOrder } from '@/core/netease/helpers'
import { parseDailySongCategoryPlaylistId } from '@/shared/platform-api/netease/dailyCategory'
import { generation, initPlatformAccount, type Provider } from '@/core/platform'
import { cachedLikedSongs, cachedPlatformPlaylists, refreshPlatformPlaylists, subscribeLikedSongs } from '@/core/platform/catalog'
import { pause, play } from '@/core/player/player'
import { useI18n } from '@/lang'
import { navigations } from '@/navigation'
import StackPage from '@/screens/StackPage'
import { useComponentIds } from '@/store/common/hook'
import { DAILY_RECOMMEND_TEMP_LIST_ID, loadDailyRecommendSongs, playDailyRecommend } from '@/store/dailyRecommend/action'
import listState from '@/store/list/state'
import { useIsPlay, usePlayInfo } from '@/store/player/hook'
import { enterPrivateFmMode, NETEASE_FM_RADIO_ID, preparePrivateFmQueue, PRIVATE_FM_TEMP_LIST_ID } from '@/store/privateFm/action'
import { usePrivateFmState } from '@/store/privateFm/hook'
import { initRecentPlayList } from '@/store/recentPlay/action'
import { useRecentPlayList } from '@/store/recentPlay/hook'
import { loadRecommendHome, setRecommendHomeScrollPosition } from '@/store/recommend/action'
import type { RecentPlaylist } from '@/store/recommend/recentPlaylists'
import { useRecentPlaylists } from '@/store/recommend/recentLists'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { errorText } from '@/utils/errorText'
import { firstImageUri } from '@/utils/imageUri'
import { toast } from '@/utils/tools'
import { useDrawerAccounts } from '../../Vertical/DrawerAccount'
import AccountHeader from './components/AccountHeader'
import { PlatformLogin } from './components/PlatformHub'
import SpecialCards from './components/SpecialCards'
import { buildQuickGrid, likedTarget, type QuickItem } from './quickGrid'
import { HomeFeed, homeFailure, playSection, type HomeSection } from './homeShelf'
import { useNeteaseHome } from './useNeteaseHome'
import { usePlatformHome } from './usePlatformHome'

const sources = { netease: 'wy', qq_music: 'tx', kugou: 'kg' } as const
const report = (error: unknown) => { toast(errorText(error)) }
const shelfScreen = 'lxm.HomeShelf'
let registered = false
interface PageProps { provider: Provider, componentId: string, selected?: string }
function ShelfPage(props: PageProps & { title: string }) {
  return <StoreProvider><StackPage componentId={props.componentId} name={COMPONENT_IDS.homeShelf} title={props.title}>
    <HomePage {...props} />
  </StackPage></StoreProvider>
}
function openShelf(componentId: string, provider: Provider, selected: string, title: string) {
  if (!registered) {
    Navigation.registerComponent(shelfScreen, () => ShelfPage)
    registered = true
  }
  void Navigation.push(componentId, {
    component: {
      name: shelfScreen,
      passProps: { provider, selected, title },
      options: { topBar: { visible: false, height: 0 }, statusBar: { drawBehind: true, backgroundColor: 'transparent' } },
    },
  })
}

function HomePage({ provider, componentId, selected }: PageProps) {
  const status = useDrawerAccounts()[provider]
  const profile = status.profile
  const account = profile ? String('userId' in profile ? profile.userId : profile.id) : 'public'
  return <AccountHome key={provider + ':' + account} provider={provider} componentId={componentId} selected={selected}
    account={account} loggedIn={status.loggedIn} />
}

function AccountHome({ provider, componentId, selected, account, loggedIn }: PageProps & { account: string, loggedIn: boolean }) {
  const t = useI18n()
  const theme = useTheme()
  const wy = provider == 'netease'
  const source = sources[provider]
  const savedOrder = useSettingValue('recommend.homeSectionOrder')
  const order = useMemo(() => normalizeRecommendHomeSectionOrder(savedOrder) as LX.RecommendHomeSectionId[], [savedOrder])
  const netease = useNeteaseHome(wy, account, loggedIn, order, componentId)
  const platform = usePlatformHome(provider, account, loggedIn, order, selected)
  const loaded = wy ? netease.sections : platform.sections
  const failure = selected ? undefined : homeFailure(loaded, wy ? netease.state.homeRecommendationError : undefined)
  // Nothing could be loaded: the page says so once, not every section for itself.
  const sections = failure ? [] : loaded
  const [refreshing, setRefreshing] = useState(false)
  const [love, setLove] = useState<LX.Music.MusicInfo[]>([])
  const [likedCover, setLikedCover] = useState<string>()
  const recent = useRecentPlayList()
  const history = useRecentPlaylists(source, account)
  const [dailyCover, setDailyCover] = useState<string>()
  const fm = usePrivateFmState()
  const playing = useIsPlay()
  const playInfo = usePlayInfo()
  // 只认这张卡片自己的电台：QQ 的猜你喜欢电台在播时，私人 FM 卡片不算在播
  const activeFm = fm.isPrivateFmActive && fm.radioId == (wy ? NETEASE_FM_RADIO_ID : platform.fmRadioId)
  const neteaseGeneration = wy ? generation('netease') : undefined
  const preview = fm.preview
  const previewSong = preview && preview.mode == fm.privateFmMode && preview.accountGeneration == neteaseGeneration ? preview.songs[0] : undefined
  const fmSong = activeFm ? fm.privateFmList[0] : wy ? previewSong : platform.fm?.songs?.[0]
  useEffect(() => {
    if (wy && loggedIn) void preparePrivateFmQueue().catch(() => {})
  }, [wy, account, neteaseGeneration, loggedIn, fm.privateFmMode, activeFm])

  const loadLove = useCallback(async() => { setLove([...(await getListMusics(LIST_IDS.LOVE))]) }, [])
  useEffect(() => {
    void loadLove().catch(report)
    const update = (ids: string[]) => { if (ids.includes(LIST_IDS.LOVE)) void loadLove().catch(report) }
    global.app_event.on('myListMusicUpdate', update)
    return () => { global.app_event.off('myListMusicUpdate', update) }
  }, [loadLove])
  useEffect(() => {
    if (provider != 'netease') void initPlatformAccount(provider).catch(report)
  }, [provider])
  // 网易云和 QQ 的 love 卡片用平台"我喜欢"歌单的封面；取不到就显示默认图标，不报错。
  // 先用存下来的自建歌单目录，存过就不再请求；只有还没存过，或用户下拉刷新时才向平台拉取
  const platformLiked = loggedIn && provider != 'kugou'
  const loadLikedCover = useCallback(async(refresh = false) => {
    if (!platformLiked) return
    const cached = refresh ? [] : await cachedPlatformPlaylists(provider, 'created').catch(() => [])
    const items = cached.length ? cached : await refreshPlatformPlaylists(provider, 'created').catch(() => null)
    if (!items) return
    // QQ 的"我喜欢"没有封面：用最近加入的那首歌的封面（网易云的默认封面也是这样）；还没打开过"我喜欢"就显示图标
    const songs = await cachedLikedSongs(provider).catch(() => null)
    setLikedCover(firstImageUri(items.find(item => item.liked)?.coverUrl, songs?.[0]?.meta.picUrl))
  }, [platformLiked, provider])
  useEffect(() => { void loadLikedCover() }, [loadLikedCover])
  // 第一次打开"我喜欢"或在应用里加减喜欢后，卡片封面跟着更新
  useEffect(() => subscribeLikedSongs(changed => { if (changed == provider) void loadLikedCover() }), [provider, loadLikedCover])
  useEffect(() => {
    let current = true
    if (wy && loggedIn) {
      void loadDailyRecommendSongs().then(songs => {
        if (current) setDailyCover(songs[0]?.meta.picUrl ?? undefined)
      }).catch(report)
    }
    return () => { current = false }
  }, [wy, account, loggedIn])

  const openPlaylist = (item: RecentPlaylist) => {
    if (item.platformDetail) navigations.pushListDetailScreen(componentId, { kind: 'platform', provider, playlist: item })
    else if (item.source == 'wy' && parseDailySongCategoryPlaylistId(item.id)) {
      navigations.pushListDetailScreen(componentId, { kind: 'virtual', id: item.id, source: item.source, info: item })
    } else navigations.pushSonglistDetailScreen(componentId, item, item.kind)
  }
  const showAll = (section: Pick<HomeSection, 'id' | 'title'>) => {
    if (section.id == 'daily' || section.id == 'love') navigations.pushListDetailScreen(componentId, { kind: 'virtual', id: section.id, provider })
    else openShelf(componentId, provider, section.id, section.title)
  }
  const refreshRecent = async() => {
    const latest = await initRecentPlayList()
    global.state_event.recentPlayListUpdated([...latest])
  }
  const items = buildQuickGrid({
    platform: source,
    loggedIn,
    hasDaily: wy || !!platform.daily,
    hasFm: wy || !!platform.fm,
  }).map(item => {
    switch (item.kind) {
      case 'daily': return { ...item, cover: wy ? dailyCover : platform.daily?.songs?.[0]?.meta.picUrl ?? undefined }
      case 'fm': return { ...item, cover: fmSong?.meta.picUrl ?? undefined }
      case 'love': return { ...item, cover: platformLiked ? likedCover : love[0]?.meta.picUrl ?? undefined }
      default: return { ...item, cover: recent[0]?.meta.picUrl ?? undefined }
    }
  })
  const startFm = () => {
    if (wy) void enterPrivateFmMode().catch(report)
    else if (platform.fm) void platform.radio(platform.fm.id).catch(report)
  }
  const openQuick = (item: QuickItem) => {
    switch (item.kind) {
      case 'fm': startFm(); break
      case 'daily':
        navigations.pushListDetailScreen(componentId, { kind: 'virtual', id: 'daily', provider })
        break
      case 'recent': navigations.pushRecentPlayScreen(componentId); break
      case 'love': navigations.pushListDetailScreen(componentId, likedTarget(provider, likedCover)); break
    }
  }
  const current = (item: QuickItem) => {
    if (playInfo.playerListId != LIST_IDS.TEMP) return false
    if (item.kind == 'fm') return activeFm && listState.tempListMeta.id == PRIVATE_FM_TEMP_LIST_ID
    return item.kind == 'daily' && listState.tempListMeta.id == (wy ? DAILY_RECOMMEND_TEMP_LIST_ID : platform.daily?.queueId)
  }
  const toggle = (item: QuickItem) => {
    if (current(item)) {
      if (playing) void pause()
      else play()
    } else if (item.kind == 'fm') startFm()
    else if (wy) void playDailyRecommend().catch(report)
    else if (platform.daily) {
      const daily = platform.daily
      void platform.cache.load(daily.id).then(async() => {
        const data = platform.cache.snapshot()[daily.id]
        if (data.songs.length) await playSection({ ...daily, title: item.title, songs: data.songs }, 0)
        else toast(data.error ?? t('no_item'))
      }).catch(report)
    }
  }
  const refresh = () => {
    setRefreshing(true)
    const daily = wy && loggedIn ? loadDailyRecommendSongs(true).then(songs => { setDailyCover(songs[0]?.meta.picUrl ?? undefined) }) : undefined
    void Promise.allSettled([wy ? loadRecommendHome(true) : platform.refresh(), daily, loadLove(), loadLikedCover(true), refreshRecent()]).then(results => {
      setRefreshing(false)
      for (const result of results) if (result.status == 'rejected') report(result.reason)
    })
  }
  const header = <>
    <SpecialCards items={items} onOpen={openQuick} onToggle={toggle} isPlaying={item => playing && current(item)} />
    {!loggedIn && <View style={[styles.login, { backgroundColor: theme['c-surface-1'] }]}>
      <View style={styles.loginText}>
        <PlatformMark provider={provider} size={size.playSmall} />
        <Text size={font.title} style={styles.hint}>{t('ui_sign_in_hint')}</Text>
      </View>
      <PlatformLogin provider={provider} onDone={() => { void initPlatformAccount(provider).catch(report) }} />
    </View>}
    {failure && <EmptyState icon="warning" title={failure == t('ui_load_failed') ? t('home_load_failed') : failure}
      action={{ label: t('ui_retry'), onPress: refresh }} />}
  </>
  return <HomeFeed key={account} componentId={componentId} selected={selected} header={header} sections={history.length
    ? [...sections, { id: 'recent_playlists', title: t('home_recent_playlists'), playlists: history }] : sections}
    refreshing={refreshing} onRefresh={refresh} onOpen={openPlaylist} onShowAll={showAll}
    offset={wy ? netease.state.account == account ? netease.state.scrollPosition : 0 : platform.cache.offset}
    saveOffset={wy ? setRecommendHomeScrollPosition : offset => { platform.cache.offset = offset }} />
}

let lastProvider: Provider = 'netease'
export default function Recommend() {
  const [provider, setProvider] = useState(lastProvider)
  const theme = useTheme()
  const { home } = useComponentIds()
  return <View style={{ flex: 1, backgroundColor: theme['c-bg'] }}>
    <AccountHeader value={provider} onChange={next => { lastProvider = next; setProvider(next) }} />
    {home && <HomePage key={provider} provider={provider} componentId={home} />}
  </View>
}

const styles = StyleSheet.create({
  login: { margin: space.gutter, marginTop: space.small, padding: space.gutter, borderRadius: radius.card, gap: space.medium },
  loginText: { flexDirection: 'row', alignItems: 'center', gap: space.medium },
  hint: { flex: 1 },
})
