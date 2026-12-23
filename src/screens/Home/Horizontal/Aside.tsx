import { useMemo } from 'react'
import { FlatList, StyleSheet, TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/ui/Text'
import { font, radius, size, space } from '@/components/ui/tokens'
import { LIST_IDS, NAV_MENUS } from '@/config/constant'
import { setNavActiveId } from '@/core/common'
import { setActiveList } from '@/core/list'
import { useListProfiles } from '@/core/listProfile'
import { useI18n } from '@/lang'
import { navigations } from '@/navigation'
import { useComponentIds, useNavActiveId, useStatusbarHeight } from '@/store/common/hook'
import { useMyList } from '@/store/list/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { AccountAvatar } from '../Vertical/DrawerAccount'
import { sortLibraryLists } from '../Views/Mylist/librarySort'

export default function Aside() {
  const theme = useTheme()
  const t = useI18n()
  const { home } = useComponentIds()
  const active = useNavActiveId()
  const inset = useStatusbarHeight()
  const scale = useSettingValue('list.myListSidebarScale')
  const sort = useSettingValue('list.librarySort')
  const lists = useMyList()
  const { profiles } = useListProfiles()
  const entries = useMemo(() => [
    { id: LIST_IDS.LOVE, name: t('library_liked'), recent: false },
    { id: 'recent', name: t('recent_play'), recent: true },
    ...sortLibraryLists(lists.filter(item => item.id != LIST_IDS.DEFAULT && item.id != LIST_IDS.LOVE), sort, profiles)
      .map(({ id, name }) => ({ id, name, recent: false })),
  ], [lists, profiles, sort, t])
  const width = Math.round(168 * Math.max(80, Math.min(scale, 140)) / 100)

  return <View style={[styles.rail, { width, paddingTop: inset + space.tiny, backgroundColor: theme['c-surface-1'] }]}>
    <TouchableOpacity style={styles.account} accessibilityRole="button" accessibilityLabel={t('ui_open_menu')}
      onPress={() => { global.app_event.changeMenuVisible(true) }}><AccountAvatar /></TouchableOpacity>
    {NAV_MENUS.map(({ id, icon, activeIcon }) => {
      const selected = id == active
      const color = theme[selected ? 'c-text' : 'c-text-sub']
      return <TouchableOpacity key={id} accessibilityRole="tab" accessibilityLabel={t(id)} accessibilityState={{ selected }}
        onPress={() => { setNavActiveId(id) }} style={[styles.row, selected && { backgroundColor: theme['c-surface-2'] }]}>
        <Icon name={selected ? activeIcon : icon} rawSize={size.icon} color={color} />
        <Text numberOfLines={1} size={font.card + 1} color={color} style={[styles.label, selected && styles.selected]}>{t(id)}</Text>
      </TouchableOpacity>
    })}
    <FlatList style={[styles.lists, { borderColor: theme['c-divider'] }]} data={entries}
      keyExtractor={item => (item.recent ? 'virtual:' : 'my:') + item.id}
      getItemLayout={(_, index) => ({ index, length: size.touch, offset: size.touch * index })}
      renderItem={({ item }) => <TouchableOpacity accessibilityRole="button" accessibilityLabel={item.name} style={styles.row} onPress={() => {
        if (!home) return
        if (item.recent) navigations.pushListDetailScreen(home, { kind: 'virtual', id: 'recent' })
        else {
          setActiveList(item.id)
          navigations.pushListDetailScreen(home, { kind: 'my', listId: item.id })
        }
      }}>
        <Text numberOfLines={1} size={font.secondary} color={theme['c-text-sub']} style={styles.label}>{item.name}</Text>
      </TouchableOpacity>} />
  </View>
}

const styles = StyleSheet.create({
  rail: { maxWidth: '40%', paddingHorizontal: space.small },
  account: { height: size.touch, justifyContent: 'center', paddingHorizontal: space.tiny, marginBottom: space.tiny },
  row: { height: size.touch, borderRadius: radius.card, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.medium, gap: space.medium },
  label: { flex: 1 },
  selected: { fontWeight: font.medium },
  lists: { flex: 1, marginTop: space.small, borderTopWidth: StyleSheet.hairlineWidth },
})
