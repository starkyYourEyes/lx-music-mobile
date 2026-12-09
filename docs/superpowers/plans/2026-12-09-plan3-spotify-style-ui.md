# 计划三：Spotify 风格界面重做（B3–B7）实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 全应用改为参考 Spotify 移动端的布局与观感：深色默认、可选浅色与强调色、三标签导航 + 侧边抽屉 + 悬浮迷你播放条，首页、搜索、音乐库、歌单详情、播放页、歌词、队列、评论、设置全部按新设计重做，现有功能入口一个不少。

**Architecture:** 先建一层设计基础——配色模型（模式 + 强调色）、原生渐变视图与封面取色、`src/components/ui/` 组件库，以及新导航骨架；再逐批用这些组件重做页面。旧的主题色键继续由新配色推导出来，未重做的页面在过渡期不会坏掉。二级页面沿用 react-native-navigation 整页压栈，隐藏标签栏、保留迷你播放条。

**Tech Stack:** React Native 0.73、react-native-navigation 7、RN `Animated`、应用内 Java 原生视图和原生模块、`node --test`。

**Spec:** `docs/superpowers/specs/2026-12-09-desktop-sync-spotify-redesign-design.md` 第 5.3、5.4 节（U0–U11）。桌面取色算法参考 `/home/zh/projects/lx-music-desktop/src/renderer/utils/coverColor.ts`。

## Global Constraints

- 不新增 npm 或 Gradle 依赖。不得使用 Spotify 的名称、Logo、图标资源和品牌绿色；图标只用现有图标字体。
- 配色（逐字使用）：

| 键 | 深色 | 浅色 |
| --- | --- | --- |
| `c-bg` | `#121212` | `#FFFFFF` |
| `c-surface-1` | `#1E1E1E` | `#F2F2F2` |
| `c-surface-2` | `#2A2A2A` | `#E8E8E8` |
| `c-text` | `#FFFFFF` | `#121212` |
| `c-text-sub` | `#B3B3B3` | `#6A6A6A` |
| `c-divider` | `rgba(255,255,255,0.10)` | `rgba(0,0,0,0.08)` |

- 强调色：从 16 套旧主题的 `c-primary` 去重得到；默认为 `rgb(77, 175, 124)`。新增键 `c-accent`、`c-on-accent`（强调色上的图标 / 文字颜色，按对比度在 `#000000` 与 `#FFFFFF` 中选）。
- 字号：大标题 28/700、页面标题 22/700、区块标题 20/700、行标题 16/400、次级 13/400、说明 12/400；乘以应用内字号设置。
- 形状：方形封面圆角 4，歌手封面圆形；卡片圆角 8；胶囊全圆角；主播放按钮直径 56；可点区域 ≥ 44dp；歌曲行高 64，封面 48。
- 列表一律虚拟化（`FlatList` + `getItemLayout`，固定行高），图片只加载可见项。
- 新设置键：`theme.mode: 'dark' | 'light' | 'system'`（默认 `'dark'`）、`theme.accent: string`（默认 `'rgb(77, 175, 124)'`）、`list.librarySort: 'custom' | 'name' | 'created'`（默认 `'custom'`）、`list.libraryView: 'list' | 'grid'`（默认 `'list'`）。设置版本从 `2.7` 升到 `2.8`。
- 导航 ID：新底部标签为 `nav_home`、`nav_search`、`nav_library`。
- 三语文案；LF；为所有图标按钮加 `accessibilityLabel`。
- 视觉样式不写只断言样式值的测试；纯逻辑（配色、迁移、排序、模式切换、取色）必须有测试。每个任务结束时三项检查通过，并由验收方完成模拟器截图检查：`LX_API34` 上分别看深色、浅色、系统字体 1.3 倍、横屏，再在 `LX_API30` 上冒烟。

## Review Focus

