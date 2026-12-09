import { type ComponentType } from 'react'
import { FlatList, ScrollView, View } from 'react-native'
import { SectionHeader, SettingRow, size } from '@/components/ui'
import { useI18n } from '@/lang'
import { GROUP_TITLES, SETTING_SECTIONS, type SettingPage, type SettingSection } from '../sections'
import General from '../settings/Basic'
import FontSize from '../settings/Basic/FontSize'
import IsAutoHidePlayBar from '../settings/Basic/IsAutoHidePlayBar'
import IsAllowProgressBarSeek from '../settings/Basic/IsAllowProgressBarSeek'
import Language from '../settings/Basic/Language'
import Theme from '../settings/Theme'
import PlayBar from '../settings/PlayBar'
import IsStartupAutoPlay from '../settings/Basic/IsStartupAutoPlay'
import Player from '../settings/Player'
import IsShowLyricTranslation from '../settings/Player/IsShowLyricTranslation'
import IsShowLyricRoma from '../settings/Player/IsShowLyricRoma'
import IsS2T from '../settings/Player/IsS2T'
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
  'Basic/FontSize': FontSize,
  'Basic/IsAutoHidePlayBar': IsAutoHidePlayBar,
  'Basic/IsAllowProgressBarSeek': IsAllowProgressBarSeek,
  'Basic/Language': Language,
  'Theme/index': Theme,
  'PlayBar/index': PlayBar,
  'Basic/IsStartupAutoPlay': IsStartupAutoPlay,
  'Player/index': Player,
  'Player/IsShowLyricTranslation': IsShowLyricTranslation,
  'Player/IsShowLyricRoma': IsShowLyricRoma,
  'Player/IsS2T': IsS2T,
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

const homeRows = SETTING_SECTIONS.map((section, index) => {
  const firstInGroup = SETTING_SECTIONS[index - 1]?.group !== section.group
  return { section, firstInGroup, length: size.row + (firstInGroup ? size.touch : 0) }
})
const offsets = homeRows.map((_, index) => homeRows.slice(0, index).reduce((sum, row) => sum + row.length, 0))

interface Props {
  section?: SettingSection
  onOpen: (page: SettingPage) => void
  homeScrollY: number
  onHomeScroll: (y: number) => void
}

export default function Settings({ section, onOpen, homeScrollY, onHomeScroll }: Props) {
  const t = useI18n()
  if (!section) {
    return <FlatList data={homeRows} keyExtractor={row => row.section.id}
      contentOffset={{ x: 0, y: homeScrollY }} scrollEventThrottle={16}
      onScroll={({ nativeEvent }) => { onHomeScroll(nativeEvent.contentOffset.y) }}
      getItemLayout={(_, index) => ({ index, length: homeRows[index].length, offset: offsets[index] })}
      renderItem={({ item }) => <View style={{ height: item.length }}>
        {item.firstInGroup && <SectionHeader title={t(GROUP_TITLES[item.section.group])} />}
        <SettingRow title={t(item.section.titleKey)} control={{ type: 'link', onPress: () => { onOpen(item.section.id) } }} />
      </View>} />
  }
  // The ranking owns its virtualized list and scroll position.
  if (section.id === 'listening_time') return <ListeningTime />
  return <ScrollView key={section.id} keyboardShouldPersistTaps="handled">
    {section.blocks.map(block => {
      if (block === 'Other/Log') {
        return <SettingRow key={block} title={t('setting_diagnostics')} control={{ type: 'link', onPress: () => { onOpen('diagnostics') } }} />
      }
      const Component = components[block]
      return <Component key={block} />
    })}
  </ScrollView>
}

export function Diagnostics() {
  return <ScrollView keyboardShouldPersistTaps="handled"><Log /></ScrollView>
}
