import BackgroundTimer from 'react-native-background-timer'
import { storageDataPrefix } from '@/config/constant'
import { getData, recoverData, restoreData, saveData } from '@/plugins/storage'
import log from '@/plugins/sync/log'
import {
  createCounts, createListeningSync, getListeningSyncBackup, getSongKey, parseListeningSyncData, restoreListeningSyncData, type ListeningCounts,
} from '@/shared/listeningTime/sync'
import { saveListeningTimeStatsNow } from '@/store/listeningTime/action'
import state from '@/store/listeningTime/state'

type Stats = LX.Netease.ListeningTimeStats

export interface ListeningOverview extends Pick<Stats, 'countStartedAt' | 'totalPlayCount' | 'totalSeconds' | 'daily' | 'songs'> {
  /** 其他设备各听了多久，总数里已经算上它们 */
  devices: Array<{ name: string, seconds: number }>
}

const toCounts = (stats: Stats): ListeningCounts => {
  const counts = createCounts()
  counts.ms = stats.totalSeconds * 1000
  counts.plays = stats.totalPlayCount
  counts.since = stats.countStartedAt
  for (const [day, seconds] of Object.entries(stats.daily)) counts.days[day] = seconds * 1000
  for (const { source, id, name, singer, seconds, playCount } of Object.values(stats.songs)) {
    const song = { source: source ?? 'unknown', id, name, singer, ms: seconds * 1000, plays: playCount ?? 0 }
    counts.songs[getSongKey(song)] = song
  }
  return counts
}
const toSeconds = (ms: number) => Math.floor(ms / 1000)

/** 手机上没有 crypto.randomUUID。带上时间，随机数重复了也不会撞上 */
const createId = () => {
  const time = Date.now().toString(16).padStart(12, '0')
  const random = (length: number) => Array.from({ length }, () => Math.floor(Math.random() * 16).toString(16)).join('')
  return `${time.slice(0, 8)}-${time.slice(8)}-7${random(3)}-8${random(3)}-${random(12)}`
}

const readData = async() => parseListeningSyncData(await getData(storageDataPrefix.listeningTimeSync))

export const listeningSync = createListeningSync({
  async readLocal() {
    // 先取再存：存盘的时候统计还在继续累加，存下的只会多不会少
    const counts = toCounts(state.listeningTimeStats)
    await saveListeningTimeStatsNow()
    return counts
  },
  read: readData,
  write: async data => saveData(storageDataPrefix.listeningTimeSync, data),
  createId,
  delay(callback, ms) {
    const timer = BackgroundTimer.setTimeout(callback, ms)
    return () => { BackgroundTimer.clearTimeout(timer) }
  },
  onChange() { global.state_event.listeningTimeSyncUpdated() },
  onError(message, error) { log.r_warn(message, error) },
})

/** 所有设备的合计，没有同步过或者读不出来时为 null */
export const getListeningOverview = async(): Promise<ListeningOverview | null> => {
  const stats = state.listeningTimeStats
  const total = await listeningSync.getTotal(toCounts(stats)).catch(error => {
    log.r_error('read listening time of other devices failed:', error)
    return null
  })
  if (!total) return null
  const { counts, devices } = total
  return {
    countStartedAt: counts.since ?? stats.countStartedAt,
    totalPlayCount: counts.plays,
    totalSeconds: toSeconds(counts.ms),
    daily: Object.fromEntries(Object.entries(counts.days).map(([day, ms]) => [day, toSeconds(ms)])),
    songs: Object.fromEntries(Object.entries(counts.songs).map(([key, { source, id, name, singer, ms, plays }]) => {
      return [key, { source: source as LX.Source, id, name, singer, seconds: toSeconds(ms), playCount: plays }]
    })),
    devices: devices.map(({ name, ms }) => ({ name, seconds: toSeconds(ms) })),
  }
}

/** 完整备份里和听歌统计放在一起的同步数据，没有它，恢复以后同样的时长会再算一次 */
export const getListeningSyncDataForBackup = async() => {
  const data = await readData()
  return data && getListeningSyncBackup(data)
}

/** 写入备份的内容，里面有听歌统计时同步数据也跟着换。成功以后要重启应用，在那之前不再同步 */
export const restoreBackupRows = async(rows: Array<[string, unknown]>, backupSyncData: unknown) => {
  await listeningSync.replace(async data => {
    const stats = rows.find(([key]) => key == storageDataPrefix.listeningTimeStats)?.[1] as Stats | undefined
    const restored = stats && restoreListeningSyncData(
      { data, counts: toCounts(state.listeningTimeStats) },
      { data: parseListeningSyncData(backupSyncData), counts: toCounts(stats) },
      createId,
    )
    await restoreData(restored ? [...rows, [storageDataPrefix.listeningTimeSync, restored]] : rows)
  })
}

/** 撤销上次恢复，同样要重启应用 */
export const revertBackup = async() => { await listeningSync.replace(async() => recoverData()) }
