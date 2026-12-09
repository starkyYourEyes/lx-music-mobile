import { memo } from 'react'
import { StyleSheet, View } from 'react-native'
import { IconButton, SettingRow } from '@/components/ui'
import { useI18n } from '@/lang'
import { tipDialog } from '@/utils/tools'

interface Props {
  check: boolean
  label: string
  description?: string
  onChange: (checked: boolean) => void
  disabled?: boolean
  helpDesc?: string
}

export default memo(({ check, label, description, disabled, helpDesc, onChange }: Props) => {
  const t = useI18n()
  const row = <SettingRow title={label} description={description} disabled={disabled}
    control={{ type: 'switch', value: check, onChange }} />
  if (!helpDesc) return row

  return <View style={styles.container}>
    <View style={styles.row}>{row}</View>
    <IconButton icon="help" accessibilityLabel={t('setting_option_help', { name: label })}
      onPress={() => { void tipDialog({ title: label, message: helpDesc, btnText: t('understand') }) }} />
  </View>
})

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center' },
  row: { flex: 1 },
})
