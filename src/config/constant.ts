export const HEADER_HEIGHT = 52
export const LIST_ITEM_HEIGHT = 64
export const LIST_SCROLL_POSITION_KEY = '__LIST_SCROLL_POSITION_KEY__'

export const SPLIT_CHAR = {
  DISLIKE_NAME: '@',
  DISLIKE_NAME_ALIAS: '#',
} as const

export const LIST_IDS = {
  WEBDAV: 'webdav',
  DEFAULT: 'default',
  LOVE: 'love',
  TEMP: 'temp',
  DOWNLOAD: 'download',
  PLAY_LATER: null,
} as const

// export const COMPONENT_IDS = {
//   home: 'home',
//   playDetail: 'playDetail',
// } as const
// export type COMPONENT_IDS_TYPE = keyof typeof COMPONENT_IDS
export enum COMPONENT_IDS {
  home = 'home',
  playDetail = 'playDetail',
  listDetail = 'listDetail',
  songlistDetail = 'songlistDetail',
  comment = 'comment',
  setting = 'setting',
  browse = 'browse',
  recentPlay = 'recentPlay',
  homeShelf = 'homeShelf',
}

export enum NAV_SHEAR_NATIVE_IDS {
  playDetail_pic = 'playDetail_pic',
  playDetail_header = 'playDetail_header',
  // playDetail_pageIndicator = 'playDetail_pageIndicator',
  playDetail_player = 'playDetail_player',
  songlistDetail_pic = 'songlistDetail_pic',
  songlistDetail_title = 'songlistDetail_title',
}


export const storageDataPrefix = {
  setting: '@setting_v1',
  userList: '@user_list',
  viewPrevState: '@view_prev_state',

  list: '@list__',
  listScrollPosition: '@list_scroll_position',
  listPrevSelectId: '@list_prev_select_id',

  lyric: '@lyric__',
  musicUrl: '@music_url__',
  audioCacheLegacyPurged: '@audio_cache_legacy_purged',
  musicOtherSource: '@music_other_source__',
  playInfo: '@play_info',

  syncAuthKey: '@sync_auth_key',
  syncHost: '@sync_host',
  syncHostHistory: '@sync_host_history',

  openStoragePath: '@open_storage_path',
  selectedManagedFolder: '@selected_managed_folder',
  notificationTipEnable: '@notification_tip_enable',
  ignoringBatteryOptimizationTipEnable: '@ignoring_battery_optimization_tip_enable',

  searchHistoryList: '@search_history_list',
  listUpdateInfo: '@list_update_info',
  ignoreVersion: '@ignore_version',
  ignoreVersionFailTipTimeKey: '@ignore_version_fail_tip_time',
  leaderboardSetting: '@leaderboard_setting',
  songListSetting: '@songist_setting',
  searchSetting: '@search_setting',

  fontSize: '@font_size',

  theme: '@theme',

  cheatTip: '@cheat_tip',
  remoteLyricTip: '@remote_lyric_tip',

  dislikeList: '@dislike_list',

  userApi: '@user_api__',
  neteaseAccount: '@netease_account',
  recentPlaylists: '@recent_playlists',
  recentPlayList: '@recent_play_list',
  listeningTimeStats: '@listening_time_stats',
  listeningTimeSync: '@listening_time_sync',
} as const

// v0.x.x 版本的 data keys
export const storageDataPrefixOld = {
  setting: '@setting',
  list: '@list__',
  listPosition: '@listposition__',
  listSort: '@listsort__',
  // lyric: '@lyric__',
  // musicUrl: '@music_url__',
  playInfo: '@play_info',
  syncAuthKey: '@sync_auth_key',
  syncHost: '@sync_host',
  syncHostHistory: '@sync_host_history',
  notificationTipEnable: '@notification_tip_enable',
} as const

// Must match android:authorities="${applicationId}.provider" in AndroidManifest.xml.
export const APP_PROVIDER_NAME = 'cn.ikarox.nyatune.provider'

// GitHub repository whose Releases carry the app's update info and APKs.
export const UPDATE_REPO = 'starkyYourEyes/lx-music-mobile'


export const NAV_MENUS = [
  { id: 'nav_home', icon: 'home', activeIcon: 'home-fill' },
  { id: 'nav_search', icon: 'search-2', activeIcon: 'search-bold' },
  { id: 'nav_library', icon: 'library', activeIcon: 'library-fill' },
] as const

export const DRAWER_ENTRIES = [
  'netease', 'qq_music', 'kugou', 'setting', 'listening_time', 'sync', 'party', 'backup', 'about', 'back_home', 'nav_exit',
] as const

export type NAV_ID_Type = typeof NAV_MENUS[number]['id']

export const RECOMMEND_HOME_SECTION_IDS = [
  'radarPlaylists',
  'styleSongs',
  'dailySongCategories',
  'similarSongs',
  'recommendPlaylists',
  'charts',
] as const

export const LXM_FILE_EXT_RXP = ['json', 'slxmc', 'lxmc', 'bin']
export const USER_API_SOURCE_FILE_EXT_RXP = ['js']

export const MUSIC_TOGGLE_MODE = {
  listLoop: 'listLoop', // 列表循环
  random: 'random', // 列表随机
  list: 'list', // 顺序播放
  singleLoop: 'singleLoop', // 单曲循环
  none: 'none', // 禁用
} as const

export const MUSIC_TOGGLE_MODE_LIST = [
  MUSIC_TOGGLE_MODE.listLoop,
  MUSIC_TOGGLE_MODE.random,
  MUSIC_TOGGLE_MODE.list,
  MUSIC_TOGGLE_MODE.singleLoop,
  MUSIC_TOGGLE_MODE.none,
] as const

export const DEFAULT_SETTING = {
  leaderboard: {
    source: 'kw' as LX.OnlineSource,
    boardId: 'kw__16',
  },

  songList: {
    source: 'kw' as LX.OnlineSource,
    sortId: 'new',
    tagName: '',
    tagId: '',
  },

  search: {
    temp_source: 'kw' as LX.OnlineSource,
    source: 'all' as LX.OnlineSource | 'all',
    type: 'music' as 'music' | 'songlist',
  },

  viewPrevState: {
    id: 'nav_home' as NAV_ID_Type,
    // query: {},
  },
}
