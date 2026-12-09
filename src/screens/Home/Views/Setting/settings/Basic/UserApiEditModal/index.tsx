import { forwardRef, useImperativeHandle, useState } from 'react'
import { Modal, StyleSheet, View } from 'react-native'
import { IconButton } from '@/components/ui/IconButton'
import { SettingRow } from '@/components/ui/SettingRow'
import Text from '@/components/ui/Text'
import { font, radius, size, space } from '@/components/ui/tokens'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { openUrl } from '@/utils/tools'
import List from './List'
import ImportBtn from './ImportBtn'

export interface UserApiEditModalType {
  show: () => void
}

export default forwardRef<UserApiEditModalType>((_, ref) => {
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const theme = useTheme()
  const t = useI18n()
  useImperativeHandle(ref, () => ({ show: () => { setVisible(true) } }))
  const close = () => { if (!busy) setVisible(false) }

  return visible ? <Modal visible animationType="slide" transparent onRequestClose={close}>
    <View style={styles.overlay}>
      <View style={[styles.sheet, { backgroundColor: theme['c-surface-1'] }]}>
        <View style={[styles.header, { borderBottomColor: theme['c-divider'] }]}>
          <Text accessibilityRole="header" size={font.pageTitle} style={styles.title} color={theme['c-text']}>{t('user_api_title')}</Text>
          <IconButton icon="close" accessibilityLabel={t('close')} disabled={busy} onPress={close} />
        </View>
        <List onBusyChange={setBusy}>
          <SettingRow title={t('user_api_readme') + 'FAQ'} description={t('user_api_note')} disabled={busy}
            control={{ type: 'link', onPress: () => { void openUrl('https://lyswhut.github.io/lx-music-doc/mobile/custom-source') } }} />
        </List>
        <ImportBtn disabled={busy} />
      </View>
    </View>
  </Modal> : null
})

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: { height: '92%', borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card, overflow: 'hidden' },
  header: { minHeight: size.header, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.gutter, borderBottomWidth: StyleSheet.hairlineWidth },
  title: { flex: 1, fontWeight: font.bold, paddingVertical: space.small },
})
