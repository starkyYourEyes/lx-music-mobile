import { forwardRef, memo, useCallback, useImperativeHandle, useRef, useState } from 'react'
import { ActivityIndicator, FlatList, Modal, StyleSheet, TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { EmptyState, IconButton, PillButton, font, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useI18n } from '@/lang'
import { useStatusbarHeight } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import { externalStorageDirectoryPath } from '@/utils/fs'
import { useUnmounted } from '@/utils/hooks'
import { BehindBars } from '@/components/ui/BehindBars'
import { useModalInset } from '@/utils/hooks/useModalInset'
import { toast } from '@/utils/tools'
import NewFolderDialog, { type NewFolderType } from './NewFolderDialog'
import StorageSheet from './StorageSheet'
import { parentOf, readFolder, rememberParent, type PathItem } from './files'

const PathRow = memo(({ item, onPress }: { item: PathItem, onPress: (item: PathItem) => void }) => {
  const theme = useTheme()
  const detail = [item.time ? new Date(item.time).toLocaleString() : '', item.size].filter(Boolean).join(' · ')
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={[item.name, detail].filter(Boolean).join(', ')} accessibilityState={{ disabled: item.disabled }}
    disabled={item.disabled} style={[styles.row, item.disabled && styles.disabled]} onPress={() => { onPress(item) }}>
    <Icon name={item.isDir ? 'folder' : 'file'} rawSize={size.iconLarge} color={theme[item.isDir ? 'c-text' : 'c-text-sub']} />
    <View style={styles.grow}>
      <Text numberOfLines={1} ellipsizeMode="middle" size={font.title}>{item.name}</Text>
      {detail ? <Text numberOfLines={1} size={font.caption} color={theme['c-text-sub']}>{detail}</Text> : null}
    </View>
    {item.isDir && <Icon name="chevron-right" rawSize={size.icon} color={theme['c-text-sub']} />}
  </TouchableOpacity>
})

interface ReadOptions {
  title: string
  dirOnly: boolean
  filter?: string[]
}

export interface ListType {
  show: (title: string, dir?: string, dirOnly?: boolean, filter?: string[]) => void
  hide: () => void
}

/** The built-in file chooser: a full screen page, for the files the system picker does not offer. */
export default forwardRef<ListType, { onConfirm: (path: string) => void }>(({ onConfirm }, ref) => {
  const t = useI18n()
  const theme = useTheme()
  const statusBarHeight = useStatusbarHeight()
  const { inset, onLayout } = useModalInset()
  const isUnmounted = useUnmounted()
  const [options, setOptions] = useState<ReadOptions | null>(null)
  const [path, setPath] = useState('')
  const [items, setItems] = useState<PathItem[]>([])
  const [reading, setReading] = useState(false)
  const [storageVisible, setStorageVisible] = useState(false)
  const newFolder = useRef<NewFolderType>(null)
  const busy = useRef(false)

  const read = useCallback(async(dir: string, { dirOnly, filter }: ReadOptions, refresh = false) => {
    if (busy.current) return null
    busy.current = true
    setReading(true)
    try {
      const items = await readFolder(dir, dirOnly, filter, refresh)
      if (isUnmounted.current) return null
      setItems(items)
      setPath(dir)
      return items
    } catch (err: any) {
      if (!isUnmounted.current) toast(t('folder_read_failed', { message: err.message }), 'long')
      return null
    } finally {
      busy.current = false
      if (!isUnmounted.current) setReading(false)
    }
  }, [isUnmounted, t])

  useImperativeHandle(ref, () => ({
    show(title, dir, dirOnly = false, filter) {
      const options = { title, dirOnly, filter }
      setOptions(options)
      setItems([])
      void read(dir ?? externalStorageDirectoryPath, options)
    },
    hide() { setOptions(null) },
  }), [read])

  const select = useCallback((item: PathItem) => {
    if (!options) return
    if (!item.isDir) { onConfirm(item.path); return }
    rememberParent(item.path, path)
    void read(item.path, options)
  }, [onConfirm, options, path, read])

  if (!options) return null
  const parent = parentOf(path)
  const close = () => { setOptions(null) }
  const goUp = () => { if (parent) void read(parent, options) }
  const openCreated = async(name: string) => {
    const created = (await read(path, options, true))?.find(item => item.isDir && item.name == name)
    if (created) select(created)
  }

  return <Modal visible animationType="slide" hardwareAccelerated statusBarTranslucent onRequestClose={parent ? goUp : close}>
    <View style={[styles.page, { backgroundColor: theme['c-bg'], paddingTop: statusBarHeight, paddingBottom: inset }]} onLayout={onLayout}>
      <BehindBars />
      <View style={styles.header}>
        <IconButton icon="close" accessibilityLabel={t('close')} onPress={close} />
        <View style={styles.grow}>
          <Text accessibilityRole="header" numberOfLines={1} size={font.title} style={styles.title}>{options.title}</Text>
          <Text numberOfLines={1} ellipsizeMode="head" size={font.caption} color={theme['c-text-sub']}>{path}</Text>
        </View>
        <View style={styles.actions}>
          <IconButton icon="sd-card" accessibilityLabel={t('open_storage_select_path')} onPress={() => { setStorageVisible(true) }} />
          {options.dirOnly && <IconButton icon="new-folder" accessibilityLabel={t('create_new_folder')} onPress={() => { newFolder.current?.show(path) }} />}
          {reading
            ? <ActivityIndicator accessibilityLabel={t('loading')} style={styles.busy} color={theme['c-text-sub']} />
            : <IconButton icon="available_updates" accessibilityLabel={t('ui_refresh_folder')} onPress={() => { void read(path, options, true) }} />}
        </View>
      </View>
      {parent != null && <TouchableOpacity accessibilityRole="button" style={[styles.row, styles.parent]} onPress={goUp}>
        <Icon name="chevron-up" rawSize={size.iconLarge} color={theme['c-text-sub']} />
        <Text size={font.title} color={theme['c-text-sub']}>{t('parent_dir_name')}</Text>
      </TouchableOpacity>}
      <FlatList key={path} data={items} keyExtractor={item => item.path} style={styles.list} keyboardShouldPersistTaps="always"
        getItemLayout={(_, index) => ({ length: size.row, offset: size.row * index, index })} initialNumToRender={14} windowSize={9}
        ListEmptyComponent={reading ? null : <EmptyState icon="folder" title={t(options.dirOnly ? 'folder_empty' : 'folder_no_match')} />}
        renderItem={({ item }) => <PathRow item={item} onPress={select} />} />
      {options.dirOnly && <View style={styles.footer}>
        <PillButton primary disabled={!path || reading} label={t('folder_choose')} onPress={() => { onConfirm(path) }} />
      </View>}
      <NewFolderDialog ref={newFolder} onCreated={name => { void openCreated(name) }} />
      {storageVisible && <StorageSheet onOpen={dir => { void read(dir, options) }} onClose={() => { setStorageVisible(false) }} />}
    </View>
  </Modal>
})

const styles = StyleSheet.create({
  page: { flex: 1 },
  header: { height: size.header, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.small, gap: space.tiny },
  title: { fontWeight: font.bold },
  actions: { flexDirection: 'row' },
  busy: { width: size.touch, height: size.touch },
  grow: { flex: 1, minWidth: 0 },
  row: { height: size.row, flexDirection: 'row', alignItems: 'center', gap: space.gutter, paddingHorizontal: space.gutter },
  parent: { height: size.action },
  disabled: { opacity: 0.4 },
  list: { flex: 1 },
  footer: { paddingHorizontal: space.gutter, paddingVertical: space.medium },
})
