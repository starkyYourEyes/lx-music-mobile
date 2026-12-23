import { forwardRef, useEffect, useImperativeHandle, useState } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { PillButton, SettingRow, Sheet, TextField, font, radius, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { updateSetting } from '@/core/common'
import { cancelTimeoutExit, onTimeUpdate, startTimeoutExit, stopTimeoutExit, useTimeoutExitTimeInfo } from '@/core/player/timeoutExit'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import settingState from '@/store/setting/state'
import { useTheme } from '@/store/theme/hook'
import { toast } from '@/utils/tools'

const MAX_MINUTES = 1440
const PRESETS = [10, 20, 30, 45, 60, 90]

export const formatTime = (time: number) => {
  const hours = Math.trunc(time / 3600)
  const minutes = Math.trunc(time % 3600 / 60).toString().padStart(2, '0')
  const seconds = Math.trunc(time % 60).toString().padStart(2, '0')
  return `${hours ? `${hours}:` : ''}${minutes}:${seconds}`
}

/** For the button that opens the timer; it only changes when the timer starts or ends, not every second. */
export const useTimeInfo = () => {
  const [info, setInfo] = useState({ active: false, isPlayedStop: false })
  useEffect(() => {
    return onTimeUpdate((time, isPlayedStop) => {
      const active = time >= 0
      setInfo(previous => previous.active == active && previous.isPlayedStop == isPlayedStop ? previous : { active, isPlayedStop })
    })
  }, [])
  return info
}

function Running() {
  const t = useI18n()
  const theme = useTheme()
  const { time, isPlayedStop } = useTimeoutExitTimeInfo()
  if (!isPlayedStop && time < 0) return null
  const cancel = () => {
    if (isPlayedStop) cancelTimeoutExit()
    else {
      stopTimeoutExit()
      toast(t('timeout_exit_tip_cancel'))
    }
  }
  return <View style={[styles.running, { backgroundColor: theme['c-surface-2'] }]}>
    <View style={styles.grow}>
      {isPlayedStop
        ? <Text size={font.title} color={theme['c-text']}>{t('timeout_exit_btn_wait_tip')}</Text>
        : <>
            <Text size={font.largeTitle} color={theme['c-text']} style={styles.time}>{formatTime(time)}</Text>
            <Text size={font.secondary} color={theme['c-text-sub']}>{t('timeout_exit_left')}</Text>
          </>}
    </View>
    <PillButton label={t(isPlayedStop ? 'timeout_exit_btn_wait_cancel' : 'timeout_exit_btn_cancel')} onPress={cancel} />
  </View>
}

function TimerSheet({ onClose }: { onClose: () => void }) {
  const t = useI18n()
  const theme = useTheme()
  const finishSong = useSettingValue('player.timeoutExitPlayed')
  const [text, setText] = useState(settingState.setting['player.timeoutExit'])
  const custom = parseInt(text)
  const start = (minutes: number) => {
    if (minutes > MAX_MINUTES) {
      toast(t('timeout_exit_tip_max', { num: MAX_MINUTES }))
      return
    }
    cancelTimeoutExit()
    startTimeoutExit(minutes * 60)
    updateSetting({ 'player.timeoutExit': String(minutes) })
    toast(t('timeout_exit_tip_on', { time: formatTime(minutes * 60) }))
    onClose()
  }
  return <Sheet title={t('timeout_exit_title')} onClose={onClose}>
    <View style={styles.body}>
      <Running />
      <View style={styles.presets}>
        {PRESETS.map(minutes => <TouchableOpacity key={minutes} style={[styles.preset, { backgroundColor: theme['c-surface-2'] }]}
          accessibilityRole="button" accessibilityLabel={minutes + ' ' + t('timeout_exit_min')} onPress={() => { start(minutes) }}>
          <Text size={font.sectionTitle} color={theme['c-text']} style={styles.number}>{minutes}</Text>
          <Text size={font.caption} color={theme['c-text-sub']}>{t('timeout_exit_min')}</Text>
        </TouchableOpacity>)}
      </View>
      <View style={styles.custom}>
        <View style={styles.grow}>
          <TextField value={text} onChangeText={text => { setText(text.replace(/\D/g, '')) }} placeholder={t('timeout_exit_input_tip')}
            inputMode="numeric" maxLength={4} selectTextOnFocus returnKeyType="done" onSubmitEditing={() => { if (custom > 0) start(custom) }} />
        </View>
        <PillButton primary label={t('timeout_exit_start')} disabled={!(custom > 0)} onPress={() => { start(custom) }} />
      </View>
    </View>
    <SettingRow title={t('timeout_exit_label_isPlayed')}
      control={{ type: 'switch', value: finishSong, onChange: value => { updateSetting({ 'player.timeoutExitPlayed': value }) } }} />
    <View style={styles.end} />
  </Sheet>
}

export interface TimeoutExitEditModalType {
  show: () => void
}

export default forwardRef<TimeoutExitEditModalType, {}>((props, ref) => {
  const [visible, setVisible] = useState(false)
  useImperativeHandle(ref, () => ({ show() { setVisible(true) } }), [])
  return visible ? <TimerSheet onClose={() => { setVisible(false) }} /> : null
})

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.gutter, paddingTop: space.small, paddingBottom: space.small, gap: space.medium },
  grow: { flex: 1 },
  running: { flexDirection: 'row', alignItems: 'center', gap: space.medium, borderRadius: radius.card, padding: space.gutter },
  time: { fontWeight: font.bold, fontVariant: ['tabular-nums'], includeFontPadding: false },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: space.small },
  preset: { flexGrow: 1, flexBasis: '30%', minHeight: size.row, borderRadius: radius.card, alignItems: 'center', justifyContent: 'center' },
  number: { fontWeight: font.bold, includeFontPadding: false },
  custom: { flexDirection: 'row', alignItems: 'center', gap: space.small },
  end: { height: space.small },
})
