import { httpGet } from '@/utils/request'
import BackgroundTimer from 'react-native-background-timer'
import { downloadFile, stopDownload, temporaryDirectoryPath, unlink } from '@/utils/fs'
import { getSupportedAbis, installApk } from '@/utils/nativeModules/utils'
import { APP_PROVIDER_NAME, UPDATE_REPO } from '@/config/constant'

export type Abi = 'arm64-v8a' | 'armeabi-v7a' | 'x86_64' | 'x86' | 'universal'

export interface RemoteVersionInfo {
  version: string
  desc: string
  history: Array<{ version: string, desc: string }>
  sizes?: Partial<Record<Abi, number>>
}

// ABIs that ship a split APK. Prefer them over universal because they are about half the size.
// From versionCode 202 on, every APK of a release shares one versionCode, so either can replace the other.
const SPLIT_ABIS: Abi[] = ['arm64-v8a', 'armeabi-v7a', 'x86_64', 'x86']
const VERSION_RXP = /^\d+\.\d+\.\d+$/
const REQUEST_ATTEMPTS = 2

export const RELEASES_BASE = `https://github.com/${UPDATE_REPO}/releases`
export const VERSION_INFO_URL = `${RELEASES_BASE}/latest/download/version.json`

export const getApkFileName = (version: string, abi: Abi) => `lx-music-mobile-v${version}-${abi}.apk`

export const getApkUrl = (version: string, abi: Abi) => `${RELEASES_BASE}/download/v${version}/${getApkFileName(version, abi)}`

// Build.SUPPORTED_ABIS lists the device's ABIs in order of preference, so the first
// one we ship is the native one (x86_64 emulators also list arm64-v8a for translation).
export const pickAbi = (supported: string[]): Abi => (supported.find(abi => SPLIT_ABIS.includes(abi as Abi)) as Abi | undefined) ?? 'universal'

type VersionEntry = RemoteVersionInfo['history'][number]

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value == 'object' && value != null

const isVersionEntry = (entry: unknown): entry is VersionEntry =>
  isRecord(entry) && typeof entry.version == 'string' && VERSION_RXP.test(entry.version) && typeof entry.desc == 'string'

export const parseVersionInfo = (body: unknown): RemoteVersionInfo => {
  const info: unknown = typeof body == 'string' ? JSON.parse(body) : body
  if (!isVersionEntry(info)) throw new Error('invalid version info')
  const { history, sizes } = info as VersionEntry & { history?: unknown, sizes?: unknown }
  const result: RemoteVersionInfo = {
    version: info.version,
    desc: info.desc,
    history: Array.isArray(history)
      ? history.filter(isVersionEntry).map(({ version, desc }) => ({ version, desc }))
      : [],
  }
  if (isRecord(sizes)) {
    const validSizes: Partial<Record<Abi, number>> = {}
    for (const [abi, size] of Object.entries(sizes)) {
      if (typeof size == 'number' && Number.isFinite(size)) validSizes[abi as Abi] = size
    }
    result.sizes = validSizes
  }
  return result
}

const requestVersionInfo = async(): Promise<RemoteVersionInfo> => new Promise((resolve, reject) => {
  httpGet(VERSION_INFO_URL, { timeout: 10000 }, (err: Error | null, resp: { statusCode: number } | null, body: unknown) => {
    if (err) { reject(err); return }
    if (resp?.statusCode != 200) { reject(new Error(`version info request failed: ${resp?.statusCode}`)); return }
    try {
      resolve(parseVersionInfo(body))
    } catch (error) {
      reject(error)
    }
  })
})

export const getVersionInfo = async(): Promise<RemoteVersionInfo> => {
  let lastError: unknown
  for (let attempt = 0; attempt < REQUEST_ATTEMPTS; attempt++) {
    try {
      return await requestVersionInfo()
    } catch (error) {
      lastError = error
    }
  }
  throw lastError
}

export const getTargetAbi = async(): Promise<Abi> => pickAbi(await getSupportedAbis() as string[])

// react-native-fs drops the read timeout when it follows a redirect, and GitHub release
// downloads always redirect to a CDN, so a stalled transfer would never end on its own.
export const DOWNLOAD_STALL_MS = 45000

let runningJobId: number | null = null
let downloadedApkPath: string | null = null
let lastSavePath: string | null = null
let attempt = 0

export const downloadNewVersion = async(version: string, abi: Abi, onProgress: (total: number, current: number) => void) => {
  if (runningJobId != null) stopDownload(runningJobId)
  downloadedApkPath = null
  // A fresh file per attempt: an aborted native download may still be blocked in a read
  // and would otherwise write into the retry's file once it wakes up.
  if (lastSavePath) unlink(lastSavePath).catch(() => {})
  const savePath = `${temporaryDirectoryPath}/lx-music-mobile-${++attempt}.apk`
  lastSavePath = savePath

  let stallTimer: number | null = null
  let failStalled: (error: Error) => void = () => {}
  const stalled = new Promise<never>((_resolve, reject) => { failStalled = reject })
  const watchStall = () => {
    if (stallTimer != null) BackgroundTimer.clearTimeout(stallTimer)
    stallTimer = BackgroundTimer.setTimeout(() => {
      stopDownload(jobId)
      failStalled(new Error('apk download stalled'))
    }, DOWNLOAD_STALL_MS)
  }
  const { jobId, promise } = downloadFile(getApkUrl(version, abi), savePath, {
    progressInterval: 500,
    connectionTimeout: 20000,
    readTimeout: 30000,
    begin({ contentLength }) {
      watchStall()
      onProgress(contentLength, 0)
    },
    progress({ contentLength, bytesWritten }) {
      watchStall()
      onProgress(contentLength, bytesWritten)
    },
  })
  runningJobId = jobId
  watchStall()
  try {
    const result = await Promise.race([promise, stalled])
    // react-native-fs resolves on any HTTP status; a 404 page must not be installed.
    if (result.statusCode != 200) throw new Error(`apk download failed: ${result.statusCode}`)
    if (runningJobId == jobId) downloadedApkPath = savePath
  } finally {
    if (stallTimer != null) BackgroundTimer.clearTimeout(stallTimer)
    if (runningJobId == jobId) runningJobId = null
  }
}

export const updateApp = async() => {
  if (!downloadedApkPath) throw new Error('no downloaded apk')
  await installApk(downloadedApkPath, APP_PROVIDER_NAME)
}