1. **旧功能入口丢失**：每个旧入口在新界面都要有位置。→ Task 4 产出入口对照表 `docs/superpowers/plans/2026-12-09-ui-entry-map.md`；之后每个页面任务的验收都要逐项勾选对照表。
2. **超长标题和歌手名、1.3 倍字号**：不能遮挡按钮或把行撑高（行高固定，文字单行省略）。→ 每个页面任务的验收截图里都要包含一条超长标题的数据。
3. **封面加载失败或无封面**：取色退回强调色的暗化色，布局不跳动。→ Task 2 测试 `falls back to darkened accent when pixels are missing`。
4. **首页切换标签或返回后被刷新**：必须保持缓存、恢复滚动位置，私人 FM 队列不受影响。→ Task 5 测试 `home sections do not reload on tab focus`。
5. **随机 / 重复按钮与通知栏、蓝牙控制状态不一致**：两边都只读写同一个 `player.togglePlayMethod`。→ Task 9 测试 `shuffle and repeat buttons map onto the single play mode`。

---

### Task 1: 配色模型与主题迁移（U0 配色、5.4）

**Files:**
- Create: `src/theme/palette.ts`
- Modify: `src/theme/themes/index.ts`（`buildActiveThemeColors` 改为由 mode + accent 生成）、`src/core/theme.ts`、`src/store/theme/*`、`src/types/theme.d.ts`、`src/config/defaultSetting.ts`、`src/types/app_setting.d.ts`、`src/config/setting.ts`（`2.8` 迁移）
- Test: `test/theme/palette.test.cjs`

**Interfaces:**
- Produces：
  - `ACCENT_OPTIONS: ReadonlyArray<{ id: string, name: string, color: string }>`：从 `themes.ts` 中 16 套主题的 `c-primary` 去重，`id` 沿用主题 id
  - `buildPalette(mode: 'dark' | 'light', accent: string): LX.ActiveTheme`：包含新键（`c-bg`、`c-surface-1`、`c-surface-2`、`c-text`、`c-text-sub`、`c-divider`、`c-accent`、`c-on-accent`），并把旧键映射过去以兼容未重做的页面：`c-app-background`、`c-content-background` → `c-bg`；`c-main-background` → `c-surface-1`；`c-font` → `c-text`；`c-font-label` → `c-text-sub`；`c-border-background` → `c-divider`；`c-primary*` 系列由强调色生成（沿用 `colorUtils.js` 现有的生成方式）；`bg-image` 为空
  - `resolveMode(mode: 'dark' | 'light' | 'system', systemIsDark: boolean): 'dark' | 'light'`
  - `migrateThemeSetting(old: Partial<LX.AppSetting>): { 'theme.mode': ..., 'theme.accent': string }`：`common.isAutoTheme` 为真时，模式为 `system`、强调色取 `theme.lightId` 的主色；否则模式为 `dark`、强调色取 `theme.id` 的主色；找不到主题时用默认强调色
  - `migrateNavId(old: string): 'nav_home' | 'nav_search' | 'nav_library'`：`nav_recommend` → `nav_home`；`nav_search`、`nav_songlist`、`nav_top` → `nav_search`；`nav_love` → `nav_library`；`nav_setting` 及其他 → `nav_home`
- 外观设置中原有的背景图、背景透明度、文字阴影、动态背景开关从界面移除；对应存储值保留，不再读取。

- [ ] **Step 1: 写失败测试**：`dark and light palettes use the exact neutral values`、`legacy keys map onto the new palette`、`accent options are deduplicated theme primaries`、`on-accent picks the readable color`、`migrates auto theme to system`、`migrates fixed theme to dark with its accent`、`unknown theme falls back to default accent`、`migrates nav ids`、`2.8 migration runs once`。
- [ ] **Step 2:** 运行，预期 FAIL。
- [ ] **Step 3:** 实现；跟随系统时监听系统深浅变化，沿用现有 `setShouldUseDarkColors`。
- [ ] **Step 4:** 三项检查通过。
- [ ] **Step 5:** 提交 `feat(theme): dark and light palettes with selectable accent`。

### Task 2: 渐变视图与封面取色

**Files:**
- Create: `android/app/src/main/java/cn/kuwo/player/ui/GradientViewManager.java`、`CoverColorModule.java`、`UiPackage.java`（在 `MainApplication` 注册）
- Create: `src/components/ui/GradientView.tsx`、`src/utils/coverColor.ts`、`src/utils/useCoverColor.ts`
- Test: `test/utils/coverColor.test.cjs`

