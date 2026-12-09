import { updateSetting } from '@/core/common'
import { addListMusics, createUserList } from '@/core/list'
import { getAudioCacheSongId } from '@/core/music/audioCacheKey'
import { audioCachePolicy, shouldWriteAudioCache } from '@/core/music/audioCachePolicy'
import { audioCache } from '@/plugins/player/audioCache'
import { getData, removeData, saveDataMultiple } from '@/plugins/storage'
import listState from '@/store/list/state'
import settingState from '@/store/setting/state'
import { copyFile, hash, readDir, rename, stat, temporaryDirectoryPath, unlink, type FileType } from '@/utils/fs'
import { buildLocalMusicInfoByFilePath } from '@/utils/music'
import { toast } from '@/utils/tools'

const fitFileName = (stem: string, ending: string) => {
  let bytes = Buffer.byteLength(ending)
  let result = ''
  for (const ch of stem) {
    bytes += Buffer.byteLength(ch)
    if (bytes > 200) break
    result += ch
  }
  return (result.replace(/[. ]+$/, '') || '_') + ending
}

export const buildArchiveFileName = (musicInfo: LX.Music.MusicInfoOnline, template: string, ext: string): string => {
  const stem = template.replace(/歌名|歌手/g, key => key == '歌名' ? musicInfo.name : musicInfo.singer)
    .replace(/[\\/:*?"<>|]/g, '_').trim()
  return fitFileName(stem, '.' + ext)
}

export const fallbackExtForQuality = (quality: LX.Quality): 'flac' | 'mp3' =>
  quality == 'flac' || quality == 'flac24bit' ? 'flac' : 'mp3'

export const resolveArchiveName = (existing: { name: string, sameContent: boolean } | null, name: string, nextIndex: number):
{ action: 'skip' } | { action: 'write', name: string } => {
  if (!existing) return { action: 'write', name }
  if (existing.sameContent) return { action: 'skip' }
  const dot = name.lastIndexOf('.')
  return { action: 'write', name: fitFileName(name.slice(0, dot), ` (${nextIndex})${name.slice(dot)}`) }
}

interface ArchiveEntry {
  key: string
  musicInfo: LX.Music.MusicInfoOnline
  quality: LX.Quality
}
type ArchiveResult = 'archived' | 'skipped' | 'not-complete' | 'disabled' | 'folder-unavailable'
const archiveDir = () => settingState.setting['player.audioCache.enable'] && settingState.setting['player.audioCache.autoArchive']
  ? settingState.setting['player.audioCache.archiveDir'] : ''

class ArchiveFolderUnavailable extends Error {}
const accessFolder = async<T>(operation: Promise<T>) => {
  try {
    return await operation
  } catch (error) {
    throw new ArchiveFolderUnavailable(String(error))
  }
}
const listFiles = async(dir: string) => accessFolder(readDir(dir))

// cp and rename both return without the new SAF URI. Only delete our private
// staging name, even if the provider appends its default binary extension.
const findStagingFile = (files: FileType[], stagingName: string) =>
  files.find(file => file.isFile && (file.name == stagingName || file.name == stagingName + '.bin'))

const cleanPendingCopy = async(dir: string) => {
  const pendingKey = 'audioArchivePending:' + dir
  const name = await getData<string>(pendingKey)
  if (!name) return
  const file = findStagingFile(await listFiles(dir), name)
  if (file) {
    await accessFolder(unlink(file.path))
    // The Android wrapper discards DocumentFile.delete()'s return value.
    if (findStagingFile(await listFiles(dir), name)) throw new ArchiveFolderUnavailable('Could not remove partial archive')
  }
  await removeData(pendingKey)
}

const copyToArchive = async(dir: string, temp: string, bytes: number, baseName: string, stagingName: string) => {
  const files = await listFiles(dir)
  const tempHash = await hash(temp, 'sha256')
  const sameContent = async(file: FileType) => {
    if (!file.isFile || (file.size > 0 && file.size != bytes)) return false
    return tempHash == await accessFolder(hash(file.path, 'sha256'))
  }

  const byName = new Map(files.map(file => [file.name.toLowerCase(), file]))
  let name = baseName
  for (let index = 2; ; index++) {
    const file = byName.get(name.toLowerCase())
    if (!file) break
    const next = resolveArchiveName({ name: file.name, sameContent: await sameContent(file) }, baseName, index)
    if (next.action == 'skip') return { file, copied: false }
    name = next.name
  }

  // Save the cleanup name first: access can be revoked after Android creates the document.
  const pendingKey = 'audioArchivePending:' + dir
  await saveDataMultiple([[pendingKey, stagingName]], true)
  try {
    await accessFolder(copyFile(temp, `${dir}/${stagingName}`))
    const beforeRename = await listFiles(dir)
    const staging = findStagingFile(beforeRename, stagingName)
    if (!staging || !await sameContent(staging)) throw new Error('Incomplete archive copy')
    if (!await accessFolder(rename(staging.path, name))) throw new ArchiveFolderUnavailable('Could not publish archive file')

    // A provider may change both ID and display name, particularly if another writer
    // claimed the requested name. Match the published bytes before recording its URI.
    const previous = new Set(beforeRename.filter(file => file.path != staging.path).map(file => file.path))
    const extension = name.slice(name.lastIndexOf('.'))
    const published = (await listFiles(dir)).filter(file => !previous.has(file.path) && file.name?.endsWith(extension))
    for (const file of published) {
      if (await sameContent(file)) {
        await removeData(pendingKey)
        return { file, copied: true }
      }
    }
    throw new Error('Archived document unavailable')
  } catch (error) {
    await cleanPendingCopy(dir)
    throw error
  }
}

const addArchivedMusic = async(file: FileType, song: LX.Music.MusicInfoOnline) => {
  const local = buildLocalMusicInfoByFilePath(file)
  local.name = song.name
  local.singer = song.singer
  local.interval = song.interval
  local.meta.albumName = song.meta.albumName
  if (!listState.userList.some(list => list.id == 'archive')) {
    await createUserList(listState.userList.length, [{ id: 'archive', name: global.i18n.t('list_archive'), locationUpdateTime: null }])
  }
  await addListMusics('archive', [local], settingState.setting['list.addMusicLocationType'])
}

const archive = async({ key, musicInfo, quality }: ArchiveEntry, dir: string): Promise<ArchiveResult> => {
  if (dir != archiveDir() || !await shouldWriteAudioCache(musicInfo, audioCachePolicy)) return 'disabled'
  const recordKey = `audioArchive:${musicInfo.source}_${getAudioCacheSongId(musicInfo)}_${quality}`
  if (await getData(recordKey)) return 'skipped'
  if (!await audioCache.isComplete(key)) return 'not-complete'

  const stagingName = `lx-archive-${Date.now()}-${Math.random().toString(36).slice(2)}.part`
  const temp = `${temporaryDirectoryPath}/${stagingName}`
  let result
  try {
    const { ext, bytes } = await audioCache.exportToFile(key, temp)
    const name = buildArchiveFileName(musicInfo, settingState.setting['download.fileName'], ext || fallbackExtForQuality(quality))
    if (dir != archiveDir()) return 'disabled'
    try {
      const folder = await accessFolder(stat(dir))
      if (!folder.isDirectory || !folder.canRead) throw new ArchiveFolderUnavailable('Archive folder unavailable')
      await cleanPendingCopy(dir)
      result = await copyToArchive(dir, temp, bytes, name, stagingName)
    } catch (error) {
      if (!(error instanceof ArchiveFolderUnavailable)) throw error
      if (dir == archiveDir()) {
        updateSetting({ 'player.audioCache.autoArchive': false, 'player.audioCache.archiveDir': '' })
        toast(global.i18n.t('audio_archive_folder_unavailable'), 'long')
      }
      return 'folder-unavailable'
    }
  } finally {
    await unlink(temp)
  }

  // Save the receipt last. A retry after a list/storage error can reuse the complete file.
  await addArchivedMusic(result.file, musicInfo)
  await saveDataMultiple([[recordKey, { name: result.file.name, uri: result.file.path, archivedAt: Date.now() }]], true)
  return result.copied ? 'archived' : 'skipped'
}

// Serialize name allocation and first-time list creation across all departing tracks.
let pending = Promise.resolve()
const enqueue = async<T>(work: () => Promise<T>) => {
  const result = pending.then(work)
  pending = result.then(() => {}, () => {})
  return result
}
export const recoverArchiveFolder = async(dir: string) => enqueue(async() => cleanPendingCopy(dir))

export const archiveIfComplete = async(entry: ArchiveEntry): Promise<ArchiveResult> => {
  const dir = archiveDir()
  return dir ? enqueue(async() => archive(entry, dir)) : 'disabled'
}
