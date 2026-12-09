import { TouchableOpacity, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { useNavActiveId, useStatusbarHeight } from '@/store/common/hook'
import { useI18n } from '@/lang'
import { createStyle } from '@/utils/tools'
import { AccountAvatar } from './DrawerAccount'
import Text from '@/components/common/Text'
import StatusBar from '@/components/common/StatusBar'
import { useSettingValue } from '@/store/setting/hook'
import { scaleSizeH } from '@/utils/pixelRatio'
import { HEADER_HEIGHT } from '@/config/constant'

export default () => {
  const theme = useTheme()
  const t = useI18n()
  const id = useNavActiveId()
  const statusBarHeight = useStatusbarHeight()
  const drawerPosition = useSettingValue('common.drawerLayoutPosition')
  if (id == 'nav_home') return <><StatusBar /><View style={{ height: statusBarHeight }} /></>
  if (id == 'nav_library') return <View style={{ height: statusBarHeight }}><StatusBar /></View>
  const openMenu = () => { global.app_event.changeMenuVisible(true) }
  const menu = (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={t('ui_open_menu')}
      style={styles.menu}
      onPress={openMenu}
      activeOpacity={0.65}
    >
      <AccountAvatar />
    </TouchableOpacity>
  )

  return (
    <>
      <StatusBar />
      <View style={[styles.container, { minHeight: scaleSizeH(HEADER_HEIGHT) + statusBarHeight, paddingTop: statusBarHeight }]}>
        {drawerPosition == 'left' ? menu : null}
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('ui_open_menu')} style={styles.titleButton} onPress={openMenu}>
          <Text numberOfLines={1} size={22} color={theme['c-text']} style={styles.title}>{t(id)}</Text>
        </TouchableOpacity>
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