**Interfaces:**
- Produces：
  - 原生视图 `LXGradientView`，属性：`colors: string[]`（2–4 个）、`locations?: number[]`、`angle?: number`（0 = 从上到下）。JS 封装为 `<GradientView colors locations angle style>`
  - `NativeModules.CoverColor.samplePixels(uri: string, size: number): Promise<number[] | null>`：支持 http(s)、file、content；按 `size×size`（使用 32）下采样后返回 RGBA 数组；失败返回 `null`。原生侧只负责解码和采样
  - `pickAccentFromPixels(data: number[]): [number, number, number] | null`、`buildCoverPalette(rgb): { accent: string, textLight: string, textDark: string }`：从桌面 `coverColor.ts` 逐行移植
  - `getCoverColor(url: string | null | undefined, mode: 'dark' | 'light', fallbackAccent: string): Promise<string>`：结果带 LRU 缓存，上限 60；深色模式返回适合作为深色底的颜色（`accent` 按 HSL 调到亮度不高于 0.32），浅色模式返回调到亮度不低于 0.82 的颜色；失败时返回 `fallbackAccent` 按同样规则调整后的颜色
  - `useCoverColor(url): string`：组件卸载后不再 setState；url 变化时用新的颜色过渡（200ms）

- [ ] **Step 1: 写失败测试**：`pickAccentFromPixels matches desktop on fixtures`（用 3 组像素样本：纯灰、高饱和红、红蓝混合；期望值用桌面实现算出后写入）、`dark mode color is dark enough`、`light mode color is light enough`、`falls back to darkened accent when pixels are missing`、`cache is bounded to 60 entries`。
- [ ] **Step 2:** 运行，预期 FAIL。
- [ ] **Step 3:** 实现 JS 与原生部分。
- [ ] **Step 4:** 三项检查通过；验收方构建后，在模拟器中看一张红色封面和一张失败的封面。
- [ ] **Step 5:** 提交 `feat(ui): native gradient view and cover color extraction`。

### Task 3: 基础组件库（U0 组件、底部操作菜单）

**Files:**
- Create: `src/components/ui/` 下的 `PageHeader.tsx`、`SectionHeader.tsx`、`Shelf.tsx`、`CoverCard.tsx`、`TrackRow.tsx`、`PlaylistRow.tsx`、`ChipBar.tsx`、`BrowseTile.tsx`、`PlayButton.tsx`、`IconButton.tsx`、`ActionSheet.tsx`、`SettingRow.tsx`、`EmptyState.tsx`、`Skeleton.tsx`、`index.ts`、`tokens.ts`（尺寸与字号常量）
- Test: `test/components/ui/actionSheet.test.cjs`（只测菜单项构建的纯函数）

**Interfaces:**
- Produces（props 名称固定，后续任务按此使用）：
  - `PageHeader { title: string, scrollY: Animated.Value, left?: ReactNode, right?: ReactNode, showAfter?: number }`：滚动超过 `showAfter`（默认 240）后才显示标题和底色
  - `SectionHeader { title: string, onShowAll?: () => void, onRefresh?: () => void, loading?: boolean }`
  - `Shelf<T> { data: T[], renderItem, keyExtractor, itemWidth: number }`：横向，`initialNumToRender = 4`
  - `CoverCard { uri?: string, title: string, subtitle?: string, shape: 'square' | 'round', size: number, onPress, onLongPress? }`
  - `TrackRow { index?: number, cover?: string, title: string, subtitle: string, badges?: Array<'quality' | string>, active: boolean, playing: boolean, onPress, onMore }`，行高固定为 64
  - `PlaylistRow { cover?: string, title: string, subtitle: string, pinned?: boolean, onPress, onLongPress, onMore? }`
  - `ChipBar { items: Array<{ id: string, label: string }>, value: string | null, onChange(id: string | null): void }`
  - `BrowseTile { title: string, color: string, cover?: string, onPress }`
  - `PlayButton { playing: boolean, size?: 56 | 40, onPress }`：强调色底、`c-on-accent` 图标
  - `ActionSheet.show({ header?: { cover?: string, title: string, subtitle?: string }, items: Array<{ id: string, icon: string, label: string, danger?: boolean, disabled?: boolean }>, onSelect(id: string): void })`
  - `buildMusicActionItems(ctx: { inMyList: boolean, isLocal: boolean, canComment: boolean, canDislike: boolean, listEditable: boolean }): ActionItem[]`：列出歌曲菜单的全部项，与现有歌曲菜单一一对应（项目清单由 Task 4 的入口对照表确定）
  - `SettingRow { title: string, description?: string, control: { type: 'switch', value: boolean, onChange } | { type: 'segmented', value: string, options: Array<{ id: string, label: string }>, onChange } | { type: 'select', value: string, options, onChange } | { type: 'link', onPress, detail?: string } }`
  - `EmptyState { icon: string, title: string, action?: { label: string, onPress } }`、`Skeleton { variant: 'row' | 'card' | 'shelf' }`

