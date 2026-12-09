import type { Message } from '@/lang'

export const GROUP_TITLES = {
  common: 'setting_group_common',
  content: 'setting_group_content',
  connect: 'setting_group_connect',
  system: 'setting_group_system',
  misc: 'setting_other',
} as const

// Keep the render roots alongside their nested controls, including controls hosted in dialogs.
function section<Id extends string, Block extends string>(
  group: keyof typeof GROUP_TITLES,
  id: Id,
  titleKey: keyof Message,
  components: Record<Block, string[]>,
) {
  const blocks = Object.keys(components) as Block[]
  return { group, id, titleKey, blocks, items: blocks.flatMap(block => [block, ...components[block]]) }
}

export const SETTING_SECTIONS = [
  section('common', 'general', 'setting_page_general', {
    'Basic/index': [
      'Basic/IsStartupPushPlayDetailScreen', 'Basic/IsShowBackBtn', 'Basic/IsShowExitBtn',
      'Basic/IsHomePageScroll', 'Basic/IsUseSystemFileSelector', 'Basic/IsAlwaysKeepStatusbarHeight',
      'Basic/DrawerLayoutPosition', 'Basic/ShareType',
    ],
  }),
  section('common', 'appearance', 'setting_page_appearance', {
    'Theme/index': ['Theme/Theme'],
    'Basic/FontSize': [],
    'PlayBar/index': ['PlayBar/SliderItem'],
    'Basic/IsAutoHidePlayBar': [],
    'Basic/IsAllowProgressBarSeek': [],
    'Basic/Language': [],
  }),
  section('common', 'player', 'play', {
    'Basic/IsStartupAutoPlay': [],
    'Player/index': [
      'Player/IsSavePlayTime', 'Player/IsAutoCleanPlayedList', 'Player/IsHandleAudioFocus',
      'Player/IsEnableAudioOffload', 'Player/IsShowBluetoothLyric', 'Player/IsShowNotificationImage',
      'Player/PreloadNext', 'Player/MaxCache', 'Player/PlayHighQuality',
    ],
  }),
  section('common', 'lyrics', 'setting_page_lyrics', {
    'Player/IsShowLyricTranslation': [],
    'Player/IsShowLyricRoma': [],
    'Player/IsS2T': [],
    'LyricDesktop/index': [
      'LyricDesktop/IsShowLyric', 'LyricDesktop/IsLockLyric', 'LyricDesktop/IsShowToggleAnima',
      'LyricDesktop/IsSingleLine', 'LyricDesktop/Theme', 'LyricDesktop/TextSize', 'LyricDesktop/ViewWidth',
      'LyricDesktop/MaxLineNum', 'LyricDesktop/TextOpacity', 'LyricDesktop/TextPositionX', 'LyricDesktop/TextPositionY',
    ],
  }),
  section('content', 'source', 'setting_page_source', {
    'Basic/Source': [
      'Source/index', 'Source/PrimarySource', 'Source/PlatformSources', 'Source/FallbackSources', 'Source/SourceManagement',
      'Basic/SourceName', 'Basic/UserApiEditModal/index', 'Basic/UserApiEditModal/List', 'Basic/UserApiEditModal/ImportBtn',
      'Basic/UserApiEditModal/ScriptImportExport', 'Basic/UserApiEditModal/ScriptImportOnline',
    ],
  }),
  section('content', 'list', 'setting_page_list', {
    'List/index': ['List/IsClickPlayList', 'List/IsShowAlbumName', 'List/IsShowInterval', 'List/AddMusicLocationType', 'List/Scale'],
    'Search/index': ['Search/IsShowHotSearch', 'Search/IsShowHistorySearch'],
    'Other/DislikeList': ['Other/DislikeEditModal'],
  }),
  section('content', 'recommend', 'setting_recommend', {
    'Recommend/index': ['Recommend/SectionOrder', 'Recommend/DailySongTags'],
  }),
  section('content', 'webdav', 'setting_page_webdav', { 'Other/WebDAV': [] }),
  section('connect', 'sync', 'setting_sync', { 'Sync/index': ['Sync/IsEnable', 'Sync/History'] }),
  section('system', 'storage', 'setting__other_storage_cache', {
    'Other/index': ['Other/ResourceCache', 'Other/MetaCache', 'Other/CacheItem'],
  }),
  section('system', 'backup', 'setting_backup', { 'Backup/index': ['Backup/Part', 'Backup/Full', 'Backup/ListImportExport'] }),
  section('misc', 'listening_time', 'ui_listening_time', { ListeningTime: [] }),
  section('misc', 'about', 'setting_page_about', { Version: [], About: [], 'Other/Log': [] }),
] as const

export type SettingSection = typeof SETTING_SECTIONS[number]
export type SettingPage = SettingSection['id'] | 'diagnostics'

export function resolveSettingPage(id?: string): SettingPage | undefined {
  return id === 'diagnostics' ? id : SETTING_SECTIONS.find(section => section.id === id)?.id
}

export function parentSettingPage(id: SettingPage) {
  return id === 'diagnostics' ? 'about' : undefined
}
