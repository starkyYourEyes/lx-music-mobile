import { StyleSheet, View } from 'react-native'
import { IconButton, PlayButton, space } from '@/components/ui'
import { updateSetting } from '@/core/common'
import { cycleRepeat, describePlayMode, toggleShuffle, type PlayMode } from '@/core/player/playModeButtons'
import { playNext, playPrev, togglePlay } from '@/core/player/player'
import { useI18n } from '@/lang'
import { useIsPlay } from '@/store/player/hook'
import { getLastNonRandomMode } from '@/store/setting/action'
import { useSettingValue } from '@/store/setting/hook'
import settingState from '@/store/setting/state'
import { toast } from '@/utils/tools'

const repeatIcons = { all: 'list-loop', one: 'single-loop', off: 'list-order', stopAfter: 'single' }
const modeLabels = { list: 'play_list_order', listLoop: 'play_list_loop', random: 'play_list_random', singleLoop: 'play_single_loop', none: 'player_stop_after' } as const

export default function Controls() {
  const t = useI18n()
  const mode = useSettingValue('player.togglePlayMethod')
  const playing = useIsPlay()
  const { shuffle, repeat } = describePlayMode(mode)
  const select = (next: PlayMode) => {
    updateSetting({ 'player.togglePlayMethod': next })
    toast(t(modeLabels[next]))
  }
  return <View style={styles.controls}>
    <IconButton icon="list-random" selected={shuffle} accessibilityLabel={t('play_list_random')}
      onPress={() => { select(toggleShuffle(settingState.setting['player.togglePlayMethod'], getLastNonRandomMode()).mode) }} />
    <IconButton icon="prevMusic" accessibilityLabel={t('play_prev')} onPress={() => { void playPrev() }} />
    <PlayButton tone="light" playing={playing} onPress={togglePlay} />
    <IconButton icon="nextMusic" accessibilityLabel={t('play_next')} onPress={() => { void playNext() }} />
    <IconButton icon={repeatIcons[repeat]} selected={repeat != 'off'} accessibilityLabel={t('player_repeat_mode', { mode: t(modeLabels[shuffle ? 'list' : mode]) })}
      onPress={() => { select(cycleRepeat(settingState.setting['player.togglePlayMethod'])) }} />
  </View>
}

const styles = StyleSheet.create({
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: space.small },
})
