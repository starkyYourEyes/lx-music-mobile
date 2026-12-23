import { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'
import DialogActions from '@/components/common/DialogActions'
import Text from '@/components/ui/Text'
import { ToggleSwitch } from '@/components/ui/ToggleSwitch'
import { font, radius, size, space } from '@/components/ui/tokens'
import { setSyncModeComponentId } from '@/core/sync'
import { useI18n } from '@/lang'
import syncState from '@/store/sync/state'
import { useTheme } from '@/store/theme/hook'
import ModalContent from './ModalContent'

type Mode = LX.Sync.Dislike.SyncMode
type Type = keyof LX.Sync.ModeTypes

const modes: Array<Exclude<Mode, 'cancel'>> = ['merge_local_remote', 'merge_remote_local', 'overwrite_local_remote', 'overwrite_remote_local']

/** The answer for the server. Only playlists can be replaced as a whole. */
export const syncModeAnswer = (type: Type, mode: Mode, full: boolean): LX.Sync.ModeType => type == 'list'
  ? { type, mode: full && (mode == 'overwrite_local_remote' || mode == 'overwrite_remote_local') ? `${mode}_full` : mode }
  : { type, mode }

function SyncModes({ type }: { type: Type }) {
  const t = useI18n()
  const theme = useTheme()
  const [mode, setMode] = useState<typeof modes[number]>('merge_local_remote')
  const [full, setFull] = useState(false)
  const answer = (mode: Mode) => { global.app_event.selectSyncMode(syncModeAnswer(type, mode, full)) }
  const overwrite = mode.startsWith('overwrite')

  const describe = (mode: typeof modes[number]) => {
    const local = mode.endsWith('local_remote')
    const sides = { side: t(local ? 'sync__side_local' : 'sync__side_remote'), other: t(local ? 'sync__side_remote' : 'sync__side_local') }
    if (mode.startsWith('merge')) return t(type == 'list' ? 'sync__list_merge_tip' : 'sync__dislike_merge_tip', sides)
    return t(type != 'list' ? 'sync__dislike_overwrite_tip' : full ? 'sync__list_overwrite_full_tip' : 'sync__list_overwrite_tip', sides)
  }

  return <ModalContent title={t(type == 'list' ? 'sync__list_mode_title' : 'sync__dislike_mode_title')} onBack={() => { answer('cancel') }}>
    <Text size={font.secondary} color={theme['c-text-sub']} style={styles.tip}>{t('sync__mode_tip', { name: syncState.serverName })}</Text>
    <ScrollView style={styles.scroll} contentContainerStyle={styles.list} persistentScrollbar>
      {modes.map(id => {
        const selected = id == mode
        return <TouchableOpacity key={id} accessibilityRole="radio" accessibilityState={{ selected }} style={[styles.option, { backgroundColor: theme[selected ? 'c-surface-2' : 'c-surface-1'] }]}
          onPress={() => { setMode(id) }}>
          <View style={[styles.radio, { borderColor: theme[selected ? 'c-accent' : 'c-text-sub'] }]}>
            {selected && <View style={[styles.dot, { backgroundColor: theme['c-accent'] }]} />}
          </View>
          <View style={styles.text}>
            <Text size={font.title - 1} style={styles.label}>{t(`sync__mode_${id}`)}</Text>
            <Text size={font.secondary} color={theme['c-text-sub']}>{describe(id)}</Text>
          </View>
        </TouchableOpacity>
      })}
      {type == 'list' && overwrite && <View style={styles.full}>
        <Text size={font.title - 1} style={styles.text}>{t('sync__mode_overwrite')}</Text>
        <ToggleSwitch accessibilityLabel={t('sync__mode_overwrite')} value={full} onValueChange={setFull} />
      </View>}
    </ScrollView>
    <DialogActions actions={[
      { label: t('sync__mode_cancel'), onPress: () => { answer('cancel') } },
      { label: t('sync__mode_start'), primary: true, danger: overwrite, onPress: () => { answer(mode) } },
    ]} />
  </ModalContent>
}

export default function SyncModeModal({ componentId }: { componentId: string }) {
  useEffect(() => {
    setSyncModeComponentId(componentId)
  }, [componentId])
  return syncState.type ? <SyncModes type={syncState.type} /> : null
}

const styles = StyleSheet.create({
  tip: { paddingHorizontal: space.panel, paddingBottom: space.small },
  scroll: { flexGrow: 0, flexShrink: 1 },
  list: { paddingHorizontal: space.small },
  option: { flexDirection: 'row', gap: space.medium, padding: space.medium, borderRadius: radius.card },
  radio: { width: 20, height: 20, marginTop: 1, borderRadius: radius.pill, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: radius.pill },
  text: { flex: 1, gap: 2 },
  label: { fontWeight: font.medium },
  full: { minHeight: size.touch, flexDirection: 'row', alignItems: 'center', gap: space.medium, paddingHorizontal: space.medium },
})
