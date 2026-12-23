import { useEffect, useState, useSyncExternalStore, type ReactElement } from 'react'
import { ChipBar, font, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useI18n } from '@/lang'
import { getAccountRevision, getPlatformStatus, initPlatformAccount, providers, subscribeAccounts, type Provider } from '@/core/platform'
import { cachedLikedSongs, cachedPlatformPlaylists, refreshPlatformPlaylists, subscribeLikedSongs } from '@/core/platform/catalog'
import { firstImageUri, imageUri } from '@/utils/imageUri'
import { playlistIdentity } from '@/core/platform/session'
import { platformNames } from '../../Vertical/DrawerAccount'
import { navigations } from '@/navigation'
import type { ListDetailParams } from '@/screens/ListDetail/model'
import commonState from '@/store/common/state'
import { useTheme } from '@/store/theme/hook'
import { PlatformLogin } from '../Recommend/components/PlatformHub'
import { LibrarySectionHeading } from './LibraryHeader'
import LibraryList, { type Section } from './MyList/List'
import { sortLibraryLists } from './librarySort'
import { isCurrentList } from '@/screens/ListDetail/playback'
import { usePlayInfo } from '@/store/player/hook'
import { errorText, loadErrorText } from '@/utils/errorText'
import { toast } from '@/utils/tools'

// 平台"我喜欢"打开和首页卡片同一个页面（每次现拉、可删除）；其他歌单仍是普通平台歌单
export const platformListTarget = (provider: Provider, item: LX.PlatformPlaylistSummary): ListDetailParams => item.liked
  ? imageUri(item.coverUrl) ? { kind: 'liked', provider, cover: imageUri(item.coverUrl) } : { kind: 'liked', provider }
  : { kind: 'platform', provider, playlist: { id: item.sourceListId, name: item.name, img: item.coverUrl } }

function useCatalog(provider: Provider, kind: LX.PlatformPlaylistKind, loggedIn: boolean) {
  const [items, setItems] = useState<LX.PlatformPlaylistSummary[]>([])
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    if (!loggedIn) return
    let active = true
    setBusy(true)
    setError('')
    void (async() => {
      const cached = await cachedPlatformPlaylists(provider, kind)
      if (!active) return
      setItems(cached)
      const latest = await refreshPlatformPlaylists(provider, kind)
      if (active) setItems(latest)
    })().catch(error => { if (active) setError(loadErrorText(error)) })
      .finally(() => { if (active) setBusy(false) })
    return () => { active = false }
  }, [provider, kind, loggedIn, revision])
  return { items, busy, error, refresh: () => { setRevision(value => value + 1) } }
}

// QQ 的"我喜欢"没有封面：和首页卡片一样用最近加入的那首歌的封面（来自已存的"我喜欢"，不请求平台）
function useLatestLikedCover(provider: Provider, loggedIn: boolean) {
  const [cover, setCover] = useState<string>()
  useEffect(() => {
    if (!loggedIn) return
    let active = true
    const load = () => {
      void cachedLikedSongs(provider).then(songs => { if (active) setCover(imageUri(songs?.[0]?.meta.picUrl)) }).catch(() => {})
    }
    load()
    const unsubscribe = subscribeLikedSongs(changed => { if (changed == provider) load() })
    return () => { active = false; unsubscribe() }
  }, [provider, loggedIn])
  return cover
}

interface Props {
  controls: ReactElement
  grid: boolean
  landscape: boolean
  sort: LX.AppSetting['list.librarySort']
  query: string
}

function AccountLists({ provider, selector, loggedIn, controls, grid, landscape, sort, query }: Props & {
  provider: Provider
  loggedIn: boolean
  selector: ReactElement
}) {
  const created = useCatalog(provider, 'created', loggedIn)
  const collected = useCatalog(provider, 'collected', loggedIn)
  const likedCover = useLatestLikedCover(provider, loggedIn)
  const { playerListId } = usePlayInfo()
  const theme = useTheme()
  const sections: Section[] = []
  if (loggedIn) {
    for (const [kind, catalog] of [['created', created], ['collected', collected]] as const) {
      const entries = catalog.items.filter(item => item.name.toLocaleLowerCase().includes(query)).map(item => ({
        id: playlistIdentity(item),
        name: item.name,
        kind: 'platform' as const,
        cover: item.liked ? firstImageUri(item.coverUrl, likedCover) : item.coverUrl,
        art: item.liked ? 'love' as const : undefined,
        current: isCurrentList(platformListTarget(provider, item), playerListId),
        onPress: () => {
          navigations.pushListDetailScreen(commonState.componentIds.home!, platformListTarget(provider, item))
        },
      }))
      sections.push({
        id: kind,
        heading: <LibrarySectionHeading label={kind == 'created' ? 'library_created' : 'library_collected'}
          count={entries.length} refresh={catalog.refresh} busy={catalog.busy} />,
        entries: sortLibraryLists(entries, sort, {}),
      })
    }
  }
  const header = <>
    {controls}{selector}
    {!loggedIn && <PlatformLogin buttonInset={space.gutter} provider={provider} onDone={() => { void initPlatformAccount(provider).catch(error => { toast(errorText(error)) }) }} />}
    {/* Without a network both lists fail for the same reason. */}
    {Array.from(new Set([created.error, collected.error])).map(error => error
      ? <Text key={error} size={font.secondary} color={theme['c-text-sub']} style={{ marginHorizontal: space.gutter, marginVertical: space.tiny }}>{error}</Text> : null)}
  </>
  return <LibraryList key={String(grid)} header={header} sections={sections} grid={grid} landscape={landscape} scrollKey={'platform:' + provider} searching={!!query} />
}

export default function PlatformLists(props: Props) {
  const [provider, setProvider] = useState<Provider>('netease')
  const t = useI18n()
  useSyncExternalStore(subscribeAccounts, getAccountRevision)
  const status = getPlatformStatus(provider)
  useEffect(() => {
    void initPlatformAccount(provider).catch(error => { toast(errorText(error)) })
  }, [provider])
  const selector = <ChipBar items={providers.map(({ id }) => ({ id, label: t(platformNames[id]) }))} value={provider}
    onChange={id => { if (id) setProvider(id as Provider) }} />
  return <AccountLists key={JSON.stringify([provider, status.loggedIn, status.profile?.id])} {...props}
    provider={provider} selector={selector} loggedIn={status.loggedIn} />
}
