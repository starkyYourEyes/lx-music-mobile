import { useImperativeHandle, forwardRef, useRef } from 'react'
import { View, TouchableOpacity, StyleSheet } from 'react-native'

import Modal, { type ModalType } from './Modal'
import { Icon } from '@/components/common/Icon'
import { useKeyboard } from '@/utils/hooks'
import { font, radius, size, space } from '@/components/ui/tokens'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import Text from '@/components/ui/Text'
export interface DialogProps {
  onHide?: () => void
  keyHide?: boolean
  bgHide?: boolean
  closeBtn?: boolean
  title?: string
  children: React.ReactNode | React.ReactNode[]
  height?: number | `${number}%`
}

export interface DialogType {
  setVisible: (visible: boolean) => void
}

export default forwardRef<DialogType, DialogProps>(({
  onHide,
  keyHide = true,
  bgHide = true,
  closeBtn = true,
  title = '',
  children,
  height,
}: DialogProps, ref) => {
  const theme = useTheme()
  const t = useI18n()
  const { keyboardShown, keyboardHeight } = useKeyboard()
  const modalRef = useRef<ModalType>(null)

  useImperativeHandle(ref, () => ({
    setVisible(visible: boolean) {
      modalRef.current?.setVisible(visible)
    },
  }))

  return (
    <Modal onHide={onHide} keyHide={keyHide} bgHide={bgHide} bgColor="rgba(0,0,0,0.45)" ref={modalRef}>
      <View style={{ ...styles.centeredView, paddingBottom: keyboardShown ? keyboardHeight : 0 }}>
        <View style={{ ...styles.modalView, height, backgroundColor: theme['c-surface-1'] }} onStartShouldSetResponder={() => true}>
          {(!!title || closeBtn) && <View style={[styles.header, { backgroundColor: theme['c-surface-2'] }]}>
            <Text style={styles.title} size={font.title} accessibilityRole="header" numberOfLines={1}>{title}</Text>
            {closeBtn && <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('close')} style={styles.closeBtn}
              onPress={() => modalRef.current?.setVisible(false)}>
              <Icon name="close" color={theme['c-text']} rawSize={size.iconSmall} />
            </TouchableOpacity>}
          </View>}
          {children}
        </View>
      </View>
    </Modal>
  )
})

const styles = StyleSheet.create({
  centeredView: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  modalView: { maxWidth: '90%', minWidth: '60%', maxHeight: '78%', borderRadius: radius.card, overflow: 'hidden', elevation: 3 },
  header: { minHeight: size.touch, flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, marginHorizontal: space.gutter, fontWeight: font.bold },
  closeBtn: { width: size.touch, height: size.touch, justifyContent: 'center', alignItems: 'center' },
})
