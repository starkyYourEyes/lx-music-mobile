import { AppState } from 'react-native'
import versionActions from '@/store/version/action'
import versionState from '@/store/version/state'
import { compareVer } from '@/utils'
import { getIgnoreVersion, saveIgnoreVersion } from '@/utils/data'
import { downloadNewVersion, getTargetAbi, getVersionInfo, updateApp } from '@/utils/version'
import { shouldAutoPrompt, shouldRecheckOnForeground } from '@/core/versionPolicy'
import { presentDialog } from '@/navigation/dialogHost'

let runningCheck: Promise<void> | null = null
let lastAutoCheckAt: number | null = null
let autoCheckStarted = false

const isDownloadInProgressOrDone = () => {
  const status = versionState.versionInfo.status
  return status == 'downloading' || status == 'downloaded'
}

const presentVersionDialog = () => {
  if (versionState.showModal) return
  versionActions.setVisibleModal(true)
  // Home hosts the dialogs; before it mounts there is nothing to show the dialog in.
  if (presentDialog({ type: 'version', onClosed: hideModal }) == null) versionActions.setVisibleModal(false)
}

const runCheck = async() => {
  versionActions.setVersionInfo({ status: 'checking' })
  versionActions.setIgnoreVersion(await getIgnoreVersion())
  try {
    const info = await getVersionInfo()
    const abi = await getTargetAbi()
    versionActions.setVersionInfo({
      newVersion: info,
      isLatest: compareVer(versionState.versionInfo.version, info.version) >= 0,
      isUnknown: false,
      status: 'idle',
      apkSize: info.sizes?.[abi] ?? null,
    })
  } catch {
    versionActions.setVersionInfo({ newVersion: null, isLatest: false, isUnknown: true, status: 'error', apkSize: null })
  }
}

/**
 * Fetch the latest release info. Concurrent calls share one request.
 * An automatic check opens the dialog only for a new, not ignored version and never reports failures.
 */
export const checkUpdate = async(manual = false) => {
  if (isDownloadInProgressOrDone()) return
  runningCheck ??= runCheck().finally(() => { runningCheck = null })
  await runningCheck
  if (manual) return
  if (shouldAutoPrompt({
    currentVersion: versionState.versionInfo.version,
    newVersion: versionState.versionInfo.newVersion?.version ?? null,
    ignoreVersion: versionState.ignoreVersion,
    dialogVisible: versionState.showModal,
  })) presentVersionDialog()
}

/** Settings row: open the dialog and check again, since the app process can stay alive for days. */
export const showModal = () => {
  presentVersionDialog()
  if (!isDownloadInProgressOrDone()) void checkUpdate(true)
}

export const hideModal = () => {
  versionActions.setVisibleModal(false)
}

export const installUpdate = async() => {
  try {
    await updateApp()
  } catch {
    versionActions.setVersionInfo({ status: 'error' })
  }
}

export const downloadUpdate = async() => {
  const newVersion = versionState.versionInfo.newVersion
  if (!newVersion || versionState.versionInfo.status == 'downloading') return
  versionActions.setVersionInfo({ status: 'downloading' })
  versionActions.setProgress({ total: 0, current: 0 })
  try {
    await downloadNewVersion(newVersion.version, await getTargetAbi(), (total, current) => {
      versionActions.setProgress({ total, current })
    })
  } catch {
    versionActions.setVersionInfo({ status: 'error' })
    return
  }
  versionActions.setVersionInfo({ status: 'downloaded' })
  // Android 10+ blocks the installer while the app is in the background, so make sure
  // the 安装 button is waiting when the user comes back after 后台下载.
  presentVersionDialog()
  await installUpdate()
}

export const setIgnoreVersion = (version: string | null) => {
  versionActions.setIgnoreVersion(version)
  saveIgnoreVersion(version)
}

/** Check once at launch, then again whenever the app returns to the foreground after the recheck interval. */
export const initAutoUpdateCheck = () => {
  if (autoCheckStarted) return
  autoCheckStarted = true
  lastAutoCheckAt = Date.now()
  void checkUpdate()
  AppState.addEventListener('change', appState => {
    if (appState != 'active') return
    const now = Date.now()
    if (!shouldRecheckOnForeground({ lastAutoCheckAt, now, status: versionState.versionInfo.status })) return
    lastAutoCheckAt = now
    void checkUpdate()
  })
}
