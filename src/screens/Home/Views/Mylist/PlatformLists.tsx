import { useEffect, useState, useSyncExternalStore, type ReactElement } from 'react'
import { View } from 'react-native'
import { ChipBar, font, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useI18n } from '@/lang'
import { getAccountRevision, getPlatformStatus, initPlatformAccount, providers, subscribeAccounts, type Provider } from '@/core/platform'
import { cachedPlatformPlaylists, refreshPlatformPlaylists } from '@/core/platform/catalog'
import { playlistIdentity } from '@/core/platform/session'
import { platformNames } from '../../Vertical/DrawerAccount'
import { navigations } from '@/navigation'
import commonState from '@/store/common/state'
import { PlatformLogin } from '../Recommend/components/PlatformHub'
import { LibrarySectionHeading } from './LibraryHeader'
import LibraryList, { type Section } from './MyList/List'
import { sortLibraryLists } from './librarySort'
import { toast } from '@/utils/tools'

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
    })().catch(error => { if (active) setError(String(error.message ?? error)) })
      .finally(() => { if (active) setBusy(false) })
    return () => { active = false }
  }, [provider, kind, loggedIn, revision])
  return { items, busy, error, refresh: () => { setRevision(value => value + 1) } }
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
  const sections: Section[] = []
  if (loggedIn) {
    for (const [kind, catalog] of [['created', created], ['collected', collected]] as const) {
      const entries = catalog.items.filter(item => item.name.toLocaleLowerCase().includes(query)).map(item => ({
        id: playlistIdentity(item),
        name: item.name,
        kind: 'platform' as const,
        cover: item.coverUrl,
        onPress: () => {
          navigations.pushListDetailScreen(commonState.componentIds.home!, {
            kind: 'platform', provider, playlist: { id: item.sourceListId, name: item.name, img: item.coverUrl },
          })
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
    {!loggedIn && <PlatformLogin provider={provider} onDone={() => { void initPlatformAccount(provider).catch(error => { toast(String(error.message ?? error)) }) }} />}
    {[created.error, collected.error].filter(Boolean).map((error, i) => <Text key={i} size={font.secondary}>{error}</Text>)}
  </>
  return <LibraryList key={String(grid)} header={header} sections={sections} grid={grid} landscape={landscape} scrollKey={'platform:' + provider} />
}

export default function PlatformLists(props: Props) {
  const [provider, setProvider] = useState<Provider>('netease')
  const t = useI18n()
  useSyncExternalStore(subscribeAccounts, getAccountRevision)
  const status = getPlatformStatus(provider)
  useEffect(() => {
    void initPlatformAccount(provider).catch(error => { toast(String(error.message ?? error)) })
  }, [provider])
  const selector = <View style={{ paddingHorizontal: space.gutter }}>
    <ChipBar items={providers.map(({ id }) => ({ id, label: t(platformNames[id]) }))} value={provider}
      onChange={id => { if (id) setProvider(id as Provider) }} />
  </View>
  return <AccountLists key={JSON.stringify([provider, status.loggedIn, status.profile?.id])} {...props}
    provider={provider} selector={selector} loggedIn={status.loggedIn} />
}
