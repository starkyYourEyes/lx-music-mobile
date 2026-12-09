export type PlayMode = LX.AppSetting['player.togglePlayMethod']

export function toggleShuffle(mode: PlayMode, lastNonRandom: PlayMode | null): { mode: PlayMode, lastNonRandom: PlayMode | null } {
  if (mode == 'random') return { mode: lastNonRandom ?? 'listLoop', lastNonRandom }
  return { mode: 'random', lastNonRandom: mode }
}

const nextRepeat = { listLoop: 'singleLoop', singleLoop: 'list', list: 'none', none: 'listLoop', random: 'listLoop' } as const
const repeatState = { listLoop: 'all', singleLoop: 'one', list: 'off', none: 'stopAfter', random: 'off' } as const

export const cycleRepeat = (mode: PlayMode): PlayMode => nextRepeat[mode]
export const describePlayMode = (mode: PlayMode) => ({ shuffle: mode == 'random', repeat: repeatState[mode] })
