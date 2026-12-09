import { action, state } from '@/store/userApi'
import { addUserApi, getUserApiSyncData as getUserApiSyncDataFromStore, removeUserApi as removeUserApiFromStore, setUserApiAllowShowUpdateAlert as setUserApiAllowShowUpdateAlertFromStore, userApiCatalogKey, userApiRepository } from '@/utils/data'
import { invalidateSourceRuntimes, loadPrimarySource } from '@/core/sourceRuntime'
import { log as writeLog } from '@/utils/log'
import settingState from '@/store/setting/state'
import { normalizeSourceSettings, remapSourceSettingIds } from '@/core/music/sourceSettings'
import { getAvailableSourceIds } from '@/core/music/sourceRegistry'
import { updateSetting } from './common'
import { createGitHubClient, buildGitHubReplacement } from '@/core/userApiSync/githubClient'
import { buildUserApiOverwrite } from '@/core/userApiSync/helpers'
import { playbackCoordinator } from '@/core/music/playbackSession'


export const setUserApi = async(apiId: string) => {
  global.lx.qualityList = {}
  global.lx.apis = {}
  setUserApiStatus(false, 'initing')

  const target = state.list.find(api => api.id === apiId)
  if (!target) throw new Error('api not found')
  const result = await loadPrimarySource(target).catch(error => {
    if (settingState.setting['common.apiSource'] == apiId) {
      setUserApiStatus(false, '音源初始化失败')
      if (!global.lx.apiInitPromise[1]) global.lx.apiInitPromise[2](false)
    }
    throw error
  })
  if (settingState.setting['common.apiSource'] != apiId) return
  global.lx.apis = result.apis
  global.lx.qualityList = result.qualitys
  setUserApiStatus(true, '')
  if (!global.lx.apiInitPromise[1]) global.lx.apiInitPromise[2](true)
  global.state_event.apiSourceUpdated(apiId)
}

export const destroyUserApi = () => {
  void invalidateSourceRuntimes()
}


export const setUserApiStatus: typeof action['setStatus'] = (status, message) => {
  action.setStatus(status, message)
}

export const setUserApiList: typeof action['setUserApiList'] = (list) => {
  action.setUserApiList(list)
  updateSetting(normalizeSourceSettings(settingState.setting, getAvailableSourceIds()))
}

export const importUserApi = async(script: string) => {
  const info = await addUserApi(script)
  action.addUserApi(info)
}

export const removeUserApi = async(ids: string[]) => {
  const activeRemoved = ids.includes(settingState.setting['common.apiSource'])
  playbackCoordinator.invalidate()
  await invalidateSourceRuntimes(ids)
  const list = await removeUserApiFromStore(ids)
  setUserApiList(list)
  if (activeRemoved) {
    const { setApiSource } = await import('./apiSource')
    setApiSource(settingState.setting['common.apiSource'])
  }
}

export const getUserApiSyncData = async() => {
  return getUserApiSyncDataFromStore()
}

type Replacement = Pick<ReturnType<typeof buildGitHubReplacement>, 'nextApis' | 'scriptsToSave'> & { idMap?: Record<string, string> }

const replaceUserApis = async(build: (existing: LX.UserApi.UserApiInfo[]) => Replacement) => {
  let idMap: Record<string, string> = {}
  let changedIds: string[] = []
  let disposal: Promise<void> | undefined
  await userApiRepository.mutate(existing => {
    const result = build(existing)
    idMap = result.idMap ?? {}
    const retained = new Set(result.nextApis.map(api => api.id))
    changedIds = [...result.scriptsToSave.map(([id]) => id), ...existing.filter(api => !retained.has(api.id)).map(api => api.id)]
    return result
  }, {
    async writeCatalog(catalog) {
      const availableIds = getAvailableSourceIds(catalog.apis)
      await updateSetting(current => normalizeSourceSettings({
        ...current,
        ...remapSourceSettingIds(current, idMap),
      }, availableIds), [[userApiCatalogKey, catalog]])
    },
    onCommitted(list) {
      // A rewritten script can keep its ID and version. Drop its declarations
      // before listeners see the new catalog, even while old files are being cleaned up.
      disposal = invalidateSourceRuntimes(changedIds).catch(error => { writeLog.error(error) })
      action.setUserApiList(list)
      playbackCoordinator.invalidate()
    },
  })
  // The durable update is complete even if the new script cannot initialize.
  try {
    await disposal
    const { setApiSource } = await import('./apiSource')
    setApiSource(settingState.setting['common.apiSource'])
  } catch (error) {
    writeLog.error(error)
  }
}

export const setUserApiSyncData = async(data: LX.Sync.UserApi.Data) => {
  await replaceUserApis(existing => buildUserApiOverwrite(existing, data))
}

export const testGitHubUserApiRepository = async(repository: string) => createGitHubClient().testRepository(repository)

export const prepareGitHubUserApiUpdate = async(repository: string) => {
  const client = createGitHubClient()
  try {
    const snapshot = await client.getSnapshot(repository)
    const items = await client.downloadSnapshot(snapshot)
    const existing = await userApiRepository.getList()
    buildGitHubReplacement(existing, items, repository)

    const commit = async() => {
      let skipped: string[] = []
      await replaceUserApis(current => {
        // The list may have changed while the preview was open.
        const result = buildGitHubReplacement(current, items, repository)
        skipped = result.skipped
        return result
      })
      return { imported: items.length - skipped.length, skipped }
    }
    let pending: ReturnType<typeof commit> | undefined
    return {
      repository,
      version: snapshot.version,
      localCount: existing.filter(api => api.remote?.repository == repository).length,
      remoteCount: snapshot.files.length,
      commit: async() => {
        pending ??= commit().catch(error => {
          pending = undefined
          throw error
        })
        return pending
      },
    }
  } catch (error: any) {
    error.existingSourcesRetained = true
    throw error
  }
}

export const setUserApiAllowShowUpdateAlert = async(id: string, enable: boolean) => {
  await setUserApiAllowShowUpdateAlertFromStore(id, enable)
  action.setUserApiAllowShowUpdateAlert(id, enable)
}

export const log = {
  r_info(...params: any[]) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    writeLog.info(...params)
  },
  r_warn(...params: any[]) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    writeLog.warn(...params)
  },
  r_error(...params: any[]) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    writeLog.error(...params)
  },
  log(...params: any[]) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    if (global.lx.isEnableUserApiLog) writeLog.info(...params)
  },
  info(...params: any[]) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    if (global.lx.isEnableUserApiLog) writeLog.info(...params)
  },
  warn(...params: any[]) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    if (global.lx.isEnableUserApiLog) writeLog.warn(...params)
  },
  error(...params: any[]) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    if (global.lx.isEnableUserApiLog) writeLog.error(...params)
  },
}
