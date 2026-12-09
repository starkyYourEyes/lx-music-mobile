import { invalidateSourceRuntimes } from '@/core/sourceRuntime'
import { playbackCoordinator } from '@/core/music/playbackSession'
import { saveListeningTimeStatsNow } from '@/store/listeningTime/action'
import { hideDesktopLyric } from './desktopLyric'
import { exitApp as utilExitApp } from '@/utils/nativeModules/utils'
import { destroy as destroyPlayer } from '@/plugins/player/utils'
import { initSetting as initAppSetting } from '@/config/setting'
import { setLanguage as applyLanguage } from '@/lang/i18n'

import settingActions from '@/store/setting/action'
import settingState from '@/store/setting/state'
import commonActions from '@/store/common/action'
import commonState, { type InitState as CommonStateType } from '@/store/common/state'

import { storageDataPrefix } from '@/config/constant'
import { saveData, saveDataMultiple } from '@/plugins/storage'
import { throttle } from '@/utils/common'
import { getSelectedManagedFolder, saveFontSize, saveViewPrevState, setSelectedManagedFolder } from '@/utils/data'
import { showPactModal as handleShowPactModal } from '@/navigation'
import { hideDesktopLyricView } from '@/utils/nativeModules/lyricDesktop'
import { getPersistedUriList, selectManagedFolder } from '@/utils/fs'
import { shutdownPartyRoom } from '@/core/party'


let settingWrite = Promise.resolve()
const enqueueSettingWrite = async(write: () => Promise<void>) => {
  const result = settingWrite.then(write)
  settingWrite = result.catch(() => {})
  return result
}
const throttleSaveSetting = throttle(async() => enqueueSettingWrite(async() => saveData(storageDataPrefix.setting, settingState.setting)))

/**
 * 初始化设置
 */
export const initSetting = async() => {
  const setting = (await initAppSetting()).setting
  settingActions.updateSetting(setting)
  return setting
}

type SettingPatch = (current: LX.AppSetting) => Partial<LX.AppSetting>
// With companion rows, persist the whole batch before notifying settings listeners.
export function updateSetting(setting: Partial<LX.AppSetting>): void
export function updateSetting(setting: SettingPatch, rows: Array<[string, unknown]>): Promise<void>
export function updateSetting(setting: Partial<LX.AppSetting> | SettingPatch, rows: Array<[string, unknown]> = []) {
  if (typeof setting == 'function') {
    return enqueueSettingWrite(async() => {
      const before = settingState.setting
      const patch = setting(before)
      await saveDataMultiple([...rows, [storageDataPrefix.setting, { ...before, ...patch }]], true)
      // A normal settings edit during the write has its own queued save.
      settingActions.updateSetting(before === settingState.setting ? patch : setting(settingState.setting))
    })
  }
  settingActions.updateSetting(setting)
  throttleSaveSetting()
}

export const setLanguage = (locale: Parameters<typeof applyLanguage>[0]) => {
  updateSetting({ 'common.langId': locale })
  global.state_event.languageChanged(locale)
  requestAnimationFrame(() => {
    applyLanguage(locale)
  })
}


let isDestroying = false
export const exitApp = (reason: string) => {
  console.log('Handle Exit App, Reason: ' + reason)
  if (isDestroying) return
  isDestroying = true
  playbackCoordinator.invalidate()
  void Promise.all([
    hideDesktopLyric(),
    hideDesktopLyricView(),
    shutdownPartyRoom(),
    invalidateSourceRuntimes(),
    saveListeningTimeStatsNow(),
  ]).finally(() => {
    void destroyPlayer().finally(() => {
      isDestroying = false
      utilExitApp()
    })
  })
}

export const setFontSize = (size: number) => {
  commonActions.setFontSize(size)
  void saveFontSize(size)
}

export const setStatusbarHeight = (size: number) => {
  commonActions.setStatusbarHeight(size)
}

export const setComponentId = (name: keyof CommonStateType['componentIds'], id: string) => {
  commonActions.setComponentId(name, id)
}
export const removeComponentId = (name: string) => {
  commonActions.removeComponentId(name)
}

export const setNavActiveId = (id: Parameters<typeof commonActions.setNavActiveId>['0']) => {
  if (id == commonState.navActiveId) return
  commonActions.setNavActiveId(id)
  if (id != 'nav_setting') {
    commonActions.setLastNavActiveId(id)
    saveViewPrevState({ id })
  }
}

export const showPactModal = () => {
  handleShowPactModal()
}

export const checkStoragePermissions = async() => {
  const selectedManagedFolder = await getSelectedManagedFolder()
  if (selectedManagedFolder) return (await getPersistedUriList()).some(uri => selectedManagedFolder.startsWith(uri))
  return false
}

export const requestStoragePermission = async() => {
  const isGranted = await checkStoragePermissions()
  if (isGranted) return isGranted

  const uri = await selectManagedFolder()
  if (!uri.isDirectory) return false
  await setSelectedManagedFolder(uri.path)
  return true
}

export const setBgPic = (pic: string | null) => {
  commonActions.setBgPic(pic)
}
