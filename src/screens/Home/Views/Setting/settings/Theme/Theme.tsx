import { memo } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { ACCENT_OPTIONS } from '@/theme/palette'

export default memo(() => {
  const t = useI18n()
  const theme = useTheme()
  return (
    <View style={styles.list}>
      {ACCENT_OPTIONS.map(({ id, color }) => {
        const selected = theme['c-accent'] == color
        return (
          <TouchableOpacity key={id} accessibilityRole="radio" accessibilityLabel={t(`theme_${id}`)}
            accessibilityState={{ checked: selected }}
            style={[styles.item, { borderColor: selected ? theme['c-text'] : theme['c-divider'] }]}
            onPress={() => { updateSetting({ 'theme.accent': color }) }}>
            <View style={[styles.swatch, { backgroundColor: color }]}>
              {selected && <Icon name="checkbox-marked" size={16} color={theme['c-on-accent']} />}
            </View>
          </TouchableOpacity>
        )
      })}
    </View>
  )
})

const styles = StyleSheet.create({
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  item: { width: 44, height: 44, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 32, height: 32, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
})
