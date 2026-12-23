import { useEffect, useRef, type ReactNode } from 'react'
import { Animated, Easing, Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { useKeyboard } from '@/utils/hooks'
import { useModalInset } from '@/utils/hooks/useModalInset'
import { BehindBars } from './BehindBars'
import { PullView, usePullDown } from './PullDown'
import Text from './Text'
import { font, radius, size, space } from './tokens'

interface Props {
  onClose: () => void
  title?: string
  /** Icon buttons next to the title. */
  actions?: ReactNode
  /** Stays above the content. */
  header?: ReactNode
  /** Share of the window height. Without it the sheet is as high as its content. */
  height?: number
  /** Only the heading can be pulled down to close: someone who scrolls back up must not lose what they have typed. */
  form?: boolean
  children: ReactNode
}

/** The one bottom panel of the app: menus, the queue, player options. */
export function Sheet({ onClose, title, actions, header, height, form, children }: Props) {
  const theme = useTheme()
  const t = useI18n()
  const window = useWindowDimensions()
  const { inset, onLayout } = useModalInset()
  const { keyboardHeight } = useKeyboard()
  const offset = useRef(new Animated.Value(Math.min(window.height * 0.5, 360))).current
  const pull = usePullDown(offset, onClose)
  useEffect(() => {
    Animated.timing(offset, { toValue: 0, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start()
  }, [offset])
  const panel = [styles.panel, { backgroundColor: theme['c-surface-1'], paddingBottom: inset + keyboardHeight, transform: [{ translateY: offset }] },
    height ? { height: window.height * height } : { maxHeight: window.height * 0.9 }]
  const heading = <>
    <View style={styles.grip}><View style={[styles.handle, { backgroundColor: theme['c-text-sub'] }]} /></View>
    {title ? <View style={styles.header}>
      <Text accessibilityRole="header" numberOfLines={1} size={font.sectionTitle} color={theme['c-text']} style={styles.title}>{title}</Text>
      {actions}
    </View> : null}
    {header}
  </>
  return <Modal visible transparent hardwareAccelerated statusBarTranslucent animationType="fade" onRequestClose={onClose}>
    <View style={styles.overlay} onLayout={onLayout}>
      <BehindBars />
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: theme['c-scrim'] }]} accessibilityRole="button" accessibilityLabel={t('close')} onPress={onClose} />
      {form
        ? <Animated.View style={panel}><PullView {...pull}>{heading}</PullView>{children}</Animated.View>
        : <PullView {...pull} style={panel}>{heading}{children}</PullView>}
    </View>
  </Modal>
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  panel: { width: '100%', maxWidth: 560, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, overflow: 'hidden' },
  grip: { height: 20, alignItems: 'center', justifyContent: 'center' },
  header: { minHeight: size.touch, flexDirection: 'row', alignItems: 'center', paddingLeft: space.gutter, paddingRight: space.gutter - (size.touch - size.icon) / 2 },
  title: { flex: 1, fontWeight: font.bold },
  handle: { width: size.touch - 8, height: 4, borderRadius: radius.pill, opacity: 0.45 },
})
