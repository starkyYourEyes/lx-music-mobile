import { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { IconButton, PillButton, Sheet, TextField, font, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { getOpenStoragePath, saveOpenStoragePath } from '@/utils/data'
import { getExternalStoragePaths, getManagedFolders, removeManagedFolder, selectManagedFolder, stat } from '@/utils/fs'
import { useUnmounted } from '@/utils/hooks'
import { toast } from '@/utils/tools'

export const isStoragePath = (path: string) => path.startsWith('content://') || (path.startsWith('/') && !/[\\:*?#"<>|]/.test(path))

/** What a person can read of an address such as content://…/tree/1234-5678%3AMusic. */
export const storageLabel = (path: string) => {
  if (!path.startsWith('content://')) return path
  try {
    return decodeURIComponent(path.slice(path.lastIndexOf('/') + 1))
  } catch { return path }
}

const readableStorages = async() => {
  const paths = []
  for (const path of await getExternalStoragePaths()) {
    if (await stat(path).then(({ canRead }) => canRead).catch(() => false)) paths.push(path)
  }
  return paths
}

export default function StorageSheet({ onOpen, onClose }: { onOpen: (path: string) => void, onClose: () => void }) {
  const t = useI18n()
  const theme = useTheme()
  const isUnmounted = useUnmounted()
  const [text, setText] = useState('')
  const [storages, setStorages] = useState<string[]>([])
  const [granted, setGranted] = useState<string[]>([])

  useEffect(() => {
    const show = <T,>(request: Promise<T>, update: (value: T) => void) => { void request.then(value => { if (!isUnmounted.current) update(value) }).catch(() => {}) }
    show(readableStorages(), setStorages)
    show(getManagedFolders(), setGranted)
    show(getOpenStoragePath(), path => { setText(path ?? '') })
  }, [isUnmounted])

  const open = async(path: string) => {
    if (!isStoragePath(path)) {
      toast(t('open_storage_error_tip'), 'long')
      return
    }
    try {
      if (!(await stat(path)).canRead) throw new Error(t('folder_no_access'))
    } catch (err: any) {
      toast(t('folder_read_failed', { message: err.message }), 'long')
      return
    }
    void saveOpenStoragePath(path)
    onClose()
    onOpen(path)
  }
  const grant = () => {
    void selectManagedFolder(true).then(dir => {
      if (!dir || isUnmounted.current) return
      onClose()
      onOpen(dir.path)
    }).catch(err => { toast(t('open_storage_select_managed_folder_failed_tip', { msg: err.message })) })
  }
  const revoke = (path: string) => {
    void removeManagedFolder(path).then(getManagedFolders).then(paths => { if (!isUnmounted.current) setGranted(paths) }).catch(err => { toast(String(err.message ?? err)) })
  }

  const path = text.trim()
  const renderRow = (path: string, icon: string, onRemove?: () => void) => <View key={path} style={styles.line}>
    <TouchableOpacity accessibilityRole="button" style={styles.row} onPress={() => { void open(path) }}>
      <Icon name={icon} rawSize={size.icon} color={theme['c-text']} />
      <Text numberOfLines={1} ellipsizeMode="middle" size={font.title - 1} style={styles.grow}>{storageLabel(path)}</Text>
    </TouchableOpacity>
    {onRemove && <IconButton quiet icon="close" accessibilityLabel={t('list_remove') + ' · ' + storageLabel(path)} onPress={onRemove} />}
  </View>

  return <Sheet title={t('open_storage_select_path')} onClose={onClose}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
      <Text size={font.secondary} color={theme['c-text-sub']} style={styles.text}>{t(storages.length ? 'open_storage_title' : 'open_storage_not_found_title')}</Text>
      {storages.map(path => renderRow(path, 'sd-card'))}
      {granted.map(path => renderRow(path, 'folder', () => { revoke(path) }))}
      <View style={[styles.line, styles.field]}>
        <View style={styles.grow}><TextField value={text} onChangeText={setText} placeholder={t('open_storage_tip')} accessibilityLabel={t('metadata_edit_modal_file_path')}
          autoCapitalize="none" autoCorrect={false} returnKeyType="go" onSubmitEditing={() => { if (path) void open(path) }} /></View>
        <PillButton primary disabled={!path} label={t('open_storage_open')} onPress={() => { void open(path) }} />
      </View>
      <Text size={font.secondary} color={theme['c-text-sub']} style={styles.text}>{t('open_storage_select_path_tip')}</Text>
      <View style={styles.grant}><PillButton icon="folder" label={t('open_storage_grant')} onPress={grant} /></View>
    </ScrollView>
  </Sheet>
}

const styles = StyleSheet.create({
  body: { paddingBottom: space.large },
  text: { paddingHorizontal: space.gutter, paddingBottom: space.small },
  line: { flexDirection: 'row', alignItems: 'center', paddingRight: space.small },
  row: { flex: 1, minHeight: size.action, flexDirection: 'row', alignItems: 'center', gap: space.gutter, paddingLeft: space.gutter },
  grow: { flex: 1, minWidth: 0 },
  field: { gap: space.small, paddingLeft: space.gutter, paddingRight: space.gutter, paddingTop: space.small, paddingBottom: space.large },
  grant: { flexDirection: 'row', paddingHorizontal: space.gutter },
})
