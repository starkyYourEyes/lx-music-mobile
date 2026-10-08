import { useUserApiList } from '@/store/userApi'
import apiSourceInfo from '@/utils/musicSdk/api-source-info'

export const useSources = () => {
  const scripts = useUserApiList()
  return [
    ...apiSourceInfo.filter(source => !source.disabled).map(source => ({ id: source.id, name: source.name, platforms: Object.keys(source.supportQualitys), builtin: true })),
    ...scripts.map(source => ({ id: source.id, name: source.name, platforms: null, builtin: false })),
  ]
}
