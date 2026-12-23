import { requireNativeComponent, type ViewProps } from 'react-native'

const NativeView = requireNativeComponent<ViewProps>('LXBehindBarsView')
const style = { position: 'absolute', width: 1, height: 1 } as const

/** Belongs into every Modal: its window then reaches behind the system navigation bar. */
export const BehindBars = () => <NativeView pointerEvents="none" style={style} />

export default BehindBars
