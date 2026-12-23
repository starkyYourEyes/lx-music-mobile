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
}

export interface DialogType {
  setVisible: (visible: boolean) => void
}

/** A short question or a single field. Lists and forms belong on a `Sheet`. */
export default forwardRef<DialogType, DialogProps>(({
  onHide,
  keyHide = true,
  bgHide = true,
  closeBtn = true,
  title = '',
  children,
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
    <Modal onHide={onHide} keyHide={keyHide} bgHide={bgHide} bgColor={theme['c-scrim']} ref={modalRef}>
      <View style={[styles.centeredView, { paddingBottom: keyboardShown ? keyboardHeight : 0 }]}>
        <View style={[styles.modalView, { backgroundColor: theme['c-surface-1'] }]} onStartShouldSetResponder={() => true}>
          {(!!title || closeBtn) && <View style={styles.header}>
            <Text style={styles.title} size={font.sectionTitle} color={theme['c-text']} accessibilityRole="header" numberOfLines={2}>{title}</Text>
            {closeBtn && <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('close')} style={styles.closeBtn}
              onPress={() => modalRef.current?.setVisible(false)}>
              <Icon name="close" color={theme['c-text-sub']} rawSize={size.icon} />
            </TouchableOpacity>}
          </View>}
          {children}
        </View>
      </View>
    </Modal>
  )
})

const styles = StyleSheet.create({
  centeredView: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: space.large },
  modalView: { width: '100%', maxWidth: 400, maxHeight: '86%', borderRadius: radius.sheet, paddingTop: space.panel, overflow: 'hidden' },
  header: { flexDirection: 'row', paddingLeft: space.panel, paddingBottom: space.small },
  title: { flex: 1, marginRight: space.panel, fontWeight: font.bold },
  // As high as the title: the room above it belongs to the touch area as well.
  closeBtn: { width: size.touch, height: size.touch, marginTop: -space.small, marginBottom: -space.small, marginRight: space.small, justifyContent: 'center', alignItems: 'center' },
})
