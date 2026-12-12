import { compareVer } from '@/utils'
import type { Message } from '@/lang'
import type { InitState } from '@/store/version/state'

type MessageKey = keyof Message
type VersionStateInfo = InitState['versionInfo']

export const RECHECK_INTERVAL_MS = 6 * 60 * 60 * 1000

export const shouldAutoPrompt = ({ currentVersion, newVersion, ignoreVersion, dialogVisible }: {
  currentVersion: string
  newVersion: string | null
  ignoreVersion: string | null
  dialogVisible: boolean
}) => {
  if (dialogVisible || newVersion == null) return false
  if (compareVer(currentVersion, newVersion) >= 0) return false
  return newVersion != ignoreVersion
}

export const shouldRecheckOnForeground = ({ lastAutoCheckAt, now, status }: {
  lastAutoCheckAt: number | null
  now: number
  status: LX.UpdateStatus
}) => {
  // The launch check sets lastAutoCheckAt; before it runs there is nothing to repeat.
  if (lastAutoCheckAt == null) return false
  if (status == 'downloading' || status == 'downloaded' || status == 'checking') return false
  return now - lastAutoCheckAt >= RECHECK_INTERVAL_MS
}

export const getChangelogSections = (currentVersion: string, info: {
  version: string
  desc: string
  history?: Array<{ version: string, desc: string }>
}) => {
  const newer = (info.history ?? [])
    .filter(entry => entry.version != info.version && compareVer(currentVersion, entry.version) < 0)
    .sort((a, b) => compareVer(b.version, a.version))
  return [{ version: info.version, desc: info.desc }, ...newer.map(({ version, desc }) => ({ version, desc }))]
}

export type VersionActionId = 'ignore' | 'unignore' | 'later' | 'update' | 'background' | 'downloading' | 'install' | 'retry_download' | 'retry_check' | 'close'

export interface VersionDialogView {
  title: MessageKey
  tip: MessageKey | null
  showChangelog: boolean
  showProgress: boolean
  actions: Array<{ id: VersionActionId, label: MessageKey, primary?: boolean, disabled?: boolean }>
}

const ACTION_LABELS: Record<VersionActionId, MessageKey> = {
  ignore: 'version_btn_ignore',
  unignore: 'version_btn_ignore_cancel',
  later: 'version_btn_later',
  update: 'version_btn_new',
  background: 'version_btn_min',
  downloading: 'version_btn_downloading',
  install: 'version_btn_update',
  retry_download: 'version_btn_failed',
  retry_check: 'version_btn_failed',
  close: 'version_btn_close',
}

const action = (id: VersionActionId, options: { primary?: boolean, disabled?: boolean } = {}) => ({ id, label: ACTION_LABELS[id], ...options })

const view = (title: MessageKey, actions: VersionDialogView['actions'], options: Partial<Omit<VersionDialogView, 'title' | 'actions'>> = {}): VersionDialogView =>
  ({ title, tip: null, showChangelog: false, showProgress: false, actions, ...options })

// Order matters: a failed check also has status 'error', so isUnknown is tested before it.
export const getVersionDialogView = (info: VersionStateInfo, ignoreVersion: string | null): VersionDialogView => {
  if (info.status == 'checking') return view('version_title_checking', [action('close')])
  if (info.isUnknown) return view('version_title_unknown', [action('close'), action('retry_check', { primary: true })], { tip: 'version_tip_unknown' })
  if (info.isLatest) return view('version_title_latest', [action('close')])
  switch (info.status) {
    case 'downloading':
      return view('version_title_downloading', [action('background'), action('downloading', { primary: true, disabled: true })], { showChangelog: true, showProgress: true })
    case 'downloaded':
      return view('version_title_downloaded', [action('later'), action('install', { primary: true })], { showChangelog: true })
    case 'error':
      return view('version_title_failed', [action('later'), action('retry_download', { primary: true })], { showChangelog: true, tip: 'version_tip_failed' })
    default: {
      const ignored = info.newVersion != null && ignoreVersion == info.newVersion.version
      return view('version_title_new', [action(ignored ? 'unignore' : 'ignore'), action('later'), action('update', { primary: true })], { showChangelog: true })
    }
  }
}

export const getVersionRowText = (info: VersionStateInfo, progress: { total: number, current: number }): { key: MessageKey, values?: Record<string, string | number> } => {
  if (info.status == 'checking') return { key: 'version_row_checking' }
  if (info.isUnknown) return { key: 'version_row_check_failed' }
  if (info.isLatest) return { key: 'version_row_latest' }
  switch (info.status) {
    case 'downloading':
      return { key: 'version_row_downloading', values: { progress: progress.total ? Math.floor(progress.current / progress.total * 100) : 0 } }
    case 'downloaded':
      return { key: 'version_row_downloaded' }
    case 'error':
      return { key: 'version_row_download_failed' }
    default:
      return { key: 'version_row_new', values: { version: info.newVersion?.version ?? '' } }
  }
}
