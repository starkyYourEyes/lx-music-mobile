import { memo } from 'react'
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
  const help = helpDesc && <IconButton small icon="help" accessibilityLabel={t('setting_option_help', { name: label })}
    onPress={() => { void tipDialog({ title: label, message: helpDesc, btnText: t('understand') }) }} />
  return <SettingRow title={label} description={description} disabled={disabled}
    control={{ type: 'switch', value: check, onChange, help }} />
})
