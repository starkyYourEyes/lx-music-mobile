import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Input from '@/components/common/Input'
import { PillButton, Sheet, font, radius, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'

export interface DislikeEditModalProps {
  rules: string
  onSave: (rules: string) => void
  onClose: () => void
}

/** One rule per line; a new line is ready below the existing ones. */
export default function DislikeEditModal({ rules, onSave, onClose }: DislikeEditModalProps) {
  const theme = useTheme()
  const t = useI18n()
  const [text, setText] = useState(rules.length ? rules + '\n' : rules)

  // Leaving by accident must not lose what was typed: then only the buttons close the panel.
  return <Sheet form height={0.85} title={t('setting__other_dislike_list')} onClose={() => { if (text.trim() == rules.trim()) onClose() }}>
    <View style={styles.content}>
      <Input value={text} onChangeText={setText} multiline textAlignVertical="top" placeholder={t('setting_dislike_list_input_tip')}
        accessibilityLabel={t('setting__other_dislike_list')} style={[styles.input, { backgroundColor: theme['c-surface-2'] }]} />
    </View>
    <Text size={font.caption} color={theme['c-text-sub']} style={styles.tip}>{t('setting_dislike_list_tips')}</Text>
    <View style={styles.footer}>
      <PillButton label={t('cancel')} onPress={onClose} />
      <PillButton primary label={t('metadata_edit_modal_confirm')} onPress={() => { onSave(text.trim()) }} />
    </View>
  </Sheet>
}

const styles = StyleSheet.create({
  content: { flex: 1, flexDirection: 'row', paddingHorizontal: space.gutter },
  input: { flex: 1, height: '100%', padding: space.medium, paddingTop: space.medium, paddingBottom: space.medium, paddingLeft: space.medium, paddingRight: space.medium, borderRadius: radius.card },
  tip: { paddingHorizontal: space.gutter, paddingTop: space.small },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', gap: space.small, paddingHorizontal: space.gutter, paddingVertical: space.medium },
})
