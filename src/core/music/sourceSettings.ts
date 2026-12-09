export interface SourceSettings {
  'common.apiSource': string
  'common.apiSourceByPlatform': Partial<Record<LX.OnlineSource, string>>
  'player.fallbackSources': string[]
  'player.disabledFallbackSources': string[]
}
export const sourcePlatforms: LX.OnlineSource[] = ['kw', 'kg', 'tx', 'wy', 'mg']

export const remapSourceSettingIds = (setting: Partial<SourceSettings>, idMap: Record<string, string>): Partial<LX.AppSetting> => {
  const patch: Partial<SourceSettings> = {}
  const remap = (id: string) => Object.hasOwn(idMap, id) ? idMap[id] : id
  const primary = setting['common.apiSource']
  if (primary && remap(primary) != primary) patch['common.apiSource'] = remap(primary)
  const platforms = setting['common.apiSourceByPlatform']
  if (platforms) {
    for (const platform of sourcePlatforms) {
      const id = platforms[platform]
      if (!id || remap(id) == id) continue
      patch['common.apiSourceByPlatform'] ??= { ...platforms }
      patch['common.apiSourceByPlatform'][platform] = remap(id)
    }
  }
  for (const key of ['player.fallbackSources', 'player.disabledFallbackSources'] as const) {
    const ids = setting[key]
    if (ids?.some(id => remap(id) != id)) patch[key] = ids.map(remap)
  }
  return patch
}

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