- [ ] **Step 1:** 为 `buildMusicActionItems` 写失败测试：`local songs hide comment and source switching`、`non-editable lists hide remove`。
- [ ] **Step 2:** 实现组件（只用 `useTheme()` 中的新键和 `tokens.ts`）。
- [ ] **Step 3:** 三项检查通过。
- [ ] **Step 4:** 提交 `feat(ui): shared Spotify-style component set`。

### Task 4: 导航骨架、侧边抽屉、迷你播放条（U1）与入口对照表

**Files:**
- Create: `docs/superpowers/plans/2026-12-09-ui-entry-map.md`。按页面列出现有的每一个按钮、菜单项、手势及其目标功能，标出在新界面中的位置。来源：`src/screens/**`、`src/components/**` 中的全部 `onPress`、`Menu` 和 `DorpDownMenu` 项
- Modify: `src/config/constant.ts`（`NAV_MENUS` 改为三项 + 设置）、`src/screens/Home/Vertical/BottomNav.tsx`、`DrawerNav.tsx`、`Header.tsx`、`Main.tsx`、`Content.tsx`、`src/components/player/PlayerBar/*`（迷你播放条）、`src/navigation/navigation.ts`、`screenNames.ts`、`registerScreens.tsx`
- Create: 新屏幕 `lxm.SettingScreen`（设置改为从抽屉进入的整页）、`lxm.BrowseScreen`（排行榜、歌单广场的容器，参数 `{ kind: 'leaderboard' | 'songlist', source?: LX.OnlineSource, tagId?: string }`）
- Test: `test/navigation/navModel.test.cjs`

**Interfaces:**
- Consumes：Task 1 `migrateNavId`；Task 3 组件。
- Produces：
  - `pushSettingScreen(componentId: string, section?: string)`、`pushBrowseScreen(componentId: string, params)`
  - 首页的 `Content` 只渲染三个视图：`nav_home` → 推荐，`nav_search` → 搜索，`nav_library` → 音乐库。`common.homePageScroll` 设置保留（三页之间滑动切换）
  - 迷你播放条组件 `MiniPlayer`：在 Home 和所有二级屏幕中使用，播放页不使用；背景色来自 `useCoverColor(当前封面)` 的深色版本；底部有 2dp 进度线
  - 抽屉条目：平台账号（网易云 / QQ / 酷狗，显示登录状态，点击进入现有的登录 / 账号动作）、设置、听歌时间、数据同步、一起听、备份与恢复、关于、退出（遵从 `common.isShowExitBtn`）。抽屉位置遵从 `common.drawerLayoutPosition`

- [ ] **Step 1:** 先写入口对照表，交验收方确认后再改界面。
- [ ] **Step 2:** 写失败测试：`three tabs plus drawer entries`、`legacy nav ids open the mapped tab`。
- [ ] **Step 3:** 实现导航、抽屉、迷你播放条和两个新屏幕。此时 BrowseScreen 内部先直接复用现有的排行榜、歌单广场视图，Task 6 再重做。
- [ ] **Step 4:** 三项检查通过；验收方截图检查。
- [ ] **Step 5:** 提交 `feat(ui): three-tab navigation, drawer and mini player`。

### Task 5: 首页（U2）

