import { updateSetting as mergeSetting } from '@/config/setting'
import state from './state'


type PlayMode = LX.AppSetting['player.togglePlayMethod']
let lastNonRandom: PlayMode | null = null
export const getLastNonRandomMode = () => lastNonRandom

export default {
  // mergeSetting(newSetting: Partial<LX.AppSetting>) {
  //   for (const [key, value] of Object.entries(newSetting)) {
  //     // @ts-expect-error
  //     state[key] = value
  //   }
  // },
  initSetting(newSetting: LX.AppSetting) {
    state.setting = newSetting
  },
  updateSetting(newSetting: Partial<LX.AppSetting>) {
    const previousMode = state.setting['player.togglePlayMethod']
    const result = mergeSetting(newSetting)
    if (result.setting['player.togglePlayMethod'] == 'random' && previousMode != 'random') lastNonRandom = previousMode
    state.setting = result.setting
    global.state_event.configUpdated(result.updatedSettingKeys, result.updatedSetting)
  },
}

