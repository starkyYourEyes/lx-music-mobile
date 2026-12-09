import { memo } from 'react'
import { TouchableOpacity, View } from 'react-native'
import { useI18n } from '@/lang'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { useNavActiveId } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import { setNavActiveId } from '@/core/common'
import { createStyle } from '@/utils/tools'
import { BorderWidths } from '@/theme'
import type { NAV_ID_Type } from '@/config/constant'

const navItems: Array<{ id: NAV_ID_Type, icon: string }> = [
  { id: 'nav_recommend', icon: 'music_time' },
  { id: 'nav_search', icon: 'search-2' },
  { id: 'nav_songlist', icon: 'album' },
  { id: 'nav_top', icon: 'leaderboard' },
  { id: 'nav_love', icon: 'love' },
]

const BottomNavItem = memo(({ id, icon, activeId }: {
  id: NAV_ID_Type
  icon: string
  activeId: NAV_ID_Type
}) => {
  const theme = useTheme()
  const t = useI18n()
  const active = activeId == id
  const color = active ? theme['c-primary-font'] : theme['c-font-label']
  const label = id == 'nav_love' ? t('ui_my_music') : t(id)

  const handlePress = () => {
    if (!active) setNavActiveId(id)
  }

  return (
    <TouchableOpacity accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: active }} style={styles.item} onPress={handlePress} activeOpacity={0.65}>
      <View style={[styles.icon, { backgroundColor: active ? theme['c-primary-background'] : 'transparent' }]}>
        <Icon name={icon} size={21} color={color} />
      </View>
      <Text size={11} color={color} numberOfLines={1} style={[styles.label, { fontWeight: active ? '700' : '400' }]}>{label}</Text>
    </TouchableOpacity>
  )
})

export default memo(() => {
  const theme = useTheme()
  const activeId = useNavActiveId()

  return (
    <View style={{ ...styles.container, backgroundColor: theme['c-content-background'], borderTopColor: theme['c-border-background'] }}>
      {navItems.map(item => (
        <BottomNavItem
          key={item.id}
          id={item.id}
          icon={item.icon}
          activeId={activeId}
        />
      ))}
    </View>
  )
})

const styles = createStyle({
  container: {
    width: '100%',
    minHeight: 64,
    paddingTop: 6,
    paddingBottom: 6,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: BorderWidths.normal,
  },
  item: {
    flex: 1,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    paddingTop: 3,
  },
  icon: { width: 52, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
})
