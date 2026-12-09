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

export const toSourceMenuItem = ({ id, label }: SourceItem) => ({ action: id, label, ellipsizeMode: 'middle' as const })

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

export const getFallbackPickerItems = (sources: SourceItem[], existing: string[], query: string, selected: string[]) => {
  const available = sources.filter(item => !existing.includes(item.id))
  const words = query.toLowerCase().trim().split(/\s+/)
  return {
    visible: available.filter(item => words.every(word => item.label.toLowerCase().includes(word))),
    selectedIds: available.filter(item => selected.includes(item.id)).map(item => item.id),
  }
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
