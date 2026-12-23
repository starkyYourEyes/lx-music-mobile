import type { ComponentType } from 'react'
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { SettingRow, font, radius, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import SettingGroup from '../components/Section'
import { GROUP_TITLES, SETTING_SECTIONS, type SettingPage, type SettingSection } from '../sections'
import General from '../settings/Basic'
import Theme from '../settings/Theme'
import PlayBar from '../settings/PlayBar'
import Player from '../settings/Player'
import Lyrics from '../settings/Player/Lyrics'
import LyricDesktop from '../settings/LyricDesktop'
import Source from '../settings/Basic/Source'
import List from '../settings/List'
import Search from '../settings/Search'
import DislikeList from '../settings/Other/DislikeList'
import Recommend from '../settings/Recommend'
import WebDAV from '../settings/Other/WebDAV'
import Sync from '../settings/Sync'
import Storage from '../settings/Other'
import Backup from '../settings/Backup'
import ListeningTime from '../settings/ListeningTime'
import About from '../settings/About'
import Version from '../settings/Version'
import Log from '../settings/Other/Log'

type Block = SettingSection['blocks'][number]
const components: Record<Exclude<Block, 'Other/Log'>, ComponentType> = {
  'Basic/index': General,
  'Theme/index': Theme,
  'PlayBar/index': PlayBar,
  'Player/index': Player,
  'Player/Lyrics': Lyrics,
  'LyricDesktop/index': LyricDesktop,
  'Basic/Source': Source,
  'List/index': List,
  'Search/index': Search,
  'Other/DislikeList': DislikeList,
  'Recommend/index': Recommend,
  'Other/WebDAV': WebDAV,
  'Sync/index': Sync,
  'Other/index': Storage,
  'Backup/index': Backup,
  ListeningTime,
  Version,
  About,
}

const groups = (Object.keys(GROUP_TITLES) as Array<keyof typeof GROUP_TITLES>)
  .map(group => ({ group, sections: SETTING_SECTIONS.filter(section => section.group === group) }))

function Entry({ section, onPress }: { section: SettingSection, onPress: () => void }) {
  const t = useI18n()
  const theme = useTheme()
  const title = t(section.titleKey)
  const description = t(`setting_desc_${section.id}`)
  return <TouchableOpacity style={styles.entry} accessibilityRole="button" accessibilityLabel={title} accessibilityHint={description} onPress={onPress}>
    <View style={[styles.tile, { backgroundColor: theme['c-surface-2'] }]}><Icon name={section.icon} rawSize={20} color={theme['c-text']} /></View>
    <View style={styles.copy}>
      <Text size={font.title}>{title}</Text>
      <Text size={font.caption} color={theme['c-text-sub']} numberOfLines={1}>{description}</Text>
    </View>
    <Icon name="chevron-right" rawSize={size.iconSmall} color={theme['c-text-sub']} />
  </TouchableOpacity>
}

interface Props {
  section?: SettingSection
  onOpen: (page: SettingPage) => void
  homeScrollY: number
  onHomeScroll: (y: number) => void
}

export default function Settings({ section, onOpen, homeScrollY, onHomeScroll }: Props) {
  const t = useI18n()
  if (!section) {
    return <ScrollView contentContainerStyle={styles.page} contentOffset={{ x: 0, y: homeScrollY }} scrollEventThrottle={16}
      onScroll={({ nativeEvent }) => { onHomeScroll(nativeEvent.contentOffset.y) }}>
      {groups.map(({ group, sections }) => <SettingGroup key={group} title={t(GROUP_TITLES[group])}>
        {sections.map(section => <Entry key={section.id} section={section} onPress={() => { onOpen(section.id) }} />)}
      </SettingGroup>)}
    </ScrollView>
  }
  // The ranking owns its virtualized list and scroll position.
  if (section.id === 'listening_time') return <ListeningTime />
  return <ScrollView key={section.id} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
    {section.blocks.map(block => {
      if (block === 'Other/Log') {
        return <SettingGroup key={block}>
          <SettingRow title={t('setting_diagnostics')} control={{ type: 'link', onPress: () => { onOpen('diagnostics') } }} />
        </SettingGroup>
      }
      const Component = components[block]
      return <Component key={block} />
    })}
  </ScrollView>
}

export function Diagnostics() {
  return <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled"><Log /></ScrollView>
}

const styles = StyleSheet.create({
  // Rows with the label on one side and the switch on the other stay readable on a wide screen.
  page: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingTop: space.small, paddingBottom: space.large, gap: space.large - 4 },
  entry: { minHeight: size.row, flexDirection: 'row', alignItems: 'center', gap: space.medium + 2, paddingHorizontal: space.gutter, paddingVertical: space.small },
  tile: { width: 36, height: 36, borderRadius: radius.card - 2, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1 },
})
