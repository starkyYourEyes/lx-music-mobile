import { forwardRef } from 'react'
import Input, { type InputType } from '@/components/common/Input'
import { font, size, space } from '@/components/ui'
import { useI18n } from '@/lang'

export interface SearchInputProps {
  value: string
  onChangeText: (text: string) => void
  onSubmit: (text: string) => void
  onBlur: () => void
  onShowTips: () => void
}

export default forwardRef<InputType, SearchInputProps>(({ value, onChangeText, onSubmit, onBlur, onShowTips }, ref) => {
  const t = useI18n()
  return <Input ref={ref} value={value} size={font.title} style={{ height: size.action, paddingLeft: space.small }}
    placeholder={t('ui_search_placeholder')} accessibilityLabel={t('ui_search_placeholder')} returnKeyType="search"
    onChangeText={text => { onChangeText(text); onShowTips() }} onFocus={onShowTips} onPressIn={onShowTips}
    onBlur={onBlur} onSubmitEditing={({ nativeEvent }) => { onSubmit(nativeEvent.text) }} clearBtn={!!value} />
})
