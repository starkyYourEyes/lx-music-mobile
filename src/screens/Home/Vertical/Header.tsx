import { TouchableOpacity, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { useNavActiveId, useStatusbarHeight } from '@/store/common/hook'
import { useI18n } from '@/lang'
import { createStyle } from '@/utils/tools'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import StatusBar from '@/components/common/StatusBar'
import { useSettingValue } from '@/store/setting/hook'
import { scaleSizeH } from '@/utils/pixelRatio'
import { HEADER_HEIGHT } from '@/config/constant'
import SearchTypeSelector from '@/screens/Home/Views/Search/SearchTypeSelector'

export default () => {
  const theme = useTheme()
  const t = useI18n()
  const id = useNavActiveId()
  const statusBarHeight = useStatusbarHeight()
  const drawerPosition = useSettingValue('common.drawerLayoutPosition')
  const openMenu = () => { global.app_event.changeMenuVisible(true) }
  const menu = (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={t('ui_open_menu')}
      style={[styles.menu, { backgroundColor: theme['c-primary-background'] }]}
      onPress={openMenu}
      activeOpacity={0.65}
    >
      <Icon color={theme['c-font']} name="menu" size={20} />
    </TouchableOpacity>
  )

  return (
    <>
      <StatusBar />
      <View style={[styles.container, { minHeight: scaleSizeH(HEADER_HEIGHT) + statusBarHeight, paddingTop: statusBarHeight }]}>
        {drawerPosition == 'left' ? menu : null}
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('ui_open_menu')} style={styles.titleButton} onPress={openMenu}>
          <Text numberOfLines={1} size={23} style={styles.title}>{id == 'nav_love' ? t('ui_my_music') : t(id)}</Text>
        </TouchableOpacity>
        {id == 'nav_search' ? <SearchTypeSelector /> : null}
        {drawerPosition == 'right' ? menu : null}
      </View>
    </>
  )
}

const styles = createStyle({
  container: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 12, paddingBottom: 4, zIndex: 10 },
  menu: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  titleButton: { flex: 1, minHeight: 44, justifyContent: 'center' },
  title: { fontWeight: '700' },
})
