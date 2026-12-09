import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { useI18n } from '@/lang'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import GradientView from '@/components/ui/GradientView'
import { NAV_MENUS } from '@/config/constant'
import { useNavActiveId } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import { setNavActiveId } from '@/core/common'

export default function BottomNav() {
  const theme = useTheme()
  const t = useI18n()
  const activeId = useNavActiveId()
  return (
    <View style={[styles.container, { backgroundColor: theme['c-bg'] }]}>
      <GradientView pointerEvents="none" colors={[theme.isDark ? '#12121200' : '#FFFFFF00', theme['c-bg']]} style={styles.fade} />
      {NAV_MENUS.map(({ id, icon }) => {
        const active = activeId == id
        const color = theme[active ? 'c-text' : 'c-text-sub']
        return <TouchableOpacity key={id} accessibilityRole="tab" accessibilityLabel={t(id)}
          accessibilityState={{ selected: active }} style={styles.item} onPress={() => { setNavActiveId(id) }}>
          <Icon name={icon} rawSize={22} color={color} />
          <Text size={12} color={color} numberOfLines={1} style={{ fontWeight: active ? '700' : '400' }}>{t(id)}</Text>
        </TouchableOpacity>
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { minHeight: 64, paddingVertical: 6, paddingHorizontal: 8, flexDirection: 'row' },
  fade: { position: 'absolute', height: 6, left: 0, right: 0, top: -6 },
  item: { flex: 1, minHeight: 52, gap: 3, alignItems: 'center', justifyContent: 'center' },
})