**Files:**
- Modify: `src/screens/Home/Views/Recommend/index.tsx` 及 `components/*`（`AccountHeader`、`PlatformHub`、`SpecialCards`、`SongSection`、`PlaylistRail`、`ChartRail`）
- Create: `src/screens/Home/Views/Recommend/quickGrid.ts`
- Test: `test/screens/home.test.cjs`

**Interfaces:**
- Produces：`buildQuickGrid(input: { platform: 'wy' | 'tx' | 'kg', loggedIn: boolean, hasDaily: boolean, hasFm: boolean, loveCount: number, recentLists: Array<{ id: string, name: string, cover?: string }> }): Array<{ id: string, kind: 'daily' | 'fm' | 'love' | 'recent' | 'list', title: string, cover?: string }>`。最多 8 项，顺序为每日推荐、私人 FM、喜欢的音乐、最近播放，之后用最近打开的歌单补满；未登录时不出现每日推荐和私人 FM。

**页面：** 顶部为头像 + 平台胶囊（网易云 / QQ 音乐 / 酷狗）；下面是两列快捷网格；再往下按 `recommend.homeSectionOrder` 渲染货架，每个区块带“显示全部”和局部刷新；未登录时显示公开内容和登录卡片。最近播放的完整页改用 U5 模板（Task 8 完成前可以先沿用现有页面）。

- [ ] **Step 1: 写失败测试**：`quick grid order and cap`、`logged out grid hides daily and fm`、`home sections do not reload on tab focus`（模拟标签切换和返回，断言各区块的加载函数没有被再次调用）。
- [ ] **Step 2:** 运行，预期 FAIL。
- [ ] **Step 3:** 实现。
- [ ] **Step 4:** 三项检查通过；验收方截图检查，确认返回后滚动位置不变。
- [ ] **Step 5:** 提交 `feat(ui): Spotify-style home`。

### Task 6: 搜索与浏览（U3）

**Files:**
- Modify: `src/screens/Home/Views/Search/**`、`src/screens/Home/Views/Leaderboard/**`、`src/screens/Home/Views/SongList/**`（作为 `BrowseScreen` 的内容重做）
- Create: `src/screens/Home/Views/Search/browseTiles.ts`
- Test: `test/screens/search.test.cjs`

**Interfaces:**
- Produces：`buildBrowseTiles(input: { leaderboardSources: LX.OnlineSource[], songlistTags: Array<{ id: string, name: string, source: LX.OnlineSource }> }): Array<{ id: string, title: string, color: string, params: BrowseParams }>`。排行榜每个平台一块，排在前面；歌单分类最多 24 块。颜色从固定色板 `BROWSE_TILE_COLORS`（12 色，饱和度适中，深浅模式下文字都清楚）中按 id 哈希选取，保证同一磁贴每次颜色相同。

**页面：** 标题“搜索”+ 醒目搜索框；未输入时显示最近搜索、热门搜索胶囊和“浏览全部”磁贴网格；输入后显示类型胶囊（歌曲 / 歌单）+ 平台选择，结果用 `TrackRow` / `PlaylistRow` 展示。BrowseScreen 中，排行榜为左右切换的榜单胶囊 + 榜单网格，歌单广场为分类胶囊 + 两列封面网格，点进去后都进入 U5 模板。

- [ ] **Step 1: 写失败测试**：`tile colors are stable per id`、`leaderboards come first and tags are capped at 24`。
- [ ] **Step 2–4:** 实现，三项检查通过，验收方截图检查。
- [ ] **Step 5:** 提交 `feat(ui): search with browse tiles and browse pages`。

### Task 7: 音乐库（U4）

**Files:**
- Modify: `src/screens/Home/Views/Mylist/**`（取消左右两栏，改为列表页）
- Create: `src/screens/Home/Views/Mylist/librarySort.ts`
- Test: `test/screens/library.test.cjs`

