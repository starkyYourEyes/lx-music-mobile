import { builtinSources } from '@/core/music/builtinSources'

const sources: Array<{
  id: string
  name: string
  disabled: boolean
  supportQualitys: Partial<Record<LX.OnlineSource, LX.Quality[]>>
}> = builtinSources as Array<{ id: string, name: string, disabled: boolean, supportQualitys: Partial<Record<LX.OnlineSource, LX.Quality[]>> }>

export default sources
