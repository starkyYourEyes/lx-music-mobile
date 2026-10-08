export interface SourceSettings {
  'common.apiSource': string
  'common.apiSourceByPlatform': Partial<Record<LX.OnlineSource, string>>
  'player.fallbackSources': string[]
  'player.disabledFallbackSources': string[]
}
export const sourcePlatforms: LX.OnlineSource[] = ['kw', 'kg', 'tx', 'wy', 'mg']

// Omitted registry means loading, while an empty registry is authoritative.
export const normalizeSourceSettings = (setting: Partial<SourceSettings>, availableIds?: ReadonlySet<string>): SourceSettings => {
  const valid = (id: unknown): id is string => typeof id == 'string' && id.length > 0 && (!availableIds || availableIds.has(id))
  const ids = (value: unknown): string[] => Array.isArray(value) ? [...new Set(value.filter(valid))] : []
  const platformMap = setting['common.apiSourceByPlatform']
  const byPlatform: SourceSettings['common.apiSourceByPlatform'] = {}
  if (platformMap && typeof platformMap == 'object' && !Array.isArray(platformMap)) {
    for (const platform of sourcePlatforms) {
      const id = platformMap[platform]
      if (valid(id)) byPlatform[platform] = id
    }
  }
  return {
    'common.apiSource': valid(setting['common.apiSource']) ? setting['common.apiSource'] : '',
    'common.apiSourceByPlatform': byPlatform,
    'player.fallbackSources': ids(setting['player.fallbackSources']),
    'player.disabledFallbackSources': ids(setting['player.disabledFallbackSources']),
  }
}
export const getOrderedSourceIds = (setting: SourceSettings, platform: LX.OnlineSource, availableIds: ReadonlySet<string>): string[] => {
  const normalized = normalizeSourceSettings(setting, availableIds)
  return [...new Set([
    normalized['common.apiSourceByPlatform'][platform] ?? normalized['common.apiSource'],
    ...normalized['player.fallbackSources'].filter(id => !normalized['player.disabledFallbackSources'].includes(id)),
  ])].filter(Boolean)
}