**Interfaces:**
- Produces：
  - `filterLibraryLists(lists, filter: 'playlist' | 'platform' | 'local' | 'cloud' | null, ctx: { hasLocalSongs(listId: string): boolean }): LibraryItem[]`。`platform` 为平台账号歌单；`local` 包含 ID 为 `archive` 的“已归档”列表，以及含本地文件歌曲的个人歌单；`cloud` 为 WebDAV
  - `sortLibraryLists(items, mode: 'custom' | 'name' | 'created', profiles: Record<string, { createdAt?: number }>): LibraryItem[]`。`custom` 保持存储顺序；`name` 按 `localeCompare(zh)` 排序；`created` 按 `createdAt` 降序，缺失的排在后面。只影响显示，不写回存储
  - 置顶“喜欢的音乐”和“最近播放”，不参与排序

**页面：** 头部为头像 +“音乐库”+ 搜索 + 新建（+）；筛选胶囊；排序行（`list.librarySort`）和列表 / 网格切换（`list.libraryView`）。只有在 `custom` 排序下才能长按拖动排序。“我的 / 外部”分组在 `playlist` 筛选下作为小标题显示。原有的歌单操作（重命名、资料编辑、导入导出、去重、排序歌曲、删除、导入本地歌曲）全部放进歌单“⋮”菜单。点开歌单进入 Task 8 的模板。

- [ ] **Step 1: 写失败测试**：`local filter includes archive and lists with local songs`、`custom sort keeps stored order`、`created sort puts missing dates last`、`sorting never mutates stored lists`。
- [ ] **Step 2–4:** 实现，三项检查通过，验收方截图检查，并按入口对照表逐项核对。
- [ ] **Step 5:** 提交 `feat(ui): library with filters, sorting and list or grid view`。

### Task 8: 歌单详情统一模板（U5）

**Files:**
- Create: `src/screens/ListDetail/`（新屏幕 `lxm.ListDetailScreen`，在 `screenNames.ts`、`registerScreens.tsx`、`navigation.ts` 中注册，提供 `pushListDetailScreen(componentId, params: ListDetailParams)`）
- Modify: `src/screens/SonglistDetail/**`（改为调用新模板，或直接合并进来）、`src/screens/RecentPlay/index.tsx`、首页与浏览页中所有进入歌单的入口
- Test: `test/screens/listDetail.test.cjs`

**Interfaces:**
- Produces：`ListDetailParams = { kind: 'my', listId: string } | { kind: 'online', source: LX.OnlineSource, id: string, info?: ListInfoItem } | { kind: 'platform', ... 沿用现有平台歌单参数 } | { kind: 'virtual', id: 'daily' | 'recent' | 'love' | string } | { kind: 'leaderboard', source: LX.OnlineSource, boardId: string }`。`buildListMeta(songs: LX.Music.MusicInfo[]): { count: number, durationText: string }`。

**页面：** 封面取色渐变头部、约 60% 屏宽的居中大封面、标题、作者 / 来源、两行可展开的简介、“N 首 · 时长”；操作行左侧为收藏 / 编辑资料 / ⋮，右侧为随机播放 + `PlayButton`；滚动后吸顶栏显示标题和小播放按钮。歌曲列表用 `TrackRow`，正在播放的一行用强调色并显示播放中图标。列表内搜索、多选批量操作和定位当前歌曲放在吸顶栏或“⋮”中。当前歌曲按 `source:id` 判断。

- [ ] **Step 1: 写失败测试**：`list meta counts and formats duration`、`active row uses source and id identity`。
- [ ] **Step 2–4:** 实现，并把所有歌单入口接入新模板；三项检查通过；验收方截图检查 5 种类型的歌单（我的、在线、平台、每日推荐、排行榜）。
- [ ] **Step 5:** 提交 `feat(ui): unified playlist detail page`。

### Task 9: 竖屏播放页与全屏歌词（U6）

**Files:**
- Modify: `src/screens/PlayDetail/Vertical/**`、`src/screens/PlayDetail/index.tsx`
- Create: `src/core/player/playModeButtons.ts`
- Test: `test/core/player/playModeButtons.test.cjs`

