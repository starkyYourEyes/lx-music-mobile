import { SYNC_CODE } from '@/plugins/sync/constants'
import type { I18n } from '@/lang/i18n'

const texts: Array<[code: string, key: Parameters<I18n['t']>[0]]> = [
  [SYNC_CODE.connecting, 'sync_status_connecting'],
  [SYNC_CODE.syncing, 'sync_status_syncing'],
  [SYNC_CODE.reconnecting, 'sync_status_reconnecting'],
  [SYNC_CODE.connectTimeout, 'sync_status_reconnecting'],
  [SYNC_CODE.missingAuthCode, 'sync_status_code_needed'],
  [SYNC_CODE.authFailed, 'setting_sync_code_fail'],
  [SYNC_CODE.msgBlockedIp, 'setting_sync_code_blocked_ip'],
  [SYNC_CODE.lowServiceVersion, 'sync_status_server_old'],
  [SYNC_CODE.highServiceVersion, 'sync_status_app_old'],
  [SYNC_CODE.syncFailed, 'sync_status_failed'],
]

/** What the user reads about the connection to the sync server. The sync client reports it in English codes. */
export const syncStatusText = ({ status, message }: LX.Sync.Status, t: I18n['t']) => {
  if (!message) return t(status ? 'setting_sync_status_enabled' : 'sync_status_disabled')
  return t(texts.find(([code]) => code == message.replace(/ \(\d+\)$/, ''))?.[1] ?? 'sync_status_unreachable')
}
