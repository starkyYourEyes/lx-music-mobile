import { StyleSheet, View } from 'react-native'
import { IconButton, PlayButton, radius, space } from '@/components/ui'
import { updateSetting } from '@/core/common'
import { cycleRepeat, describePlayMode, toggleShuffle, type PlayMode } from '@/core/player/playModeButtons'
import { playNext, playPrev, togglePlay } from '@/core/player/player'
import { useI18n } from '@/lang'
import { useIsPlay } from '@/store/player/hook'
import { getLastNonRandomMode } from '@/store/setting/action'
import { useSettingValue } from '@/store/setting/hook'
import settingState from '@/store/setting/state'
import { useTheme } from '@/store/theme/hook'
import { toast } from '@/utils/tools'

const repeatIcons = { all: 'list-loop', one: 'single-loop', off: 'list-order', stopAfter: 'single' }
const modeLabels = { list: 'play_list_order', listLoop: 'play_list_loop', random: 'play_list_random', singleLoop: 'play_single_loop', none: 'player_stop_after' } as const

/** Colour alone is hard to see on a cover tint, so an active mode also gets a dot. */
function Mode({ icon, label, active, onPress }: { icon: string, label: string, active: boolean, onPress: () => void }) {
  const theme = useTheme()
  return <View>
    <IconButton icon={icon} selected={active} accessibilityLabel={label} onPress={onPress} />
    {active && <View pointerEvents="none" style={[styles.dot, { backgroundColor: theme['c-accent'] }]} />}
  </View>
}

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
    <Mode icon="list-random" active={shuffle} label={t('play_list_random')}
      onPress={() => { select(toggleShuffle(settingState.setting['player.togglePlayMethod'], getLastNonRandomMode()).mode) }} />
    <IconButton large icon="prevMusic" accessibilityLabel={t('play_prev')} onPress={() => { void playPrev() }} />
    <PlayButton playing={playing} onPress={togglePlay} />
    <IconButton large icon="nextMusic" accessibilityLabel={t('play_next')} onPress={() => { void playNext() }} />
    <Mode icon={repeatIcons[repeat]} active={repeat != 'off'} label={t('player_repeat_mode', { mode: t(modeLabels[shuffle ? 'list' : mode]) })}
      onPress={() => { select(cycleRepeat(settingState.setting['player.togglePlayMethod'])) }} />
  </View>
}

const styles = StyleSheet.create({
  // The outer icons line up with the text; their touch areas reach into the margin.
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -space.medium + 1, paddingVertical: space.tiny },
  dot: { position: 'absolute', bottom: 4, alignSelf: 'center', width: 4, height: 4, borderRadius: radius.pill },
})