**Interfaces:**
- Produces：
  - `toggleShuffle(mode: PlayMode, lastNonRandom: PlayMode | null): { mode: PlayMode, lastNonRandom: PlayMode | null }`：`random` 切回 `lastNonRandom ?? 'listLoop'`；其他模式切到 `random`，并把当前模式记为 `lastNonRandom`
  - `cycleRepeat(mode: PlayMode): PlayMode`：依次为 `listLoop → singleLoop → list → none → listLoop`；当前为 `random` 时返回 `listLoop`
  - `describePlayMode(mode): { shuffle: boolean, repeat: 'all' | 'one' | 'off' | 'stopAfter' }`，用于两个按钮的图标与高亮
  - `lastNonRandom` 只存在内存中，不新增设置键

**页面：** 封面取色渐变背景；顶栏为收起箭头、“正在播放 · 来自 {列表名}”、⋮；大封面（宽度为屏宽减 48，圆角 8），左右滑动切歌；歌名、歌手和喜欢按钮；进度条和时间；控制行依次为随机、上一首、大播放按钮（浅底深色图标）、下一首、重复；底行为音质标签 + 音源名、定时退出、分享、队列。往下滚动依次是歌词卡、评论卡、歌曲信息卡。歌词卡点击后进入全屏歌词：当前句为主色、其余半透明，提供翻译 / 罗马音开关、拖动定位和字号调节。原有的悬浮歌词开关、加入歌单、评论、一起听状态都要保留，具体以入口对照表为准。

- [ ] **Step 1: 写失败测试**：`shuffle and repeat buttons map onto the single play mode`（覆盖 5 种模式的全部转换）、`repeat from random goes to list loop`。
- [ ] **Step 2–4:** 实现，三项检查通过；验收方截图检查，并确认通知栏切换模式后两个按钮的显示同步更新。
- [ ] **Step 5:** 提交 `feat(ui): Spotify-style now playing and full-screen lyrics`。

### Task 10: 播放队列、评论、横屏播放页（U7、U8、U9）

**Files:**
- Modify: `src/components/player/PlayQueueModal.tsx`、`src/screens/Comment/**`、`src/screens/PlayDetail/Horizontal/**`
- Test: 沿用现有队列测试（`test/core/player/queue*.test.cjs`）并确保通过；本任务不新增逻辑

**页面：** 队列为全屏底部页，分为“正在播放”“稍后播放”“接下来来自 {列表}”三段，可删除条目、清空“稍后播放”、定位当前歌曲，并保持第一阶段的稳定标识与虚拟列表。评论页用深色列表，顶部有热门 / 最新胶囊。横屏播放页左侧为封面、信息和控制，右侧为歌词。

- [ ] **Step 1–3:** 实现，三项检查通过；验收方在竖屏和横屏下截图检查。
- [ ] **Step 4:** 提交 `feat(ui): queue, comments and landscape now playing`。

### Task 11: 设置重组与存储页（U10）

**Files:**
- Modify: `src/screens/Home/Views/Setting/**`（改为 `lxm.SettingScreen` 的内容：首页为分组列表，点进各分组的子页）；计划一、计划二中新增的音源、缓存、存储界面也统一改用 `SettingRow`
- Create: `src/screens/Home/Views/Setting/sections.ts`
- Test: `test/screens/settingSections.test.cjs`

**Interfaces:**
- Produces：`SETTING_SECTIONS: ReadonlyArray<{ group: 'common' | 'content' | 'connect' | 'system' | 'misc', id: string, titleKey: string, items: string[] }>`。各分组为：常用（通用、外观、播放、歌词）；音乐与内容（音源、列表与搜索、推荐、WebDAV 云盘）；连接（数据同步）；系统（存储与缓存、备份与恢复）；以及听歌时间、关于。`items` 列出每个子页包含的现有设置组件名，保证现有设置项都有归属。

- [ ] **Step 1: 写失败测试**：`every existing setting component is placed exactly once`。测试读取 `src/screens/Home/Views/Setting/settings/**` 下的组件文件名清单，断言每个都在且只在一个 `items` 中出现；外观中被移除的 4 个组件除外，排除清单写在测试里。
- [ ] **Step 2–4:** 实现，三项检查通过；验收方截图检查每个子页。
- [ ] **Step 5:** 提交 `feat(ui): grouped settings with one option per row`。

### Task 12: 横屏首页、全局收尾与交付（U7 首页部分、U11）

