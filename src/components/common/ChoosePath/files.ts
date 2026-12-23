import { sizeFormate } from '@/utils'
import { externalStorageDirectoryPath, readDir } from '@/utils/fs'

export interface PathItem {
  name: string
  path: string
  isDir: boolean
  time?: number
  size?: string
  disabled?: boolean
}

type DirEntry = Awaited<ReturnType<typeof readDir>>[number]

/** Folders first, both in the order of their names. While a folder is asked for, files stay visible but cannot be chosen. */
export const toPathItems = (entries: Array<Pick<DirEntry, 'name' | 'path' | 'isFile' | 'isDirectory' | 'lastModified' | 'size'>>, dirOnly: boolean, filter?: string[]): PathItem[] => {
  const wanted = filter?.length ? new RegExp(`\\.(${filter.join('|')})$`, 'i') : null
  const key = (item: PathItem) => (item.isDir ? '0' : '1') + item.name.toLowerCase()
  return entries.filter(entry => !wanted || !entry.isFile || wanted.test(entry.name)).map(({ name, path, isFile, isDirectory, lastModified, size }) => ({
    name,
    path,
    isDir: isDirectory,
    time: lastModified,
    size: isDirectory ? undefined : sizeFormate(size ?? 0),
    disabled: dirOnly && isFile,
  })).sort((a, b) => key(a) < key(b) ? -1 : 1)
}

const caches = new Map<string, PathItem[]>()

export const readFolder = async(path: string, dirOnly: boolean, filter?: string[], refresh = false) => {
  const cacheKey = [path, dirOnly, filter].join('_')
  const cached = caches.get(cacheKey)
  if (cached && !refresh) return cached
  const items = toPathItems(await readDir(path), dirOnly, filter)
  caches.set(cacheKey, items)
  return items
}

const parents = new Map<string, string>()

/** Remembers the way down: the address of a folder from the system picker does not contain its parent. */
export const rememberParent = (path: string, parent: string) => {
  if (path != parent && path.startsWith(parent)) parents.set(path, parent)
}

export const parentOf = (path: string, root: string = externalStorageDirectoryPath) =>
  parents.get(path) ?? (path.startsWith(root + '/') ? path.slice(0, path.lastIndexOf('/')) : undefined)
