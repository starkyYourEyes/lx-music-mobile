import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { useI18n } from '@/lang'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/ui/Text'
import { font, size, space } from '@/components/ui/tokens'
import { NAV_MENUS } from '@/config/constant'
import { useNavActiveId } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import { setNavActiveId } from '@/core/common'
import { useKeyboard } from '@/utils/hooks'

export default function BottomNav() {
  const theme = useTheme()
  const t = useI18n()
  const activeId = useNavActiveId()
  const { keyboardShown } = useKeyboard()
  // While something is typed the room belongs to the results.
  if (keyboardShown) return null
  return (
    <View style={[styles.container, { backgroundColor: theme['c-bg'] }]}>
      {NAV_MENUS.map(({ id, icon, activeIcon }) => {
        const active = activeId == id
        const color = theme[active ? 'c-text' : 'c-text-sub']
        return <TouchableOpacity key={id} accessibilityRole="tab" accessibilityLabel={t(id)}
          accessibilityState={{ selected: active }} style={styles.item} onPress={() => { setNavActiveId(id) }}>
          <Icon name={active ? activeIcon : icon} rawSize={24} color={color} />
          <Text size={11} color={color} numberOfLines={1} style={{ fontWeight: active ? font.medium : '400' }}>{t(id)}</Text>
        </TouchableOpacity>
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { minHeight: 56, paddingHorizontal: space.small, flexDirection: 'row' },
  item: { flex: 1, minHeight: size.touch, paddingVertical: space.tiny, gap: 1, alignItems: 'center', justifyContent: 'center' },
})
