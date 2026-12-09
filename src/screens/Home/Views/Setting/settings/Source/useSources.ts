import { useUserApiList } from '@/store/userApi'
import apiSourceInfo from '@/utils/musicSdk/api-source-info'
import { GITHUB_USER_API_REPOS, formatGitHubUserApiName, getGitHubUserApiRepo, type GitHubUserApiRepo } from '@/core/userApiSync/repos'

export type SourceGroupKey = GitHubUserApiRepo['key'] | 'other'
type SourceIdentity = Pick<LX.UserApi.UserApiInfo, 'id' | 'remote'>
interface SourceItem extends SourceIdentity {
  label: string
  builtin: boolean
  platforms: string[] | null
}

export const toSourceMenuItem = ({ id, label }: SourceItem) => ({ id, label, ellipsizeMode: 'middle' as const })

const isUnregisteredSource = ({ remote }: SourceIdentity) => !getGitHubUserApiRepo(remote?.repository)

export const countLocalUserApis = (list: readonly SourceIdentity[]) => list.filter(isUnregisteredSource).length

export const groupSourcesByRepository = <T extends SourceIdentity>(list: readonly T[]): Array<{ key: SourceGroupKey, items: T[] }> => [
  ...GITHUB_USER_API_REPOS.map(repo => ({ key: repo.key, items: list.filter(item => item.remote?.repository == repo.repository) })),
  { key: 'other', items: list.filter(isUnregisteredSource) },
]

export const resolvePrimaryGroup = (
  currentGroup: SourceGroupKey | null, primaryId: string, groups: ReturnType<typeof groupSourcesByRepository>,
): SourceGroupKey => currentGroup ?? groups.find(group => group.items.some(item => item.id == primaryId))?.key ?? 'other'

export const getDefaultExpandedGroups = (groups: ReturnType<typeof groupSourcesByRepository>, primaryId: string): SourceGroupKey[] => [
  resolvePrimaryGroup(null, primaryId, groups),
]

type ManagementRow =
  | { id: string, type: 'group', key: SourceGroupKey, count: number, expanded: boolean }
  | { id: string, type: 'empty', key: SourceGroupKey }
  | { id: string, type: 'script', script: LX.UserApi.UserApiInfo }

export const getManagementRows = (
  groups: Array<{ key: SourceGroupKey, items: LX.UserApi.UserApiInfo[] }>, expandedGroups: SourceGroupKey[],
): ManagementRow[] => groups.flatMap<ManagementRow>(({ key, items }) => {
  const expanded = expandedGroups.includes(key)
  const rows: ManagementRow[] = [{ id: 'group-' + key, type: 'group', key, expanded, count: items.length }]
  if (expanded) {
    if (!items.length) rows.push({ id: 'empty-' + key, type: 'empty', key })
    for (const script of items) rows.push({ id: 'script-' + script.id, type: 'script', script })
  }
  return rows
})

export const getFallbackPickerItems = (sources: SourceItem[], existing: string[], query: string, selected: string[]) => {
  const configured = new Set(existing)
  const checked = new Set(selected)
  const available = sources.filter(item => !configured.has(item.id))
  const words = query.toLowerCase().trim().split(/\s+/)
  return {
    visible: available.filter(item => words.every(word => item.label.toLowerCase().includes(word))),
    selectedIds: available.filter(item => checked.has(item.id)).map(item => item.id),
  }
}

export const getFallbackEdit = (
  setting: Pick<LX.AppSetting, 'player.fallbackSources' | 'player.disabledFallbackSources'>, id: string, action: string,
): Partial<LX.AppSetting> | null => {
  const order = setting['player.fallbackSources']
  const index = order.indexOf(id)
  if (index < 0) return null
  if (action === 'remove') {
    return {
      'player.fallbackSources': order.filter(item => item !== id),
      'player.disabledFallbackSources': setting['player.disabledFallbackSources'].filter(item => item !== id),
    }
  }
  if (action !== 'up' && action !== 'down') return null
  const destination = index + (action === 'up' ? -1 : 1)
  if (destination < 0 || destination >= order.length) return null
  const next = [...order]
  next[index] = order[destination]
  next[destination] = id
  return { 'player.fallbackSources': next }
}

export const useSources = (): SourceItem[] => {
  const scripts = useUserApiList()
  return [
    ...apiSourceInfo.filter(source => !source.disabled).map(source => ({
      id: source.id, label: formatGitHubUserApiName(source.name), platforms: Object.keys(source.supportQualitys), builtin: true,
    })),
    ...scripts.map(source => ({
      id: source.id, label: formatGitHubUserApiName(source.name, source.remote), remote: source.remote, platforms: null, builtin: false,
    })),
  ]
}
