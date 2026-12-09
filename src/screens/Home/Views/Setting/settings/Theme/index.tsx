import { memo } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import Text from '@/components/common/Text'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { useFontSize } from '@/store/common/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import SubTitle from '../../components/SubTitle'
import Theme from './Theme'

const modes = ['dark', 'light', 'system'] as const

export default memo(() => {
  const t = useI18n()
  const mode = useSettingValue('theme.mode')
  const theme = useTheme()
  const fontSize = useFontSize()
  const titleStyle = { fontSize: 20 * fontSize, fontWeight: '700' } as const
  return (
    <>
      <SubTitle title={t('setting_theme_mode')} titleStyle={titleStyle}>
        <View style={styles.options}>
          {modes.map(option => {
            const selected = mode == option
            const label = t(`setting_theme_mode_${option}`)
            return (
              <TouchableOpacity key={option} accessibilityRole="radio" accessibilityLabel={label}
                accessibilityState={{ checked: selected }}
                style={[styles.option, { backgroundColor: selected ? theme['c-accent'] : theme['c-surface-2'] }]}
                onPress={() => { updateSetting({ 'theme.mode': option }) }}>
                <Text style={{ fontSize: 16 * fontSize }} color={selected ? theme['c-on-accent'] : theme['c-text']}>{label}</Text>
              </TouchableOpacity>
            )
          })}
        </View>
      </SubTitle>
      <SubTitle title={t('setting_theme_accent')} titleStyle={titleStyle}>
        <Theme />
      </SubTitle>
    </>
  )
})

const styles = StyleSheet.create({
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { minWidth: 44, minHeight: 44, paddingHorizontal: 12, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
})