**Files:**
- Modify: `src/screens/Home/Horizontal/**`（左侧导航栏 + 右侧内容区 + 底部全宽播放条）、登录二维码弹窗、确认框、提示条、`src/components/common/*` 中仍在使用旧样式的部分
- Create: `docs/superpowers/plans/2026-12-09-delivery.md`（交付记录）

- [ ] **Step 1:** 实现横屏首页布局与全局样式收尾。
- [ ] **Step 2:** 三项检查通过。
- [ ] **Step 3（验收方）：** 构建 arm64-v8a 与 x86_64 Release 包；在 `LX_API34`、`LX_API30` 上按入口对照表完整走一遍；验证升级安装（先装基线 APK 并产生数据，再覆盖安装新包）后歌单、音源、设置、统计都在；撰写交付记录，内容包括提交号、APK 路径与 SHA-256、测试结果、截图目录和未覆盖的环境。
- [ ] **Step 4:** 提交 `feat(ui): landscape home and final polish`。

## 执行记录

所有任务都由 Codex（`gpt-6.2-astra`，推理强度 xhigh）在独立工作树中实现，验收方审阅代码、构建 Release 包，并在 `LX_API34` 上截图核对后才合入。完整的交付证据和最终回归见[交付记录](./2026-12-09-delivery.md)。

| 任务 | 提交 | 结果 |
| --- | --- | --- |
| Task 1 | `102c67a` | 深色与浅色两套配色；原 16 个主题迁移为强调色。对比度不足 3:1 的强调色会自动调整。 |
| Task 2 | `878897a` | 原生渐变视图与封面取色模块 `CoverColor`、`useCoverColor`。 |
| Task 3 | `87829db` | 组件库：`src/components/ui/`。 |
| Task 4 | `09f2cc5`、`577b526`、`0ca37ae` | 入口对照表共 614 个入口。三标签导航、抽屉、迷你播放条。验收中修正两处：迷你播放条因时间行而高度变化，固定为 64dp；抽屉条目没有对齐。记录两项决定：本地歌曲在个人列表中保留换源；竖屏迷你播放条左右滑动切歌。 |
| Task 5 | `85a4275`、`4e12967`、`a2b8f23` | 首页。修正顶栏透明、卡片按钮杂乱；对照表补充首页卡片的长按操作。 |
| Task 6 | `ba5683b` | 搜索页、浏览磁贴与浏览子页。 |
| Task 7 | `444c728` | 音乐库：筛选、排序、列表和网格两种视图。 |
| Task 8 | `09076fe` | 统一的歌单详情模板；变基时保留 Task 6 的 `SonglistDetail`，并补上 `rememberList`。 |
| Task 9 | `dc7aadc` | 竖屏播放页与全屏歌词。合并了两份重复的 `resolveSwipeAction`；从缓存播放时来源显示为“缓存”。 |
| Task 10 | `1dc1acb`、`2519611` | 播放队列、评论、横屏播放页。旋转后播放页布局不切换是原有问题，改用 `useWindowDimensions` 修复；队列“已播放”按钮补上边距。 |
| Task 11 | `67ab308`、`2417089` | 设置按组整理，每行一个选项；变基时合并 45 个新文案键，382 项测试通过。修正三处：开关圆点开启时为白色、关闭时为浅灰；帮助图标紧跟标题，分隔线对齐；“按平台指定音源”的说明移到组标题下。 |
| Task 12 | `d331037`、`31acd90` | 横屏首页与全局收尾（共 97 个文件），393 项测试通过。示例：“Boney M.”归档为 `Boney M.wav`，去掉排行榜的标签行，详情页吸顶播放按钮补 16dp 边距。原生主题提示框遇到无法解析的颜色时回退为系统提示框，不再崩溃。 |
| Task 12 Step 3 | `a4db394`…`600f72f` | 最终回归在两台模拟器上进行，覆盖深色、浅色、1.3 倍字号、横屏，以及从基线覆盖安装。新发现并修复的 10 个问题见交付记录，其中操作菜单回到前台后卡死界面（`608f866`）属于严重问题。最终 420 项测试通过，tsc 和 lint 退出码为 0；双架构 Release 包已验签，SHA-256 见交付记录。 |
