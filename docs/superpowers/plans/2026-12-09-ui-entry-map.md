# 旧功能入口对照表

本表用于计划三 Task 4 Step 1 的改版前验收。当前位置以手机端 `878897a` 为基线，路径从仓库根目录算起。新位置依据[设计 §5.3](../specs/2026-12-09-desktop-sync-spotify-redesign-design.md#53-界面)和[计划三 Task 4–12](2026-12-09-plan3-spotify-style-ui.md)。末列标明接通该入口的任务，待决定项的任务号用于跟进。

**计数口径**　每行是一项可独立验收的入口。短按与长按、按钮与菜单命令、同一次点击在不同上下文执行的不同动作分别记录。同一选择器中只改变参数的语言、平台、排序值，以及按数据生成的词条、标签、歌单和歌曲按入口类型计数。共用组件只列一次基础交互，各页面另列实际业务动作。多个源码位置可共同说明一行。页面按导航顺序排列，所有未定位置集中在[待决定](#待决定)，合计见[统计](#统计)。

**核对基线时的三个差异**

- 竖屏底栏已有五项，抽屉和横屏侧栏另有设置。下载项已经注释，下载占位页没有可用导航入口。抽屉退出按钮实际读取 `common.showExitBtn`，计划 Task 4 写作 `common.isShowExitBtn`。见 `src/screens/Home/Vertical/BottomNav.tsx:14`、`src/config/constant.ts:112`、`src/screens/Home/Vertical/DrawerNav.tsx:108`。
- 我的歌单通过资料编辑中的「上移／下移」调整组内顺序。长按拖动是 U4 在自定义排序模式下安排的新操作。旧侧栏的列表行需要显示事件才能挂载，当前总览的详情返回处理会提前返回。见 `src/screens/Home/Views/Mylist/MyList/ListProfileEdit.tsx:67`、`src/screens/Home/Views/Mylist/index.tsx:79`、`src/screens/Home/Views/Mylist/MusicList/ActiveList.tsx:55`。
- 版本按钮可点击，回调仅将本地版本状态标为最新。已注册的更新弹窗没有来自该按钮的导航调用。背景图等已退役外观项、未挂载的旧设置导航和通用 DorpDownPanel 同样不计入入口。见 `src/screens/Home/Views/Setting/settings/Version.tsx:77`、`src/core/version.ts:15`、`src/navigation/registerScreens.tsx:47`。

## 首页容器 · 竖屏顶栏与翻页

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Vertical/Header.tsx:26` | 点菜单图标 | openMenu → changeMenuVisible(true) | 首页等一级页 → 头像 → 抽屉 | Task 4 |
| `src/screens/Home/Vertical/Header.tsx:38` | 点当前页标题 | openMenu，从标题也能打开抽屉 | 一级页 → 头像 → 抽屉 | Task 4 |
| `src/screens/Home/Vertical/Content.tsx:37` | 从抽屉所在侧边缘滑入，反向滑动或点外侧收起 | DrawerLayoutAndroid 打开或收起 DrawerNav，方向读 common.drawerLayoutPosition | 一级页 → 侧边抽屉 | Task 4 |
| `src/screens/Home/Vertical/Main.tsx:309` | 左右滑动切页 | onPageSelected → setNavActiveId，受 common.homePageScroll 控制 | 首页／搜索／音乐库之间左右滑动 | Task 4 |

## 首页底部导航 · 竖屏

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Vertical/BottomNav.tsx:14`、`src/screens/Home/Vertical/BottomNav.tsx:37` | 推荐 | setNavActiveId('nav_recommend') | 首页 | Task 4 |
| `src/screens/Home/Vertical/BottomNav.tsx:15`、`src/screens/Home/Vertical/BottomNav.tsx:37` | 搜索 | setNavActiveId('nav_search') | 搜索 | Task 4 |
| `src/screens/Home/Vertical/BottomNav.tsx:16`、`src/screens/Home/Vertical/BottomNav.tsx:37` | 歌单 | setNavActiveId('nav_songlist') | 搜索 → 浏览全部 → 歌单广场 | Task 4 |
| `src/screens/Home/Vertical/BottomNav.tsx:17`、`src/screens/Home/Vertical/BottomNav.tsx:37` | 排行榜 | setNavActiveId('nav_top') | 搜索 → 浏览全部 → 排行榜 | Task 4 |
| `src/screens/Home/Vertical/BottomNav.tsx:18`、`src/screens/Home/Vertical/BottomNav.tsx:37` | 我的 | setNavActiveId('nav_love') | 音乐库 | Task 4 |

## 首页抽屉 · 竖屏

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Vertical/DrawerNav.tsx:136`、`src/config/constant.ts:107` | 推荐 | 收起抽屉，setNavActiveId('nav_recommend') | 首页 | Task 4 |
| `src/screens/Home/Vertical/DrawerNav.tsx:136`、`src/config/constant.ts:108` | 搜索 | 收起抽屉，setNavActiveId('nav_search') | 搜索 | Task 4 |
| `src/screens/Home/Vertical/DrawerNav.tsx:136`、`src/config/constant.ts:109` | 歌单 | 收起抽屉，setNavActiveId('nav_songlist') | 搜索 → 浏览全部 → 歌单广场 | Task 4 |
| `src/screens/Home/Vertical/DrawerNav.tsx:136`、`src/config/constant.ts:110` | 排行榜 | 收起抽屉，setNavActiveId('nav_top') | 搜索 → 浏览全部 → 排行榜 | Task 4 |
| `src/screens/Home/Vertical/DrawerNav.tsx:136`、`src/config/constant.ts:111` | 我的列表 | 收起抽屉，setNavActiveId('nav_love') | 音乐库 | Task 4 |
| `src/screens/Home/Vertical/DrawerNav.tsx:136`、`src/config/constant.ts:113` | 设置 | 收起抽屉，setNavActiveId('nav_setting') | 抽屉 → 设置 | Task 4 |
| `src/screens/Home/Vertical/DrawerNav.tsx:144` | 退出应用（开启显示退出按钮时） | confirmDialog。确认调用 exitApp('Exit Btn')，取消留在应用 | 抽屉 → 退出 → 确认 | Task 4 |

## 首页侧栏 · 横屏

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Horizontal/Aside.tsx:136`、`src/config/constant.ts:107` | 推荐 | setNavActiveId('nav_recommend') | 横屏左侧导航 → 首页 | Task 12 |
| `src/screens/Home/Horizontal/Aside.tsx:136`、`src/config/constant.ts:108` | 搜索 | setNavActiveId('nav_search') | 横屏左侧导航 → 搜索 | Task 12 |
| `src/screens/Home/Horizontal/Aside.tsx:136`、`src/config/constant.ts:109` | 歌单 | setNavActiveId('nav_songlist') | 搜索 → 浏览全部 → 歌单广场 | Task 12 |
| `src/screens/Home/Horizontal/Aside.tsx:136`、`src/config/constant.ts:110` | 排行榜 | setNavActiveId('nav_top') | 搜索 → 浏览全部 → 排行榜 | Task 12 |
| `src/screens/Home/Horizontal/Aside.tsx:136`、`src/config/constant.ts:111` | 我的列表 | setNavActiveId('nav_love') | 横屏左侧导航 → 音乐库 | Task 12 |
| `src/screens/Home/Horizontal/Aside.tsx:136`、`src/config/constant.ts:113` | 设置 | setNavActiveId('nav_setting') | 抽屉 → 设置 | Task 12 |
| `src/screens/Home/Horizontal/Aside.tsx:143` | 退出应用（开启显示退出按钮时） | confirmDialog。确认调用 exitApp('Exit Btn')，取消留在应用 | 抽屉 → 退出 → 确认 | Task 12 |

## 推荐首页 · 网易云快捷卡与货架

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Views/Recommend/components/PlatformHub.tsx:31`、`src/screens/Home/Views/Recommend/index.tsx:121` | 切换网易云音乐／QQ 音乐／酷狗音乐 | setProvider，网易云显示 NeteaseHome，其余显示 PlatformHub | 首页 → 顶部平台胶囊 | Task 5 |
| `src/screens/Home/Views/Recommend/index.tsx:112` | 加载失败后重试 | refresh 重新请求首页数据 | 首页 → 加载失败提示 → 重试 | Task 5 |
| `src/screens/Home/Views/Recommend/components/SpecialCards.tsx:58` | 点每日推荐卡 | handleOpen → openSonglist → pushSonglistDetailScreen | 首页 → 快捷网格 → 每日推荐详情 | Task 5 |
| `src/screens/Home/Views/Recommend/components/SpecialCards.tsx:79` | 每日推荐卡播放／暂停 | handleToggleDaily：首次 playDailyRecommend，同一列表切换 play／pause | 首页 → 每日推荐 → 播放控件 | Task 5 |
| `src/screens/Home/Views/Recommend/components/SpecialCards.tsx:58` | 点私人 FM 卡 | handleOpen → enterPrivateFmMode，进入连续播放 | 首页 → 快捷网格 → 私人 FM | Task 5 |
| `src/screens/Home/Views/Recommend/components/SpecialCards.tsx:79` | 私人 FM 卡播放／暂停 | handleTogglePrivateFm 初次进入 FM，已激活时暂停／续播 | 首页 → 私人 FM → 播放控件 | Task 5 |
| `src/screens/Home/Views/Recommend/components/SpecialCards.tsx:58` | 点私人雷达卡 | openSonglist(card) 打开私人雷达歌单 | 首页 → 网易云雷达歌单货架 → 歌单详情 | Task 5 |
| `src/screens/Home/Views/Recommend/components/SpecialCards.tsx:79` | 私人雷达卡播放／暂停 | handleTogglePlaylist → playSonglist，相同歌单则暂停／续播 | 首页 → 私人雷达封面右下角 → 播放／暂停 | Task 5 |
| `src/screens/Home/Views/Recommend/components/SpecialCards.tsx:194` | 横滑浏览多个快捷卡 | 横向 FlatList 移到其他卡 | 首页 → 快捷网格浏览 | Task 5 |
| `src/screens/Home/Views/Recommend/components/PlaylistRail.tsx:58` | 横滑浏览雷达、每日分类或推荐歌单 | 滑动当前货架的 FlatList | 首页 → 对应歌单货架 | Task 5 |
| `src/screens/Home/Views/Recommend/components/PlaylistRail.tsx:29` | 点雷达／每日分类／推荐歌单卡 | handlePress → pushSonglistDetailScreen，带入歌单资料 | 首页 → 对应货架 → 歌单详情 | Task 5 |
| `src/screens/Home/Views/Recommend/components/PlaylistRail.tsx:50` | 每日分类旁的偏好按钮 | openRecommendSettings 指定 recommend 分组并打开设置 | 首页 → 每日分类偏好 → 设置 → 推荐 | Task 5 |
| `src/screens/Home/Views/Recommend/components/ChartRail.tsx:52` | 横滑浏览榜单卡 | 横向 FlatList 展示后续榜单 | 首页 → 排行榜货架 | Task 5 |
| `src/screens/Home/Views/Recommend/components/ChartRail.tsx:20` | 点网易云榜单卡 | pushSonglistDetailScreen，以 wy 和榜单 ID 打开 | 首页 → 排行榜货架 → 榜单详情 | Task 5 |
| `src/screens/Home/Views/Recommend/components/SongSection.tsx:35` | 点风格、相似歌曲或最近播放中的歌曲 | handlePlay → setTempList → playList(TEMP, index) | 首页 → 对应歌曲货架 → 点按歌曲卡片 | Task 5 |
| `src/screens/Home/Views/Recommend/components/SongSection.tsx:45` | 点歌曲爱心 | addListMusics 将歌曲加入 LOVE | 首页 → 长按歌曲卡片 → ActionSheet → 收藏歌曲／从喜欢的音乐移除 | Task 5 |
| `src/screens/Home/Views/Recommend/components/SongSection.tsx:70`、`src/screens/Home/Views/Recommend/index.tsx:105` | 最近播放「查看全部」 | setRecentVisible(true)，打开 RecentPlay | 首页 → 快捷网格／最近播放货架 → 最近播放详情 | Task 5 |
| `src/screens/Home/Views/Recommend/components/SongSection.tsx:72` | 风格、相似歌曲区块刷新 | onRefresh 当前接首页 refresh。新货架需按区块请求 | 首页 → 对应货架 → 刷新 | Task 5 |
| `src/screens/Home/Views/Recommend/components/SongSection.tsx:76` | 播放本区全部歌曲 | playAll → setTempList → playList(TEMP, 0) | 首页 → 歌曲货架 → 播放全部 | Task 5 |

## 平台账号 · 登录、二维码与退出

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Views/Recommend/components/AccountHeader.tsx:23` | 点未登录网易云头像 | setLoginVisible(true) 打开 LoginQrModal | 首页 → 头像 → 抽屉 → 平台账号 → 网易云 | Task 4 |
| `src/screens/Home/Views/Recommend/components/AccountHeader.tsx:39` | 网易云登录按钮 | setLoginVisible(true) | 首页 → 未登录卡片 → 网易云登录 | Task 5 |
| `src/screens/Home/Views/Recommend/components/PlatformHub.tsx:81` | 平台歌单页登录网易云 | setVisible(true)，显示 LoginQrModal | 抽屉 → 平台账号／音乐库 → 平台歌单 → 网易云登录 | Task 4 |
| `src/screens/Home/Views/Recommend/components/PlatformHub.tsx:79` | 本机 QQ 授权 | openQQ(false) → loginQQ(false) | 抽屉 → 平台账号 → QQ 音乐 → 本机授权 | Task 4 |
| `src/screens/Home/Views/Recommend/components/PlatformHub.tsx:80` | 其他设备扫码授权 QQ | openQQ(true) → loginQQ(true) | 抽屉 → 平台账号 → QQ 音乐 → 其他设备扫码 | Task 4 |
| `src/screens/Home/Views/Recommend/components/PlatformHub.tsx:81` | 登录酷狗音乐 | setVisible(true)，创建并轮询酷狗二维码 | 抽屉 → 平台账号 → 酷狗 → 扫码 | Task 4 |
| `src/screens/Home/Views/Recommend/components/LoginQrModal.tsx:147` | 刷新网易云二维码 | 增加 refreshKey，重新创建并轮询 | 网易云登录弹窗 → 刷新二维码 | Task 12 |
| `src/screens/Home/Views/Recommend/components/LoginQrModal.tsx:150` | 关闭网易云登录 | onClose 关闭弹窗并清理轮询 | 网易云登录弹窗 → 关闭 | Task 12 |
| `src/screens/Home/Views/Recommend/components/LoginQrModal.tsx:135`、`src/screens/Home/Views/Recommend/components/LoginQrModal.tsx:134` | 点网易云二维码遮罩／系统返回 | onClose，离开登录流程 | 网易云登录弹窗 → 遮罩／返回 | Task 12 |
| `src/screens/Home/Views/Recommend/components/PlatformHub.tsx:90` | 刷新酷狗二维码 | setRefresh 触发 createKugouLoginQr | 酷狗登录弹窗 → 刷新二维码 | Task 12 |
| `src/screens/Home/Views/Recommend/components/PlatformHub.tsx:90`、`src/screens/Home/Views/Recommend/components/PlatformHub.tsx:85` | 取消酷狗扫码／系统返回 | close → setVisible(false)，清理时 cancelPlatformLogin | 酷狗登录弹窗 → 取消／返回 | Task 12 |
| `src/screens/Home/Views/Recommend/components/PlatformHub.tsx:226` | 退出当前平台账号 | logout → exitPlatformRadio、logoutPlatform，关闭当前详情 | 抽屉 → 平台账号 → 对应平台 → 退出账号 | Task 4 |

## QQ 音乐授权窗口

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `android/app/src/main/java/cn/kuwo/player/platform/PlatformLogin.java:130` | 刷新授权页／二维码 | 重新加载当前授权 URL，沿用本机授权或扫码模式 | 抽屉 → 平台账号 → QQ 音乐 → 授权窗口 → 刷新 | Task 12 |
| `android/app/src/main/java/cn/kuwo/player/platform/PlatformLogin.java:119`、`android/app/src/main/java/cn/kuwo/player/platform/PlatformLogin.java:122` | 取消登录／关闭授权窗口 | finish(null, null) 结束本次授权 | QQ 音乐授权窗口 → 取消／返回 | Task 12 |

## 平台推荐货架 · QQ 音乐与酷狗

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Views/Recommend/components/PlatformHub.tsx:195` | 刷新本模块 | setRefresh → getPlatformRecommendation(provider, module.id) | 首页 → 当前平台货架 → 刷新 | Task 5 |
| `src/screens/Home/Views/Recommend/components/PlatformHub.tsx:197` | 播放全部 | play(0) → setTempList 后从头播放 | 首页 → 平台歌曲货架 → 播放全部 | Task 5 |
| `src/screens/Home/Views/Recommend/components/PlatformHub.tsx:197` | 连续播放（模块支持时） | play(0, true) → enterPlatformRadio，续取推荐 | 首页 → 当前平台推荐货架 → 连续播放 | Task 5 |
| `src/screens/Home/Views/Recommend/components/PlatformHub.tsx:197` | 查看全部歌曲／收起 | setExpanded 切换前六首与全部歌曲 | 首页 → 歌曲货架 → 显示全部／返回 | Task 5 |
| `src/screens/Home/Views/Recommend/components/PlatformHub.tsx:199` | 点推荐歌曲 | play(index) 从所选歌曲开始 | 首页 → 平台货架 → 点按歌曲卡片 | Task 5 |
| `src/screens/Home/Views/Recommend/components/PlatformHub.tsx:202` | 点推荐歌单 | onOpen → setDetail(playlist) | 首页 → 平台歌单货架 → 平台歌单详情 | Task 5 |
| `src/screens/Home/Views/Recommend/components/PlatformHub.tsx:203` | 查看全部歌单／收起 | setExpanded 切换前六张与全部歌单 | 首页 → 平台歌单货架 → 显示全部／返回 | Task 5 |

## 平台歌单 · 目录与详情

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Views/Recommend/components/PlatformHub.tsx:240` | 返回我的平台歌单入口／系统返回 | setVisible(false) 收起平台目录 | 音乐库 → 平台歌单 → 返回 | Task 7 |
| `src/screens/Home/Views/Recommend/components/PlatformHub.tsx:31`、`src/screens/Home/Views/Recommend/components/PlatformHub.tsx:240` | 在我的平台歌单内切换平台 | setProvider，重建对应账号的目录 | 音乐库 → 平台歌单 → 网易云／QQ／酷狗 | Task 7 |
| `src/screens/Home/Views/Recommend/components/PlatformHub.tsx:155` | 刷新创建的歌单 | refreshPlatformPlaylists(provider, 'created') | 音乐库 → 平台歌单 → 创建的歌单 → 刷新 | Task 7 |
| `src/screens/Home/Views/Recommend/components/PlatformHub.tsx:155` | 刷新收藏的歌单 | refreshPlatformPlaylists(provider, 'collected') | 音乐库 → 平台歌单 → 收藏的歌单 → 刷新 | Task 7 |
| `src/screens/Home/Views/Recommend/components/PlatformHub.tsx:158` | 点创建／收藏的歌单 | onOpen，按 sourceListId 打开 PlatformPlaylistDetail | 音乐库 → 平台歌单 → 统一详情 | Task 8 |
| `src/screens/Home/Views/Recommend/components/PlatformHub.tsx:129` | 刷新完整歌单 | setRefresh → refreshPlatformSongs 拉取完整歌曲列表 | 平台歌单详情 → 刷新 | Task 8 |
| `src/screens/Home/Views/Recommend/components/PlatformHub.tsx:129` | 播放全部可播歌曲 | play(list.findIndex(isPlayable))，跳过不可播歌曲 | 平台歌单详情 → 大播放按钮 | Task 8 |
| `src/screens/Home/Views/Recommend/components/PlatformHub.tsx:129` | 复制到本地 | copy → createList、applyListProfiles，把可播歌曲及资料复制到个人歌单 | 平台歌单详情 → ⋮ → 复制到本地歌单 | Task 8 |
| `src/screens/Home/Views/Recommend/components/PlatformHub.tsx:132` | 点可播的歌曲 | play(index) → setTempList、playList | 平台歌单详情 → 歌曲行 | Task 8 |
| `src/screens/Home/Views/Recommend/components/PlatformHub.tsx:128`、`src/screens/Home/Views/Recommend/components/PlatformHub.tsx:127` | 返回／系统返回 | onClose，回到来源货架或目录 | 平台歌单详情 → 返回原页 | Task 8 |

## 搜索 · 输入、联想与空白页

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Views/Search/HeaderBar/SearchInput.tsx:70` | 点搜索框 | onShowTipList 显示已有联想，输入框获得焦点 | 搜索 → 搜索框 | Task 6 |
| `src/screens/Home/Views/Search/HeaderBar/SearchInput.tsx:65` | 输入关键词 | handleChangeText → onTipSearch → TipList.search。按当前来源查询联想 | 搜索 → 输入态 → 联想词 | Task 6 |
| `src/screens/Home/Views/Search/HeaderBar/SearchInput.tsx:68` | 键盘搜索 | handleSubmit → handleSearch，保存历史、收键盘并 loadList | 搜索 → 提交关键词 → 结果 | Task 6 |
| `src/screens/Home/Views/Search/HeaderBar/SearchInput.tsx:69` | 清空搜索框 | handleClearText → onChangeText('')、onSubmit('')，恢复空白页 | 搜索 → 输入框清除按钮 → 浏览页 | Task 6 |
| `src/screens/Home/Views/Search/HeaderBar/SearchInput.tsx:67` | 离开输入框 | onBlur → handleHideTipList | 搜索 → 退出联想 | Task 6 |
| `src/screens/Home/Views/Search/TipList.tsx:101` | 点联想词 | onSearch(item)，用该词执行搜索 | 搜索 → 联想结果行 | Task 6 |
| `src/screens/Home/Views/Search/TipList.tsx:116`、`src/components/SearchTipList/index.tsx:115` | 点联想列表外空白 | onPressBg → setList([])，关闭候选项 | 搜索 → 联想层空白处 | Task 6 |
| `src/screens/Home/Views/Search/BlankView/HistorySearch.tsx:24` | 点历史搜索词 | onSearch(keyword) 复用搜索流程 | 搜索 → 最近搜索 → 词条 | Task 6 |
| `src/screens/Home/Views/Search/BlankView/HistorySearch.tsx:25` | 长按历史词 | handleRemove → removeHistoryWord(index) | 搜索 → 最近搜索 → 长按删除单项 | Task 6 |
| `src/screens/Home/Views/Search/BlankView/HistorySearch.tsx:83` | 清空搜索历史 | handleClear → clearHistoryList()、setList([]) | 搜索 → 最近搜索 → 清空 | Task 6 |
| `src/screens/Home/Views/Search/BlankView/HotSearch.tsx:28` | 点热门搜索词 | onSearch(keyword) | 搜索 → 热门搜索 → 词条 | Task 6 |

## 搜索 · 结果类型与平台

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Views/Search/SearchTypeSelector.tsx:41` | 歌曲 | handleTypeChange('music') → searchTypeChanged，重新加载歌曲结果 | 搜索 → 类型胶囊 → 歌曲 | Task 6 |
| `src/screens/Home/Views/Search/SearchTypeSelector.tsx:41` | 歌单 | handleTypeChange('songlist') → searchTypeChanged，重新加载歌单结果 | 搜索 → 类型胶囊 → 歌单 | Task 6 |
| `src/screens/Home/Views/Search/HeaderBar/index.tsx:57`、`src/components/common/DorpDownMenu.tsx:37` | 打开平台选择菜单 | SourceSelector 以当前类型的 sources 构造菜单 | 搜索 → 结果页 → 平台选择 | Task 6 |
| `src/screens/Home/Views/Search/HeaderBar/index.tsx:57`、`src/components/SourceSelector.tsx:58` | 选择来源（酷我／酷狗／QQ／网易／咪咕／聚合 all，按类型能力生成） | handleChangeSource → handleSourceChange → saveSearchSetting 并重载相应结果 | 搜索 → 平台选择 → 指定平台或聚合搜索 | Task 6 |

## 搜索歌单结果与歌单广场 · 通用歌单卡

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Views/SongList/components/Songlist/ListItem.tsx:29` | 点歌单封面 | handleOpenDetail → pushSonglistDetailScreen(item) | 搜索结果或歌单广场 → 歌单卡封面 → 歌单详情 | Task 6 |
| `src/screens/Home/Views/SongList/components/Songlist/ListItem.tsx:34` | 点歌单标题资料区 | 同一 handleOpenDetail，将歌单及来源传入详情页 | 搜索结果或歌单广场 → 歌单卡标题 → 歌单详情 | Task 6 |
| `src/screens/Home/Views/SongList/components/Songlist/List.tsx:75`、`src/screens/Home/Views/Search/SonglistList.tsx:84`、`src/screens/Home/Views/SongList/List.tsx:79` | 下拉刷新歌单结果 | 各自的 handleRefresh 重新取第一页 | 搜索歌单结果／歌单广场 → 下拉刷新 | Task 6 |
| `src/screens/Home/Views/SongList/components/Songlist/List.tsx:170`、`src/screens/Home/Views/Search/SonglistList.tsx:85`、`src/screens/Home/Views/SongList/List.tsx:80` | 滑到歌单列表底部 | idle 时 handleLoadMore → 获取下一页 | 搜索歌单结果／歌单广场 → 滚动加载 | Task 6 |
| `src/screens/Home/Views/SongList/components/Songlist/List.tsx:195` | 点列表底部的错误提示 | 仅 list_error 时调用 onLoadMore，重试分页 | 搜索歌单结果／歌单广场 → 页尾重试 | Task 6 |

## 歌单广场 · 来源、排序、分类与按链接打开

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Views/SongList/HeaderBar/SourceSelector.tsx:36`、`src/components/common/DorpDownMenu.tsx:37` | 打开歌单来源菜单 | 读取 songlistState.sources 并展示每个支持歌单的平台 | 搜索 → 浏览全部 → 歌单广场 → 平台选择 | Task 6 |
| `src/screens/Home/Views/SongList/HeaderBar/index.tsx:53`、`src/components/SourceSelector.tsx:58` | 选酷我／酷狗／QQ／网易／咪咕 | onSourceChange 清空分类，取新来源默认排序并重新 loadList | 歌单广场 → 平台选择 → 对应平台 | Task 6 |
| `src/screens/Home/Views/SongList/HeaderBar/SortTab.tsx:47` | 切换排序（按平台显示推荐、最热、最新、热藏、飙升） | handleSortChange → saveSongListSetting、loadList | 歌单广场 → 排序胶囊 | Task 6 |
| `src/screens/Home/Views/SongList/HeaderBar/Tag/CurrentTagBtn.tsx:28` | 点当前分类 | handleShowList → showSonglistTagList 打开标签抽屉 | 歌单广场 → 分类选择 | Task 6 |
| `src/screens/Home/Views/SongList/index.tsx:45` | 从设置指定的一侧滑出／收起标签抽屉 | DrawerLayoutFixed 展开／收起抽屉，标签内容在首次点击当前分类触发 showSonglistTagList 后加载 | 歌单广场 → 分类胶囊及完整分类 | Task 6 |
| `src/screens/Home/Views/SongList/TagList/TagGroup.tsx:37` | 选默认分类或平台返回的标签 | handleTagChange → hideSonglistTagList、存标签并重载歌单 | 歌单广场 → 全部分类／具体标签 | Task 6 |

## 排行榜 · 榜单选择与操作

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Views/Leaderboard/Vertical/HeaderBar/ActiveListName.tsx:26` | 点当前榜单名称（竖屏） | onShowBound → openDrawer，显示 BoardsList | 搜索 → 浏览全部 → 排行榜 → 榜单选择 | Task 6 |
| `src/screens/Home/Views/Leaderboard/Vertical/index.tsx:123` | 竖屏滑出／收起榜单抽屉 | DrawerLayoutFixed 显示或收起当前来源的榜单列表 | 排行榜 → 榜单胶囊／网格 | Task 6 |
| `src/screens/Home/Views/Leaderboard/Vertical/HeaderBar/SourceSelector.tsx:36`、`src/screens/Home/Views/Leaderboard/Horizontal/LeftBar.tsx:72` | 打开平台菜单（竖屏顶栏、横屏左栏） | SourceSelector → DorpDownMenu 展开来源 | 排行榜 → 平台选择 | Task 6 |
| `src/screens/Home/Views/Leaderboard/Vertical/HeaderBar/SourceSelector.tsx:36`、`src/screens/Home/Views/Leaderboard/Horizontal/LeftBar.tsx:72`、`src/components/SourceSelector.tsx:58` | 选择榜单平台（酷我／酷狗／QQ／网易／咪咕） | onSourceChange → getBoardsList，选择新来源首榜并更新歌曲 | 排行榜 → 对应平台胶囊 | Task 6 |
| `src/screens/Home/Views/Leaderboard/BoardsList/ListItem.tsx:43` | 点榜单名称 | onBoundChange(item) → 加载该榜歌曲 | 排行榜 → 榜单卡 → 榜单详情 | Task 6 |
| `src/screens/Home/Views/Leaderboard/BoardsList/ListItem.tsx:42` | 长按榜单名称 | setPosition → onShowMenu，打开所按榜的菜单 | 排行榜 → 榜单卡长按／⋮ → 底部菜单 | Task 6 |
| `src/screens/Home/Views/Leaderboard/BoardsList/ListMenu.tsx:46` | 播放该榜单 | onPlay → handlePlay 载入临时列表，补全歌曲 | 榜单卡 ⋮ → 播放／榜单详情 → 大播放按钮 | Task 6 |
| `src/screens/Home/Views/Leaderboard/BoardsList/ListMenu.tsx:47` | 收藏该榜单 | onCollect → handleCollect → createList。重复时确认后 syncSourceList | 榜单卡 ⋮ → 收藏／榜单详情 → 收藏 | Task 6 |

## 搜索页的在线歌曲结果

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/components/OnlineList/ListItem.tsx:64`、`src/components/OnlineList/List.tsx:154`、`src/screens/Home/Views/Search/MusicList.tsx:81` | 点在线歌曲行（普通模式） | 将该曲加入试听列表并从该曲播放 | 搜索 → 歌曲结果 → 歌曲行 | Task 6 |
| `src/components/OnlineList/ListItem.tsx:64`、`src/components/OnlineList/List.tsx:170` | 长按歌曲进入多选 | 选中当前歌曲并打开多选栏 | 搜索 → 歌曲结果 → 歌曲长按 / ⋮ → 多选 | Task 6 |
| `src/components/OnlineList/ListItem.tsx:81` | 点歌曲行 ⋮ | 传入当前曲及所选歌曲，打开操作菜单 | 搜索 → 歌曲结果 → 歌曲行 ⋮ / 长按 → 底部菜单 | Task 6 |
| `src/components/OnlineList/MultipleModeBar.tsx:118` | 多选栏「单选」模式 | 改为逐首勾选 | 搜索歌曲结果 → 多选栏 → 单选 | Task 6 |
| `src/components/OnlineList/ListItem.tsx:64`、`src/components/OnlineList/List.tsx:122` | 单选模式点歌曲行 | 切换该曲的勾选状态 | 搜索歌曲结果 → 多选 → 歌曲行 | Task 6 |
| `src/components/OnlineList/MultipleModeBar.tsx:121` | 多选栏「区间」模式 | 改为按起点和终点选择 | 搜索歌曲结果 → 多选栏 → 区间 | Task 6 |
| `src/components/OnlineList/ListItem.tsx:64`、`src/components/OnlineList/List.tsx:134` | 区间模式点歌曲行 | 选择起点至所点行，支持反向区间，点回起点清空 | 搜索歌曲结果 → 区间多选 → 歌曲行 | Task 6 |
| `src/components/OnlineList/MultipleModeBar.tsx:125` | 全选 / 取消全选 | 选择已加载的全部歌曲或清空 | 搜索 → 歌曲结果 → 多选栏 → 全选 | Task 6 |
| `src/components/OnlineList/MultipleModeBar.tsx:128` | 退出多选 | 关闭多选栏并清空勾选 | 搜索 → 歌曲结果 → 多选栏 → 退出 | Task 6 |
| `src/components/OnlineList/ListMenu.tsx:53`、`src/components/OnlineList/listAction.ts:13` | 播放 | 将当前曲加到试听列表并播放 | 搜索 → 歌曲结果 → 歌曲 ⋮ → 播放 | Task 6 |
| `src/components/OnlineList/ListMenu.tsx:54`、`src/components/OnlineList/listAction.ts:20` | 稍后播放 | 单曲或已选多首加入稍后播放队列 | 搜索 → 歌曲结果 → 歌曲 ⋮ / 多选操作 → 稍后播放 | Task 6 |
| `src/components/OnlineList/ListMenu.tsx:56`、`src/components/OnlineList/index.tsx:73` | 添加到歌单 | 按勾选状态打开单曲或批量歌单选择器 | 搜索 → 歌曲结果 → 歌曲 ⋮ / 多选操作 → 添加到歌单 | Task 6 |
| `src/components/OnlineList/ListMenu.tsx:57`、`src/components/OnlineList/listAction.ts:30` | 分享歌曲 | 按分享设置分享当前曲 | 搜索 → 歌曲结果 → 歌曲 ⋮ → 分享 | Task 6 |
| `src/components/OnlineList/ListMenu.tsx:58`、`src/components/OnlineList/listAction.ts:34` | 歌曲详情页 | 有平台详情地址时打开外部页面 | 搜索 → 歌曲结果 → 歌曲 ⋮ → 歌曲详情页 | Task 6 |
| `src/components/OnlineList/ListMenu.tsx:59` | 不喜欢 | 对当前行单曲打开确认提示，命中现有规则时禁用 | 搜索歌曲结果 → 歌曲 ⋮ → 不喜欢 | Task 6 |
| `src/components/OnlineList/listAction.ts:41`、`src/utils/tools.ts:185` | 确认不喜欢 | 按歌名和歌手加入规则，当前播放若命中则跳过 | 搜索歌曲结果 → 不喜欢提示 → 确认 | Task 6 |
| `src/components/OnlineList/listAction.ts:41`、`src/utils/tools.ts:179` | 取消不喜欢 | 关闭提示并保留现有规则 | 搜索歌曲结果 → 不喜欢提示 → 取消 | Task 6 |
| `src/components/OnlineList/List.tsx:206`、`src/screens/Home/Views/Search/MusicList.tsx:55` | 下拉刷新歌曲结果 | 重新取第一页 | 搜索 → 歌曲结果 → 列表下拉 | Task 6 |
| `src/components/OnlineList/List.tsx:250`、`src/screens/Home/Views/Search/MusicList.tsx:67` | 滑到列表末尾 | 空闲且有更多页时续取下一页 | 搜索 → 歌曲结果 → 列表尾部 | Task 6 |
| `src/components/OnlineList/List.tsx:274` | 点加载失败提示 | 调用 onLoadMore 重试失败页 | 搜索 → 歌曲结果 → 页尾重试 | Task 6 |

## 音乐库与歌单管理

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Views/Mylist/index.tsx:80`、`src/screens/Home/Views/Recommend/components/PlatformHub.tsx:240` | 平台歌单 · 网易云 / QQ / 酷狗 | 打开可切换平台的账号歌单页 | 音乐库 → 平台歌单筛选 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/List.tsx:84` | 点歌单封面或名称 | setActiveList 后展示所选歌单，可选我的收藏、WebDAV 和分组内用户歌单 | 音乐库 → 喜欢的音乐、云盘或对应歌单 → 歌单详情 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/List.tsx:203`、`src/screens/Home/Views/Mylist/MyList/List.tsx:172` | 滚动歌单总览 | 保存总览位置，再次挂载时恢复 | 音乐库 → 歌单列表或网格 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/List.tsx:96` | 歌单行 ⋮ | 打开当前歌单菜单，按歌单类型启用操作 | 音乐库 → 歌单行 ⋮ 或长按 → 底部菜单 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/List.tsx:177` | 点“我的 / 外部”分组标题 | setGroupCollapsed 折叠或展开并记住选择 | 音乐库 → 歌单筛选 → 分组标题 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListMenu.tsx:100` | 新建列表 | 在当前歌单附近新建，打开名称输入框 | 音乐库头部 ＋ 或歌单 ⋮ → 新建 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListNameEdit.tsx:40` | 输入歌单名称（新建或重命名） | 编辑待保存的名称 | 新建 / 重命名歌单 → 名称输入框 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListNameEdit.tsx:117` | 确认名称 | 处理非空名称，创建歌单或更新已有歌单名称 | 新建 / 重命名歌单 → 确认 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListNameEdit.tsx:102`、`src/utils/tools.ts:185` | 确认使用重复歌单名 | 新建时遇到同名歌单，确认后继续创建 | 新建歌单 → 重名提示 → 确认 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListNameEdit.tsx:102`、`src/utils/tools.ts:179` | 取消使用重复歌单名 | 结束本次同名创建 | 新建歌单 → 重名提示 → 取消 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListMenu.tsx:101` | 重命名 | 读取所选用户歌单的名称，打开编辑框 | 音乐库 → 歌单 ⋮ → 重命名 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListMenu.tsx:102` | 编辑资料 | 读取所选用户歌单的封面、简介和分组 | 音乐库 → 歌单 ⋮ → 编辑资料，或自有歌单详情 → 编辑资料 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListProfileEdit.tsx:52` | 保存歌单资料 | 校验封面地址并调用 applyListProfiles | 歌单资料编辑 → 确认 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListProfileEdit.tsx:56` | 编辑封面地址 | 更新封面 URL，保存时验证地址 | 歌单资料编辑 → 封面地址 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListProfileEdit.tsx:58` | 编辑简介 | 修改歌单描述 | 歌单资料编辑 → 简介 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListProfileEdit.tsx:61` | 选择“我的”或“外部”分组 | 修改待保存的 group | 歌单资料编辑 → 分组 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListProfileEdit.tsx:67` | 组内上移 | 立即保存资料并将歌单上移一位 | 音乐库自定义排序 → 歌单资料 → 上移 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListProfileEdit.tsx:68` | 组内下移 | 立即保存资料并将歌单下移一位 | 音乐库自定义排序 → 歌单资料 → 下移 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListMenu.tsx:103` | 排序歌曲（云盘禁用） | 打开列表内歌曲排序表单 | 音乐库 → 歌单 ⋮ → 排序歌曲 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListMusicSort.tsx:64` | 排序字段 | 选择歌曲名、艺术家、专辑名、时长或歌曲来源平台。随机乱序时禁用 | 排序歌曲 → 排序字段 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListMusicSort.tsx:70` | 排序类别 | 选择升序、降序或随机乱序 | 排序歌曲 → 排序类别 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListMusicSort.tsx:139` | 确认排序 | 按选定字段和类别调用 updateListMusicPosition，保存歌单内的歌曲顺序 | 排序歌曲 → 确认 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListMenu.tsx:104`、`src/screens/Home/Views/Mylist/MyList/DuplicateMusic.tsx:118` | 重复歌曲（云盘禁用） | filterDuplicateMusic 筛出重复项并分组 | 音乐库 → 歌单 ⋮ → 重复歌曲 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/DuplicateMusic.tsx:57` | 点去重结果行 | 勾选或取消某条重复记录 | 重复歌曲 → 结果行 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/DuplicateMusic.tsx:75` | 播放去重候选 | 在原歌单定位该曲并播放 | 重复歌曲 → 行内播放 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/DuplicateMusic.tsx:78`、`src/screens/Home/Views/Mylist/MyList/DuplicateMusic.tsx:161` | 删除单个去重候选（未勾选任何行） | 立即将本行歌曲移出原歌单 | 重复歌曲 → 行内删除 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/DuplicateMusic.tsx:78`、`src/screens/Home/Views/Mylist/MyList/DuplicateMusic.tsx:137` | 删除勾选的去重候选 | 已勾选时，任一行的删除按钮都会打开批量确认框 | 重复歌曲 → 勾选 → 删除 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/DuplicateMusic.tsx:137`、`src/screens/Home/Views/Mylist/MusicList/listAction.ts:29` | 确认删除勾选的重复歌曲 | 按选中的歌曲 ID 从原歌单移除，清空勾选并更新结果 | 重复歌曲 → 批量删除 → 确认 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/DuplicateMusic.tsx:137`、`src/utils/tools.ts:179` | 取消删除勾选的重复歌曲 | 关闭确认框，保留歌单和勾选结果 | 重复歌曲 → 批量删除 → 取消 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListMenu.tsx:105` | 添加本地歌曲（非云盘且空闲） | 打开可记住位置的目录选择器 | 音乐库 → 歌单 ⋮ → 导入本地歌曲 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListImportExport.tsx:116` | 确认本地歌曲目录 | 扫描选定目录，先将音频加入当前歌单再更新文件标签 | 导入本地歌曲 → 目录选择器 → 确认 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListMenu.tsx:106`、`src/screens/Home/Views/Mylist/MyList/listAction.ts:69` | 刷新云盘（仅 WebDAV 且空闲） | refreshWebDAVList 重新获取云盘歌曲 | 音乐库 → 云盘歌单 ⋮ → 刷新云盘 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListMenu.tsx:107` | 同步歌单 | 受支持的来源歌单空闲时可打开同步提示 | 音乐库 → 来源歌单 ⋮ → 同步 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/listAction.ts:55`、`src/utils/tools.ts:185` | 确认同步来源歌单 | 调用 syncSourceList 获取源歌单更新 | 同步歌单提示 → 确认 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/listAction.ts:55`、`src/utils/tools.ts:179` | 取消同步来源歌单 | 关闭提示，保留当前歌单 | 同步歌单提示 → 取消 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListMenu.tsx:108` | 导入歌单（云盘禁用） | 打开 LX 备份文件选择器 | 音乐库 → 歌单 ⋮ → 导入 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListImportExport.tsx:110` | 选择要导入的歌单备份 | 读取并验证文件，展示对应的导入确认框 | 导入歌单 → 选择备份文件 | Task 7 |
| `src/screens/Home/Views/Setting/settings/Backup/actions.ts:29`、`src/screens/Home/Views/Setting/settings/Backup/actions.ts:52` | 确认导入歌单文件 | 单歌单按目标 ID 新建或覆盖，多列表或完整备份只合并歌单数据 | 导入歌单 → 确认 | Task 7 |
| `src/screens/Home/Views/Setting/settings/Backup/actions.ts:29`、`src/screens/Home/Views/Setting/settings/Backup/actions.ts:52`、`src/utils/tools.ts:179` | 取消导入歌单文件 | 结束本次导入 | 导入歌单 → 取消 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListMenu.tsx:109` | 导出歌单 | 打开保存目录选择器 | 音乐库 → 歌单 ⋮ → 导出 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListImportExport.tsx:113` | 确认导出目录 | 写入含歌曲、资料和分组的 .slxmc 文件 | 导出歌单 → 保存目录 → 确认 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListMenu.tsx:111` | 删除歌单 | 可删除的用户歌单显示删除确认 | 音乐库 → 歌单 ⋮ → 删除 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/listAction.ts:15`、`src/utils/tools.ts:185` | 确认删除歌单 | 按 ID 调用 removeUserList | 删除歌单提示 → 确认 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/listAction.ts:15`、`src/utils/tools.ts:179` | 取消删除歌单 | 关闭提示并保留歌单 | 删除歌单提示 → 取消 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/ListNameEdit.tsx:117`、`src/screens/Home/Views/Mylist/MyList/ListProfileEdit.tsx:52`、`src/screens/Home/Views/Mylist/MyList/ListMusicSort.tsx:139`、`src/components/common/ConfirmAlert.tsx:115` | 取消歌单名称、资料或排序编辑 | 关闭当前表单，不提交本次编辑 | 新建 / 重命名、资料编辑或歌曲排序 → 取消 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/DuplicateMusic.tsx:230`、`src/components/common/Dialog.tsx:94` | 点关闭按钮退出重复歌曲 | 关闭去重结果 | 重复歌曲 → 关闭 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/DuplicateMusic.tsx:230`、`src/components/common/Modal.tsx:94` | 点弹窗外退出重复歌曲 | 收起结果弹窗 | 重复歌曲 → 弹窗外 | Task 7 |
| `src/screens/Home/Views/Mylist/MyList/DuplicateMusic.tsx:230`、`src/components/common/Modal.tsx:89` | 在重复歌曲弹窗按系统返回 | 收起结果弹窗 | 重复歌曲 → 系统返回 | Task 7 |

## 我的歌单详情与歌曲操作

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Views/Mylist/MusicList/ActiveList.tsx:69` | 点标题栏返回 | 收起歌曲详情，回到歌单总览 | 我的歌单详情 → 顶栏返回 | Task 8 |
| `src/screens/Home/Views/Mylist/index.tsx:22` | 在我的歌单详情按系统返回 | 从我的歌单详情回到歌单总览 | 我的歌单详情 → 系统返回 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/List.tsx:300`、`src/screens/Home/Views/Mylist/MusicList/List.tsx:155` | 滚动歌单内歌曲 | 按歌单保存位置，再次查看时恢复 | 我的歌单详情 → 歌曲列表 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/index.tsx:190` | 定位当前播放歌曲 | 当前正在播放此列表且有有效索引时，滚到对应歌曲 | 我的歌单详情 → 吸顶栏 → 定位当前歌曲 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/ActiveList.tsx:77` | 打开歌单内搜索 | 显示列表内搜索栏 | 我的歌单详情 → 吸顶栏 → 搜索 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/ListSearchBar.tsx:27` | 输入歌单内搜索词 | 按歌名、歌手和专辑模糊匹配并列出建议 | 详情内搜索 → 关键词输入框 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/ListSearchBar.tsx:32` | 清空搜索框 | 清空关键词及搜索建议 | 详情内搜索框 → 清除 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/ListMusicSearch.tsx:98` | 点搜索结果 | 关闭搜索并滚动定位到这首歌 | 详情内搜索 → 结果行 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/ListMusicSearch.tsx:117` | 点搜索结果遮罩 | 仅收起结果列表 | 详情内搜索 → 结果层外 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/ListSearchBar.tsx:133` | 退出列表内搜索 | 隐藏搜索栏和结果，恢复之前的工具栏 | 详情内搜索 → 退出 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/ListItem.tsx:49`、`src/screens/Home/Views/Mylist/MusicList/List.tsx:248` | 点歌曲行（普通模式） | 从当前歌单该曲开始播放 | 我的歌单详情 → 歌曲行 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/ListItem.tsx:49`、`src/screens/Home/Views/Mylist/MusicList/List.tsx:261` | 长按歌曲进入多选 | 以按住的歌曲作为首个选项和范围起点 | 我的歌单详情 → 歌曲长按 / ⋮ → 多选。吸顶栏亦可进入 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/ListItem.tsx:74` | 歌曲行 ⋮ | 打开该曲菜单并传入当前勾选项 | 我的歌单详情 → 歌曲行 ⋮ / 长按 → 底部菜单 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/MultipleModeBar.tsx:119` | 多选栏「单选」模式 | 改为逐首勾选 | 歌单详情 → 多选工具栏 → 单选 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/ListItem.tsx:49`、`src/screens/Home/Views/Mylist/MusicList/List.tsx:218` | 在单选模式点歌曲行 | 点一下勾选，再点同一首取消 | 我的歌单详情 → 多选 → 歌曲行 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/MultipleModeBar.tsx:122` | 多选栏「区间」模式 | 改为按起点和终点选择连续歌曲 | 歌单详情 → 多选工具栏 → 区间 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/ListItem.tsx:49`、`src/screens/Home/Views/Mylist/MusicList/List.tsx:228` | 在区间模式点歌曲行 | 选择起点至所点行的区间，点回起点清空，可反向选择 | 我的歌单详情 → 区间多选 → 歌曲行 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/MultipleModeBar.tsx:126` | 全选 / 取消全选 | 选择当前歌单全部歌曲或清空选择 | 歌单详情 → 多选工具栏 → 全选 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/MultipleModeBar.tsx:129` | 退出多选 | 清除选择并恢复普通歌曲行 | 歌单详情 → 多选工具栏 → 退出 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/ListMenu.tsx:67` | 播放 | 按当前行索引播放所属歌单 | 我的歌单详情 → 歌曲 ⋮ → 播放 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/ListMenu.tsx:68` | 稍后播放 | 把当前歌曲或已选多首加入稍后播放队列 | 我的歌单详情 → 歌曲 ⋮ / 多选操作 → 稍后播放 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/ListMenu.tsx:70` | 添加到… | 打开单曲或批量目标歌单选择器 | 我的歌单详情 → 歌曲 ⋮ / 多选操作 → 添加到歌单 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/ListMenu.tsx:71` | 移动到…（云盘歌单禁用） | 打开目标歌单选择器，按单曲或选中集移动 | 我的歌单详情 → 歌曲 ⋮ / 多选操作 → 移动到歌单 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/ListMenu.tsx:72` | 调整位置 | 云盘歌单禁用，打开单曲或勾选歌曲的位置输入框 | 我的歌单详情 → 歌曲 ⋮ / 多选操作 → 调整位置 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/MusicPositionModal.tsx:57` | 输入目标位置 | 填写从 1 开始的序号 | 调整位置 → 序号输入框 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/MusicPositionModal.tsx:131`、`src/screens/Home/Views/Mylist/MusicList/listAction.ts:42` | 确认调整位置 | 按所填序号移动当前歌曲，已有勾选时移动所有勾选项 | 调整位置 → 确认 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/MusicPositionModal.tsx:131`、`src/components/common/ConfirmAlert.tsx:115` | 取消调整位置 | 关闭输入框 | 调整位置 → 取消 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/ListMenu.tsx:73` | 在线歌曲换源 | 云盘歌单及 WebDAV 歌曲禁用。按歌名、歌手搜索候选 | 我的歌单详情 → 歌曲 ⋮ → 换源 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/ListMenu.tsx:74` | 分享歌曲 | 按分享方式与文件名设置调用 shareMusic | 我的歌单详情 → 歌曲 ⋮ → 分享 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/ListMenu.tsx:75` | 歌曲详情页 | 在线歌曲有平台详情地址时，调用 openUrl | 我的歌单详情 → 歌曲 ⋮ → 歌曲详情页 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/ListMenu.tsx:77` | 不喜欢 | 对点菜单的单曲打开确认框，命中现有规则时禁用 | 我的歌单详情 → 歌曲 ⋮ → 不喜欢 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/listAction.ts:102`、`src/utils/tools.ts:185` | 确认不喜欢 | 按歌名和歌手加入规则，当前播放若命中则跳过 | 歌曲不喜欢提示 → 确认 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/listAction.ts:102`、`src/utils/tools.ts:179` | 取消不喜欢 | 关闭提示，保留现有规则 | 歌曲不喜欢提示 → 取消 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/ListMenu.tsx:78`、`src/screens/Home/Views/Mylist/MusicList/listAction.ts:38` | 删除歌曲（未勾选） | 直接从歌单移除所点的单曲，云盘禁用 | 我的歌单详情 → 歌曲 ⋮ → 删除 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/ListMenu.tsx:78`、`src/screens/Home/Views/Mylist/MusicList/listAction.ts:29` | 删除勾选歌曲 | 已有勾选时打开批量删除确认框，云盘禁用 | 我的歌单详情 → 多选操作 → 删除 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/listAction.ts:34`、`src/utils/tools.ts:185` | 确认删除勾选歌曲 | 按所选 ID 批量移出歌单 | 删除勾选歌曲提示 → 确认 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/listAction.ts:29`、`src/utils/tools.ts:179` | 取消删除勾选歌曲 | 关闭提示并保留歌曲 | 删除勾选歌曲提示 → 取消 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/ListMenu.tsx:80`、`src/screens/Home/Views/Mylist/MusicList/ListMenu.tsx:38` | 编辑歌曲标签（仅本地歌曲且文件存在） | 打开本地文件标签编辑器，成功后更新歌单信息 | 我的歌单详情 → 歌曲 ⋮ → 编辑歌曲标签 | Task 8 |

## 换源与本地歌曲标签

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Views/Mylist/MusicList/MusicToggleModal.tsx:41` | 换源候选平台标签 | 切换平台，展示该平台搜索候选 | 歌曲 ⋮ → 换源 → 平台标签 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/MusicToggleModal.tsx:66` | 点击换源加载错误 | 重新搜索候选歌曲 | 换源 → 加载失败 → 重试 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/MusicToggleModal.tsx:105` | 候选歌曲的外链图标 | 打开该候选在平台的歌曲详情页 | 换源 → 候选行 → 平台详情 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/MusicToggleModal.tsx:108`、`src/screens/Home/Views/Mylist/MusicList/MusicToggleModal.tsx:308` | 试听并选中候选 | 将候选置于稍后播放首位。已播放时切至下一首，并显示替换前后信息 | 换源 → 候选行 → 试听 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/MusicToggleModal.tsx:218` | 确认换源（横屏） | 选中候选即可确认，选择原歌曲 ID 也可继续 | 横屏换源 → 确认 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/MusicToggleModal.tsx:277` | 确认换源（竖屏） | 选中与原歌曲 ID 不同的候选后可确认 | 竖屏换源 → 确认 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/listAction.ts:128`、`src/utils/tools.ts:185` | 确认移除重复项后换源 | 目标 ID 已在歌单时先移除重复项，再在原歌曲的位置插入候选 | 换源 → 重复歌曲提示 → 确认 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/listAction.ts:128`、`src/utils/tools.ts:179` | 取消移除重复项 | 保留两条歌曲的当前状态，回到候选列表 | 换源 → 重复歌曲提示 → 取消 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/MusicToggleModal.tsx:353`、`src/components/common/Dialog.tsx:94` | 点关闭按钮退出换源 | 收起弹窗 | 换源 → 关闭 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/MusicToggleModal.tsx:353`、`src/components/common/Modal.tsx:94` | 点弹窗外退出换源 | 收起弹窗 | 换源 → 弹窗外 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/MusicToggleModal.tsx:353`、`src/components/common/Modal.tsx:89` | 换源弹窗内按系统返回 | 收起弹窗 | 换源 → 系统返回 | Task 8 |
| `src/components/MetadataEditModal/MetadataForm.tsx:190` | 编辑歌曲名 | 更新待写入的歌曲标题 | 编辑歌曲标签 → 歌曲名 | Task 8 |
| `src/components/MetadataEditModal/MetadataForm.tsx:195` | 编辑艺术家 | 更新待写入的歌手名称 | 编辑歌曲标签 → 艺术家 | Task 8 |
| `src/components/MetadataEditModal/MetadataForm.tsx:205` | 编辑专辑名 | 更新待写入的专辑名称 | 编辑歌曲标签 → 专辑名 | Task 8 |
| `src/components/MetadataEditModal/ParseName.tsx:37` | 从“歌曲名 - 艺术家”文件名解析 | 按此顺序填入歌名、艺术家 | 编辑歌曲标签 → 从文件名解析 → 歌曲名在前 | Task 8 |
| `src/components/MetadataEditModal/ParseName.tsx:40` | 从“艺术家 - 歌曲名”文件名解析 | 按此顺序填入艺术家、歌名 | 编辑歌曲标签 → 从文件名解析 → 艺术家在前 | Task 8 |
| `src/components/MetadataEditModal/PicItem.tsx:39` | 移除图片 | 清空待写入封面 | 编辑歌曲标签 → 歌曲专辑封面 → 移除 | Task 8 |
| `src/components/MetadataEditModal/PicItem.tsx:42` | 在线匹配封面 | 按当前歌曲资料获取并暂存图片 | 编辑歌曲标签 → 歌曲专辑封面 → 在线匹配 | Task 8 |
| `src/components/MetadataEditModal/PicItem.tsx:45` | 选择图片 | 从文件选择器选择 JPG、JPEG 或 PNG 作为封面 | 编辑歌曲标签 → 歌曲专辑封面 → 选择图片 | Task 8 |
| `src/components/MetadataEditModal/TextAreaItem.tsx:43`、`src/components/MetadataEditModal/MetadataForm.tsx:217` | 编辑 LRC 歌词 | 修改待写入的多行歌词 | 编辑歌曲标签 → LRC 歌词输入框 | Task 8 |
| `src/components/MetadataEditModal/TextAreaItem.tsx:31` | 清空歌词 | 将待写歌词置空 | 编辑歌曲标签 → LRC 歌词 → 清空 | Task 8 |
| `src/components/MetadataEditModal/TextAreaItem.tsx:34`、`src/components/MetadataEditModal/MetadataForm.tsx:132` | 在线匹配歌词 | 获取并生成歌词，沿用翻译及罗马音设置 | 编辑歌曲标签 → LRC 歌词 → 在线匹配 | Task 8 |
| `src/components/MetadataEditModal/index.tsx:123` | 保存歌曲标签 | 校验歌名，将有改动的标签、封面及歌词写入文件，并更新歌单信息 | 编辑歌曲标签 → 保存 | Task 8 |
| `src/components/MetadataEditModal/index.tsx:121`、`src/components/common/ConfirmAlert.tsx:115` | 取消写入歌曲标签 | 放弃表单编辑并关闭 | 编辑歌曲标签 → 取消 | Task 8 |

## 在线歌单详情与最近播放

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/SonglistDetail/ActionBar.tsx:37`、`src/screens/SonglistDetail/listAction.ts:34` | 收藏歌单 | 取得完整歌单并创建本地收藏，相同平台歌单已收藏时弹出同步提示 | 在线歌单详情 → 操作行 → 收藏 | Task 8 |
| `src/screens/SonglistDetail/listAction.ts:39`、`src/utils/tools.ts:185` | 确认更新已收藏的在线歌单 | 同步已有本地歌单 | 收藏 → 已收藏提示 → 确认 | Task 8 |
| `src/screens/SonglistDetail/listAction.ts:39`、`src/utils/tools.ts:179` | 取消更新已收藏的在线歌单 | 保留本地歌单内容 | 收藏 → 已收藏提示 → 取消 | Task 8 |
| `src/screens/SonglistDetail/ActionBar.tsx:40`、`src/screens/SonglistDetail/listAction.ts:12` | 播放全部 | 从头播放歌单，先用已有歌曲启动，再补全临时播放列表 | 在线歌单详情 → 大播放按钮 / 吸顶播放按钮 | Task 8 |
| `src/screens/SonglistDetail/ActionBar.tsx:43` | 返回 | 退出在线歌单详情，回到来源页 | 在线歌单详情 → 顶栏返回 | Task 8 |
| `src/screens/SonglistDetail/MusicList.tsx:85` | 下拉刷新在线歌单 | 强制重取第一页，更新详情歌曲 | 在线歌单详情 → 歌曲列表下拉 | Task 8 |
| `src/components/OnlineList/List.tsx:250`、`src/screens/SonglistDetail/MusicList.tsx:98` | 滚至在线歌单尾部 | 未到末页且空闲时继续取歌曲 | 在线歌单详情 → 列表尾部 | Task 8 |
| `src/components/OnlineList/List.tsx:274`、`src/screens/SonglistDetail/MusicList.tsx:98` | 点在线歌单加载失败提示 | 重试失败页，尚无歌曲时重试第一页 | 在线歌单详情 → 页尾重试 | Task 8 |
| `src/screens/RecentPlay/index.tsx:62` | 点最近播放的返回按钮 | 关闭最近播放页并回到来源页 | 最近播放详情 → 顶栏返回 | Task 8 |
| `src/screens/RecentPlay/index.tsx:59` | 在最近播放按系统返回 | 关闭最近播放页 | 最近播放详情 → 系统返回 | Task 8 |
| `src/screens/RecentPlay/index.tsx:78` | 拖动最近播放列表 | 用户滚动时保存位置，再进入按列表位置恢复 | 最近播放详情 → 虚拟列表 | Task 8 |
| `src/screens/RecentPlay/index.tsx:88` | 点最近播放歌曲 | 以当前记录身份重新校验，临时播放且保留稍后播放队列。已失效记录提示不可用 | 最近播放详情 → 歌曲行 | Task 8 |
| `src/screens/RecentPlay/index.tsx:95` | 最近播放歌曲 ＋ | 可播放记录可打开目标歌单选择器。失效时禁用 | 最近播放详情 → 歌曲 ⋮ → 添加到歌单 | Task 8 |

## 单曲及批量添加、移动到歌单

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/components/MusicAddModal/ListItem.tsx:30`、`src/components/MusicAddModal/MusicAddModal.tsx:66` | 单曲添加时点目标歌单 | 目标不含云盘。已存在则提示，否则将当前歌曲添加到目标歌单 | 歌曲操作 → 添加到 → 目标歌单 | Task 8 |
| `src/components/MusicAddModal/ListItem.tsx:30`、`src/components/MusicAddModal/MusicAddModal.tsx:56` | 单曲移动时点目标歌单 | 目标不含云盘。已存在则提示，否则将歌曲从来源歌单移动到目标歌单 | 歌曲操作 → 移动到 → 目标歌单 | Task 8 |
| `src/components/MusicAddModal/List.tsx:41`、`src/components/MusicMultiAddModal/List.tsx:39` | 在单曲或批量选择器中新建列表 | 显示歌单名称输入框，自动聚焦 | 目标歌单选择器 → 新建歌单 | Task 8 |
| `src/components/MusicAddModal/CreateUserList.tsx:41` | 输入新目标歌单名称 | 更新待创建的歌单名称 | 目标歌单选择器 → 新建 → 名称 | Task 8 |
| `src/components/MusicAddModal/CreateUserList.tsx:44` | 键盘提交新歌单名 | 非空名称进入创建流程。成功后再点目标歌单 | 目标歌单选择器 → 新建 → 键盘提交 | Task 8 |
| `src/components/MusicAddModal/CreateUserList.tsx:43` | 离开新歌单名称输入框 | 失焦时也提交名称，空名称仅退出编辑 | 目标歌单选择器 → 新建 → 输入框失焦 | Task 8 |
| `src/components/MusicAddModal/CreateUserList.tsx:29`、`src/utils/tools.ts:185` | 确认创建同名目标歌单 | 继续创建该歌单 | 目标歌单选择器 → 重名提示 → 确认 | Task 8 |
| `src/components/MusicAddModal/CreateUserList.tsx:29`、`src/utils/tools.ts:179` | 取消创建同名目标歌单 | 返回目标歌单选择器 | 目标歌单选择器 → 重名提示 → 取消 | Task 8 |
| `src/components/MusicAddModal/MusicAddModal.tsx:79`、`src/components/MusicMultiAddModal/MusicMultiAddModal.tsx:79`、`src/components/common/Dialog.tsx:94` | 点关闭按钮退出目标歌单选择 | 关闭当前单曲或批量选择器 | 目标歌单选择器 → 关闭 | Task 8 |
| `src/components/MusicAddModal/MusicAddModal.tsx:79`、`src/components/MusicMultiAddModal/MusicMultiAddModal.tsx:79`、`src/components/common/Modal.tsx:94` | 点弹窗外退出目标歌单选择 | 收起选择器 | 目标歌单选择器 → 弹窗外 | Task 8 |
| `src/components/MusicAddModal/MusicAddModal.tsx:79`、`src/components/MusicMultiAddModal/MusicMultiAddModal.tsx:79`、`src/components/common/Modal.tsx:89` | 目标歌单选择器内按系统返回 | 收起选择器 | 目标歌单选择器 → 系统返回 | Task 8 |
| `src/components/MusicMultiAddModal/ListItem.tsx:23`、`src/components/MusicMultiAddModal/MusicMultiAddModal.tsx:66` | 批量添加时点目标歌单 | 将所选歌曲复制到目标歌单，候选列表排除原歌单及云盘 | 多选操作 → 添加到 → 目标歌单 | Task 8 |
| `src/components/MusicMultiAddModal/ListItem.tsx:23`、`src/components/MusicMultiAddModal/MusicMultiAddModal.tsx:56` | 批量移动时点目标歌单 | 将所选歌曲从原歌单移动到目标歌单，候选列表排除原歌单及云盘 | 多选操作 → 移动到 → 目标歌单 | Task 8 |

## 榜单与在线歌单的歌曲行

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/components/OnlineList/ListItem.tsx:64`、`src/components/OnlineList/List.tsx:154`、`src/screens/Home/Views/Leaderboard/MusicList.tsx:87`、`src/screens/SonglistDetail/MusicList.tsx:115` | 点在线歌曲行（普通模式） | 启用「点击播放列表」时从该曲播放本榜或本歌单，否则加入试听列表后播放 | 榜单 / 在线歌单详情 → 歌曲行 | Task 8 |
| `src/components/OnlineList/ListItem.tsx:64`、`src/components/OnlineList/List.tsx:170` | 长按歌曲进入多选 | 选中当前歌曲并打开多选栏 | 榜单 / 在线歌单详情 → 歌曲长按 / ⋮ → 多选 | Task 8 |
| `src/components/OnlineList/ListItem.tsx:81` | 点歌曲行 ⋮ | 传入当前曲及所选歌曲，打开操作菜单 | 榜单 / 在线歌单详情 → 歌曲行 ⋮ / 长按 → 底部菜单 | Task 8 |
| `src/components/OnlineList/MultipleModeBar.tsx:118` | 多选栏「单选」模式 | 改为逐首勾选 | 榜单 / 在线歌单详情 → 多选栏 → 单选 | Task 8 |
| `src/components/OnlineList/ListItem.tsx:64`、`src/components/OnlineList/List.tsx:122` | 单选模式点歌曲行 | 切换该曲的勾选状态 | 榜单 / 在线歌单详情 → 多选 → 歌曲行 | Task 8 |
| `src/components/OnlineList/MultipleModeBar.tsx:121` | 多选栏「区间」模式 | 改为按起点和终点选择 | 榜单 / 在线歌单详情 → 多选栏 → 区间 | Task 8 |
| `src/components/OnlineList/ListItem.tsx:64`、`src/components/OnlineList/List.tsx:134` | 区间模式点歌曲行 | 选择起点至所点行，支持反向区间，点回起点清空 | 榜单 / 在线歌单详情 → 区间多选 → 歌曲行 | Task 8 |
| `src/components/OnlineList/MultipleModeBar.tsx:125` | 全选 / 取消全选 | 选择已加载的全部歌曲或清空 | 榜单 / 在线歌单详情 → 多选栏 → 全选 | Task 8 |
| `src/components/OnlineList/MultipleModeBar.tsx:128` | 退出多选 | 关闭多选栏并清空勾选 | 榜单 / 在线歌单详情 → 多选栏 → 退出 | Task 8 |
| `src/components/OnlineList/ListMenu.tsx:53`、`src/components/OnlineList/listAction.ts:13` | 播放 | 将当前曲加到试听列表并播放 | 榜单 / 在线歌单详情 → 歌曲 ⋮ → 播放 | Task 8 |
| `src/components/OnlineList/ListMenu.tsx:54`、`src/components/OnlineList/listAction.ts:20` | 稍后播放 | 单曲或已选多首加入稍后播放队列 | 榜单 / 在线歌单详情 → 歌曲 ⋮ / 多选操作 → 稍后播放 | Task 8 |
| `src/components/OnlineList/ListMenu.tsx:56`、`src/components/OnlineList/index.tsx:73` | 添加到歌单 | 按勾选状态打开单曲或批量歌单选择器 | 榜单 / 在线歌单详情 → 歌曲 ⋮ / 多选操作 → 添加到歌单 | Task 8 |
| `src/components/OnlineList/ListMenu.tsx:57`、`src/components/OnlineList/listAction.ts:30` | 分享歌曲 | 按分享设置分享当前曲 | 榜单 / 在线歌单详情 → 歌曲 ⋮ → 分享 | Task 8 |
| `src/components/OnlineList/ListMenu.tsx:58`、`src/components/OnlineList/listAction.ts:34` | 歌曲详情页 | 有平台详情地址时打开外部页面 | 榜单 / 在线歌单详情 → 歌曲 ⋮ → 歌曲详情页 | Task 8 |
| `src/components/OnlineList/ListMenu.tsx:59` | 不喜欢 | 对当前行单曲打开确认提示，命中现有规则时禁用 | 榜单 / 在线歌单详情 → 歌曲 ⋮ → 不喜欢 | Task 8 |
| `src/components/OnlineList/listAction.ts:41`、`src/utils/tools.ts:185` | 确认不喜欢 | 按歌名和歌手加入规则，当前播放若命中则跳过 | 榜单 / 在线歌单详情 → 不喜欢提示 → 确认 | Task 8 |
| `src/components/OnlineList/listAction.ts:41`、`src/utils/tools.ts:179` | 取消不喜欢 | 关闭提示并保留现有规则 | 榜单 / 在线歌单详情 → 不喜欢提示 → 取消 | Task 8 |
| `src/components/OnlineList/List.tsx:206`、`src/screens/Home/Views/Leaderboard/MusicList.tsx:60` | 下拉刷新榜单歌曲 | 重新取第一页 | 排行榜详情 → 列表下拉 | Task 8 |
| `src/components/OnlineList/List.tsx:250`、`src/screens/Home/Views/Leaderboard/MusicList.tsx:73` | 滑到列表末尾 | 空闲且有更多页时续取下一页 | 排行榜详情 → 列表尾部 | Task 8 |
| `src/components/OnlineList/List.tsx:274` | 点加载失败提示 | 调用 onLoadMore 重试失败页 | 排行榜详情 → 页尾重试 | Task 8 |

## 迷你播放条

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/components/player/PlayerBar/components/Pic.tsx:50` | 点封面 | 有当前歌曲时打开播放页（pushPlayDetailScreen） | 首页和二级页的迷你条封面 / 主体 | Task 4 |
| `src/components/player/PlayerBar/components/Title.tsx:42` | 点歌名 | 有歌曲时打开播放页，当前为空时禁用 | 迷你条歌名 / 主体 | Task 4 |
| `src/components/player/PlayerBar/components/ControlBtn.tsx:48` | 播放 / 暂停 | togglePlay() | 迷你条的播放 / 暂停 | Task 4 |
| `src/components/player/PlayerBar/components/ControlBtn.tsx:61` | 打开播放队列 | 打开 PlayQueueModal，返回后停留原页 | 点迷你条 → 播放页底行「队列」 | Task 9 |

## 竖屏播放页与歌词

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/PlayDetail/Vertical/components/Header.tsx:49` | 顶栏返回 | pop 当前播放页，回到来源页面 | 顶栏收起箭头 | Task 9 |
| `src/screens/PlayDetail/Vertical/components/TimeoutExitBtn.tsx:19` | 顶栏定时退出 | 显示带剩余时间和到时行为的 TimeoutExitEditModal | 底行「定时退出」 | Task 9 |
| `src/screens/PlayDetail/Vertical/index.tsx:77` | 左右滑切封面 / 歌词 | PagerView 切换两页。打开歌词页时保持屏幕常亮 | 从歌词卡进入全屏歌词，返回回到播放页。新版封面横滑用于切歌 | Task 9 |
| `src/screens/PlayDetail/Vertical/Player/components/ControlBtn.tsx:20` | 上一首 | playPrev() | 控制行上一首，封面滑动也可切歌 | Task 9 |
| `src/screens/PlayDetail/Vertical/Player/components/ControlBtn.tsx:32` | 下一首 | playNext() | 控制行下一首，封面滑动也可切歌 | Task 9 |
| `src/screens/PlayDetail/Vertical/Player/components/ControlBtn.tsx:43` | 播放 / 暂停 | togglePlay() | 控制行中央大播放按钮 | Task 9 |
| `src/screens/PlayDetail/Vertical/Player/components/PlayInfo.tsx:33`、`src/components/player/ProgressBar.tsx:52` | 点按 / 拖动进度 | 按下预览位置，松手用所选比例乘时长并发出 setProgress | 控制行上方的进度条与时间 | Task 9 |
| `src/screens/PlayDetail/Vertical/Player/components/MoreBtn/PlayModeBtn.tsx:62` | 切换播放模式 | 依次选列表循环、随机、顺序、单曲循环、播完停止，保存 player.togglePlayMethod 并提示名称 | 控制行「随机」「重复」共同操作原五态设置，播完停止仍可选 | Task 9 |
| `src/screens/PlayDetail/Vertical/Player/components/MoreBtn/MusicAddBtn.tsx:22` | 将当前歌曲加入歌单 | 有当前曲目时打开 MusicAddModal，选定目标歌单。下载记录使用元数据 | 顶栏 ⋮ → 加入歌单 | Task 9 |
| `src/screens/PlayDetail/Vertical/Player/components/MoreBtn/DesktopLyricBtn.tsx:25` | 点击悬浮歌词 | setEnabled 切换显示，根据权限弹出授权对话框 | 顶栏 ⋮ → 悬浮歌词开关 | Task 9 |
| `src/screens/PlayDetail/Vertical/Player/components/MoreBtn/CommentBtn.tsx:11` | 评论 | pushCommentScreen 打开当前歌曲评论。旧页对本地歌曲显示不支持 | 下方评论卡 → 评论页 | Task 9 |
| `src/screens/PlayDetail/Vertical/Lyric.tsx:322` | 上下拖动歌词 / 松手 | 暂停自动跟随、预览所指歌词。松手约 3 秒后恢复播放行跟随 | 全屏歌词的逐行列表 | Task 9 |
| `src/screens/PlayDetail/Vertical/Lyric.tsx:329`、`src/screens/PlayDetail/components/PlayLine.tsx:88` | 点击歌词定位线上的播放图标 | 启用拖拽定位时，点击后把播放进度跳到该行时间 | 全屏歌词 → 拖动后点定位线播放 | Task 9 |

## 横屏播放页与歌词

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/PlayDetail/Horizontal/components/Header.tsx:46` | 返回 | pop 当前播放页 | 左栏顶端收起箭头 | Task 10 |
| `src/screens/PlayDetail/Horizontal/components/DesktopLyricBtn.tsx:25` | 点击悬浮歌词 | setEnabled 切换显示、必要时请求权限 | 左栏 ⋮ → 悬浮歌词开关 | Task 10 |
| `src/screens/PlayDetail/Horizontal/components/CommentBtn.tsx:11` | 评论 | pushCommentScreen 打开当前曲目评论 | 左栏歌曲操作 → 评论 | Task 10 |
| `src/screens/PlayDetail/Horizontal/MoreBtn/TimeoutExitBtn.tsx:19` | 定时退出 | 打开 TimeoutExitEditModal，图标区分计时中与未启用 | 左栏底行定时退出 | Task 10 |
| `src/screens/PlayDetail/Horizontal/MoreBtn/MusicAddBtn.tsx:22` | 加入歌单 | 有当前曲目时打开 MusicAddModal，下载记录使用元数据 | 左栏 ⋮ → 加入歌单 | Task 10 |
| `src/screens/PlayDetail/Horizontal/MoreBtn/PlayModeBtn.tsx:62` | 切换播放模式 | 循环切换同一五态设置并提示模式名 | 左栏共用「随机」「重复」控制 | Task 10 |
| `src/screens/PlayDetail/Horizontal/Player/ControlBtn.tsx:20` | 上一首 | playPrev() | 左栏控制行上一首 | Task 10 |
| `src/screens/PlayDetail/Horizontal/Player/ControlBtn.tsx:31` | 下一首 | playNext() | 左栏控制行下一首 | Task 10 |
| `src/screens/PlayDetail/Horizontal/Player/ControlBtn.tsx:41` | 播放 / 暂停 | togglePlay() | 左栏控制行中央播放按钮 | Task 10 |
| `src/screens/PlayDetail/Horizontal/Player/PlayInfo.tsx:41`、`src/components/player/Progress.tsx:57` | 点按 / 拖动进度 | 进度覆盖层接收手势，松手时 setProgress 跳到所选时间 | 左栏时间与进度条 | Task 10 |
| `src/screens/PlayDetail/Horizontal/Lyric.tsx:282` | 上下拖动歌词 / 松手 | 暂停跟随、预览所指歌词，松手后恢复跟随 | 右栏歌词列表 | Task 10 |
| `src/screens/PlayDetail/Horizontal/Lyric.tsx:289`、`src/screens/PlayDetail/components/PlayLine.tsx:88` | 点歌词定位线播放 | 拖拽定位启用时跳到定位线所指歌词时间 | 右栏歌词定位线的播放按钮 | Task 10 |

## 播放快捷设置、定时退出与悬浮歌词授权

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/PlayDetail/components/SettingPopup/settings/SettingLrcFontSize.tsx:40` | 歌词字号滑块 | 松手保存当前屏幕方向的字号，横竖屏分别记忆 | 全屏歌词 / 横屏右栏 → 字号 | Task 9 |
| `src/screens/PlayDetail/components/SettingPopup/index.tsx:42`、`src/components/common/Popup.tsx:86` | 关闭快捷设置（×、遮罩、系统返回） | 隐藏 Popup，已提交的调节保留 | 播放页设置面板的关闭 / 返回 | Task 9 |
| `src/components/TimeoutExitEditModal.tsx:77` | 输入定时分钟数 | 编辑时间，再次打开时回填上次保存值 | 播放页 → 定时退出 → 分钟输入框 | Task 9 |
| `src/components/TimeoutExitEditModal.tsx:93` | 等待歌曲播放完毕再停止 | 即时更新 player.timeoutExitPlayed | 定时退出弹窗的到时行为选项 | Task 9 |
| `src/components/TimeoutExitEditModal.tsx:214` | 确认 / 更新定时 | 取有效正整数分钟，最大 1440，取消旧任务并按分钟启动、保存设置 | 定时退出弹窗 → 确认 / 更新 | Task 9 |
| `src/components/TimeoutExitEditModal.tsx:213` | 取消定时 / 取消等待退出 | 计时中调用 stopTimeoutExit，等待歌曲播完时调用 cancelTimeoutExit，未启动时只关闭 | 定时退出弹窗 → 对应状态的取消按钮 | Task 9 |
| `src/components/TimeoutExitEditModal.tsx:209`、`src/components/common/Dialog.tsx:94` | 关闭定时弹窗（×、遮罩、系统返回） | 直接收起，不触发取消定时按钮 | 定时退出弹窗 → 关闭 | Task 9 |
| `src/components/DesktopLyricEnable.tsx:66` | 同意并前往授权 | 打开系统悬浮窗权限页 | 播放页 / 设置 → 歌词 → 悬浮权限确认框 | Task 9 |
| `src/components/DesktopLyricEnable.tsx:65` | 不同意授权 | 关闭 desktopLyric.enable 并显示提示 | 悬浮歌词权限确认框 → 不同意 | Task 9 |
| `src/components/DesktopLyricEnable.tsx:63`、`src/components/common/Dialog.tsx:75` | 权限提示中按系统返回 | 允许系统返回直接收起。弹窗关闭按钮和点遮罩在此处禁用 | 悬浮歌词权限确认框 → 系统返回 | Task 9 |

## 桌面歌词悬浮窗

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `android/app/src/main/java/cn/kuwo/player/lyric/LyricView.java:433`、`android/app/src/main/java/cn/kuwo/player/lyric/LyricView.java:484` | 拖动未锁定的悬浮歌词 | 随触点更新浮窗位置，松手后 sendPositionEvent 保存新坐标 | 设置 → 歌词 → 开启桌面歌词 → 拖动未锁定浮窗 | Task 11 |

## 播放队列

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/components/player/PlayQueueModal.tsx:50` | 定位当前歌曲 | scrollToLocation 滚至首段首行，滚动失败时返回顶部，空队列禁用 | 队列全屏底页 → 定位当前 | Task 10 |
| `src/components/player/PlayQueueModal.tsx:69` | 清空稍后播放 | clearTempPlayeList 清空临时队列 | 「稍后播放」段 → 清空 | Task 10 |
| `src/components/player/PlayQueueModal.tsx:76` | 点正在播放行 | 重查条目并调用 play()，房间内同时检查控制权 | 「正在播放」歌曲行 | Task 10 |
| `src/components/player/PlayQueueModal.tsx:76` | 点稍后播放行 | 按稳定 key 重查，移出临时队列后播放所选歌曲 | 「稍后播放」歌曲行 | Task 10 |
| `src/components/player/PlayQueueModal.tsx:76` | 点接下来播放的歌曲 | 播放所选列表 / 私人 FM / 随机候选项。房间队列用房间和曲目标识切换，无控制权时提示 | 「接下来来自…」歌曲行，房间使用共享队列 | Task 10 |
| `src/components/player/PlayQueueModal.tsx:83` | 移除单曲 × | removePlaybackQueueItem 按临时条目移除，仅稍后播放行显示 | 「稍后播放」行尾删除 | Task 10 |
| `src/components/player/PlayQueueModal.tsx:53` | 返回 | onClose 关闭队列 | 队列全屏底页返回 | Task 10 |
| `src/components/player/PlayQueueModal.tsx:44`、`src/components/player/PlayQueueModal.tsx:46` | 系统返回 / 点遮罩 | onRequestClose 或点弹层外部，关闭队列 | 队列全屏底页的关闭及系统返回 | Task 10 |

## 评论

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Comment/components/Header.tsx:32` | 返回 | pop 当前评论页 | 评论页左上返回 | Task 10 |
| `src/screens/Comment/index.tsx:97`、`src/screens/Comment/index.tsx:135` | 热门评论 | 切到 hot，首次进入加载该歌曲的热门评论并显示总数 | 评论顶部「热门」胶囊 | Task 10 |
| `src/screens/Comment/index.tsx:98`、`src/screens/Comment/index.tsx:135` | 最新评论 | 切到 new，首次进入加载该歌曲的最新评论并显示总数 | 评论顶部「最新」胶囊 | Task 10 |
| `src/screens/Comment/index.tsx:145` | 横滑热门 / 最新 | PagerView 更新选中的评论类型 | 在两个评论列表间横滑，同步顶部胶囊 | Task 10 |
| `src/screens/Comment/components/List.tsx:63`、`src/screens/Comment/CommentHot.tsx:101`、`src/screens/Comment/CommentNew.tsx:102` | 下拉刷新 | 重新请求已展示歌曲在当前分类的第一页，替换列表及总数 | 热门 / 最新列表下拉 | Task 10 |
| `src/screens/Comment/components/List.tsx:100`、`src/screens/Comment/CommentHot.tsx:100`、`src/screens/Comment/CommentNew.tsx:101` | 滚动接近底部 | 列表空闲时加载下一页并合并去重，到末页停止 | 热门 / 最新列表滚动加载 | Task 10 |
| `src/screens/Comment/components/List.tsx:122` | 点错误提示重试 | 仅 list_error 时再次调用 onLoadMore | 评论列表末尾重试 | Task 10 |
| `src/screens/Comment/components/CommentText.tsx:42` | 展开全文 / 收起 | 长评论在摘要和全文间切换，楼中楼同样生效 | 评论行或回复正文底部 | Task 10 |
| `src/screens/Comment/components/CommentText.tsx:39`、`src/screens/Comment/components/CommentText.tsx:47` | 长按选择正文 | 原生 selectable 文本提供选取、复制，折叠时只选可见内容 | 评论和回复正文 | Task 10 |
| `src/screens/Comment/components/CommentFloor.tsx:73` | 长按选择用户名 | 原生文本选取、复制 | 评论及楼中楼的用户名 | Task 10 |
| `src/screens/Comment/components/CommentImage.tsx:53` | 显示图片 | 点占位块后显示该张评论配图 | 评论及回复的附件占位块 | Task 10 |

## 一起听

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/components/party/PartyLauncher.tsx:261` | 一起听图标 / 在线状态点 | 打开房间面板。同步已连接时刷新房间，已加入时显示房间详情 | 头像抽屉 → 一起听。播放页的房间状态入口打开同一面板 | Task 4 |
| `src/components/party/PartyLauncher.tsx:302` | 编辑我的昵称 | 供创建或加入时作为 displayName 提交 | 一起听 → 入房表单「我的昵称」 | Task 4 |
| `src/components/party/PartyLauncher.tsx:313` | 编辑房间名称 | 创建房间时提交名称，可留空 | 一起听 → 创建房间的名称栏 | Task 4 |
| `src/components/party/PartyLauncher.tsx:324` | 输入房间号 | 转为大写字母与数字、最多 12 位。创建可留空，加入须填写 | 一起听 → 创建 / 加入表单的房间号 | Task 4 |
| `src/components/party/PartyLauncher.tsx:336` | 输入房间密码 | 可选隐藏输入，随创建 / 加入提交 | 一起听 → 创建 / 加入表单的密码栏 | Task 4 |
| `src/components/party/PartyLauncher.tsx:346` | 创建房间 | 检查同步连接后 createPartyRoom，成功显示提示并收起面板 | 一起听 → 创建房间 | Task 4 |
| `src/components/party/PartyLauncher.tsx:352` | 加入房间 | 检查同步连接与房间号后 joinPartyRoom，成功收起面板 | 一起听 → 加入房间 | Task 4 |
| `src/components/party/PartyLauncher.tsx:404` | 将当前歌曲加入队列 | 已连接时 appendPartyQueue，将当前歌曲加入房间共享队列，无歌曲时提示 | 房间面板 → 共享稍后播放 → 添加当前歌曲 | Task 4 |
| `src/components/party/PartyLauncher.tsx:451` | 删除共享队列单曲 | 按房间队列项的 id 调用 removePartyQueueItems | 房间面板 → 共享队列行尾删除 | Task 4 |
| `src/components/party/PartyLauncher.tsx:489` | 复制房间号 | copyPartyRoomCode 把房间号写入剪贴板 | 房间面板 → 复制房间号 | Task 4 |
| `src/components/party/PartyLauncher.tsx:493` | 退出房间 | 已连接且空闲时打开「离开一起听」确认框 | 房间面板 → 退出房间 | Task 4 |
| `src/components/party/PartyLauncher.tsx:204` | 确认退出 / 取消 | 确认后 leavePartyRoom 并关闭面板。取消返回当前房间 | 退出房间确认框 → 确认 / 取消 | Task 4 |
| `src/components/party/PartyLauncher.tsx:273`、`src/components/common/Dialog.tsx:94` | 关闭一起听面板（×、遮罩、系统返回） | 收起 Dialog，维持当前房间会话 | 一起听面板关闭 / 返回 | Task 4 |

## 设置导航与基本设置

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Views/Setting/index.tsx:14` | 设置页按系统返回 | 当前为根页面的 nav_setting 时恢复 lastNavActiveId | 抽屉→设置整页→返回原标签 | Task 4 |
| `src/screens/Home/Views/Setting/Vertical/Main.tsx:60` | 竖屏纵向浏览设置分组 | FlatList 按 SETTING_SCREENS 渲染各组 | 设置首页的分组行→对应子页 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/IsStartupAutoPlay.tsx:20` | 启动时自动播放 | player.startupAutoPlay | 设置→播放→启动行为 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/IsStartupPushPlayDetailScreen.tsx:20` | 启动时打开播放详情 | player.startupPushPlayDetailScreen | 设置→通用→启动行为 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/IsShowBackBtn.tsx:20` | 显示返回桌面按钮 | common.showBackBtn 控制抽屉和横屏侧栏的返回桌面操作 | 设置→通用→导航 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/IsShowExitBtn.tsx:20` | 显示退出按钮 | common.showExitBtn，控制退出行 | 设置→通用→导航 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/IsAutoHidePlayBar.tsx:20` | 弹出键盘时自动隐藏播放栏 | common.autoHidePlayBar | 设置→外观→播放栏 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/IsHomePageScroll.tsx:20` | 左右滑动切换首页标签 | common.homePageScroll | 设置→通用→导航 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/IsAllowProgressBarSeek.tsx:20` | 允许通过播放栏进度条定位 | common.allowProgressBarSeek | 设置→外观→播放栏 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/IsUseSystemFileSelector.tsx:24` | 使用系统文件选择器 | common.useSystemFileSelector | 设置→通用→文件选择 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/IsUseSystemFileSelector.tsx:23`、`src/components/common/CheckBox/index.tsx:64` | 系统文件选择器旁的帮助按钮 | 解释系统选择器的存储权限和不兼容时的回退方式，点“已了解”关闭 | 设置→通用→文件选择→说明 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/IsAlwaysKeepStatusbarHeight.tsx:24` | 始终保留状态栏高度 | common.alwaysKeepStatusbarHeight | 设置→通用→状态栏 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/IsAlwaysKeepStatusbarHeight.tsx:23`、`src/components/common/CheckBox/index.tsx:64` | 始终保留状态栏高度旁的帮助按钮 | 解释界面与系统状态栏重叠时如何预留空间，点“已了解”关闭 | 设置→通用→状态栏→说明 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/DrawerLayoutPosition.tsx:34` | 抽屉在左／右侧 | common.drawerLayoutPosition | 设置→通用→导航 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/ShareType.tsx:30` | 系统分享／复制到剪贴板 | common.shareType | 设置→通用→分享 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/Language.tsx:24` | 选择应用语言 | setLanguage(id)，读取 common.langId | 设置→外观→语言 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/FontSize.tsx:63` | 选择字号并预览 | setFontSize，80% 至 130% 六档 | 设置→外观→字号 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Theme/index.tsx:31` | 深色／浅色／跟随系统 | theme.mode | 设置→外观→模式 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Theme/Theme.tsx:20` | 选择强调色色块 | theme.accent | 设置→外观→强调色 | Task 11 |

## 设置 · 横屏分类入口

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Views/Setting/Main.tsx:19`、`src/screens/Home/Views/Setting/Horizontal/NavList.tsx:38` | 音源 | 点选 source 显示主音源、分平台音源、候补和脚本管理 | 设置→音乐与内容→音源 | Task 11 |
| `src/screens/Home/Views/Setting/Main.tsx:20`、`src/screens/Home/Views/Setting/Horizontal/NavList.tsx:38` | 同步 | 点选 sync 打开连接、认证与历史 | 设置→连接→数据同步 | Task 11 |
| `src/screens/Home/Views/Setting/Main.tsx:21`、`src/screens/Home/Views/Setting/Horizontal/NavList.tsx:38` | 基本 | 点选 basic 显示启动、导航、主题、字号、语言、分享等 | 设置→常用→通用／外观／播放，按本表各项归属 | Task 11 |
| `src/screens/Home/Views/Setting/Main.tsx:22`、`src/screens/Home/Views/Setting/Horizontal/NavList.tsx:38` | 播放 | 点选 player 显示播放行为、歌词和音频缓存 | 设置→常用→播放／歌词 | Task 11 |
| `src/screens/Home/Views/Setting/Main.tsx:23`、`src/screens/Home/Views/Setting/Horizontal/NavList.tsx:38` | 播放栏 | 点选 play_bar 显示播放栏的三个外观滑块 | 设置→常用→外观→播放栏 | Task 11 |
| `src/screens/Home/Views/Setting/Main.tsx:24`、`src/screens/Home/Views/Setting/Horizontal/NavList.tsx:38` | 桌面歌词 | 点选 lyric_desktop 调整悬浮歌词 | 设置→常用→歌词→桌面歌词 | Task 11 |
| `src/screens/Home/Views/Setting/Main.tsx:25`、`src/screens/Home/Views/Setting/Horizontal/NavList.tsx:38` | 搜索 | 点选 search 调整搜索历史、热搜显示 | 设置→音乐与内容→列表与搜索 | Task 11 |
| `src/screens/Home/Views/Setting/Main.tsx:26`、`src/screens/Home/Views/Setting/Horizontal/NavList.tsx:38` | 推荐 | 点选 recommend 调整首页模块和每日标签 | 设置→音乐与内容→推荐 | Task 11 |
| `src/screens/Home/Views/Setting/Main.tsx:27`、`src/screens/Home/Views/Setting/Horizontal/NavList.tsx:38` | 听歌时间 | 点选 listening_time 查看统计与排名 | 设置→听歌时间，抽屉同名直达 | Task 11 |
| `src/screens/Home/Views/Setting/Main.tsx:28`、`src/screens/Home/Views/Setting/Horizontal/NavList.tsx:38` | 列表 | 点选 list 调整歌曲行、添加位置与缩放 | 设置→音乐与内容→列表与搜索 | Task 11 |
| `src/screens/Home/Views/Setting/Main.tsx:29`、`src/screens/Home/Views/Setting/Horizontal/NavList.tsx:38` | 备份 | 点选 backup 打开歌单、完整备份与恢复 | 设置→系统→备份与恢复，抽屉同名直达 | Task 11 |
| `src/screens/Home/Views/Setting/Main.tsx:30`、`src/screens/Home/Views/Setting/Horizontal/NavList.tsx:38` | 其他 | 点选 other 查看缓存、云盘、屏蔽规则及日志 | 设置 → 系统 → 存储与缓存，或音乐与内容 → WebDAV 云盘。其余子项见文末 | Task 11 |
| `src/screens/Home/Views/Setting/Main.tsx:31`、`src/screens/Home/Views/Setting/Horizontal/NavList.tsx:38` | 版本 | 点选 version 查看本地版本信息，当前构建停用应用内更新 | 设置→关于→版本信息 | Task 11 |
| `src/screens/Home/Views/Setting/Main.tsx:32`、`src/screens/Home/Views/Setting/Horizontal/NavList.tsx:38` | 关于 | 点选 about 查看开源、下载、FAQ、问题与许可入口 | 设置→关于，抽屉同名直达 | Task 11 |

## 设置 · 播放栏

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Views/Setting/settings/PlayBar/index.tsx:14` | 拖动播放栏背景不透明度 | playBar.backgroundOpacity，0–100% | 设置→外观→播放栏 | Task 11 |
| `src/screens/Home/Views/Setting/settings/PlayBar/index.tsx:21` | 拖动播放栏圆角 | playBar.borderRadius，0–40 | 设置→外观→播放栏 | Task 11 |
| `src/screens/Home/Views/Setting/settings/PlayBar/index.tsx:27` | 拖动播放栏左右边距 | playBar.marginHorizontal，0–20% | 设置→外观→播放栏 | Task 11 |

## 设置 · 播放

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Views/Setting/settings/Player/IsSavePlayTime.tsx:20` | 记住播放进度 | player.isSavePlayTime | 设置→播放 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Player/IsAutoCleanPlayedList.tsx:22` | 自动清空已播放列表 | player.isAutoCleanPlayedList，随机模式下从当前播放列表点歌时让已播歌曲重新参与随机 | 设置→播放 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Player/IsAutoCleanPlayedList.tsx:23`、`src/components/common/CheckBox/index.tsx:64` | 自动清空已播放列表旁的帮助按钮 | 说明随机播放时已播曲目重新参与抽取的条件，点“已了解”关闭 | 设置→播放→自动清空已播放列表→说明 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Player/IsHandleAudioFocus.tsx:21` | 其他应用播放声音时自动暂停播放 | player.isHandleAudioFocus，重启应用后生效 | 设置→播放 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Player/IsEnableAudioOffload.tsx:23` | 开启音频卸载 | player.isEnableAudioOffload | 设置→播放 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Player/IsEnableAudioOffload.tsx:24`、`src/components/common/CheckBox/index.tsx:64` | 音频卸载旁的帮助按钮 | 解释省电效果以及设备兼容性导致的音频加载或播放问题，点“已了解”关闭 | 设置→播放→音频卸载→说明 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Player/IsShowBluetoothLyric.tsx:33` | 显示蓝牙歌词 | 首次启用时显示说明，showRemoteLyric 切换蓝牙歌词，关闭时恢复曲名和歌手 | 设置→歌词→蓝牙歌词 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Player/IsShowNotificationImage.tsx:20` | 通知栏显示歌曲封面 | player.isShowNotificationImage | 设置→播放 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Player/IsShowLyricTranslation.tsx:22` | 显示歌词翻译 | player.isShowLyricTranslation | 设置→歌词→翻译 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Player/IsShowLyricRoma.tsx:22` | 显示歌词罗马音 | player.isShowLyricRoma | 设置→歌词→罗马音 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Player/IsS2T.tsx:20` | 歌词简转繁 | player.isS2t | 设置→歌词→简繁转换 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Player/PreloadNext.tsx:14` | 预加载下一首 | player.preloadNext | 设置→播放 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Player/PreloadNext.tsx:16` | 播放错误时自动跳过 | player.autoSkipOnError | 设置→播放 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Player/PlayHighQuality.tsx:24` | 选择播放音质 | player.playQuality，从 128k 和 TRY_QUALITYS_LIST 选择 | 设置→播放 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Player/MaxCache.tsx:49` | 启用音频缓存 | player.audioCache.enable | 设置→播放→音频缓存 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Player/MaxCache.tsx:54` | 选择缓存上限 | 启用缓存后设置 player.audioCache.maxSizeMb，1／2／5／10／20／50 GB，调低时按新上限清理 | 设置→播放→音频缓存 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Player/MaxCache.tsx:59` | 仅缓存我的列表中的歌曲（不含试听列表） | 启用缓存后设置 player.audioCache.onlyMyLists | 设置→播放→音频缓存 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Player/MaxCache.tsx:61` | 完整缓存后自动归档 | player.audioCache.autoArchive，需已启用缓存并选目录 | 设置→播放→音频缓存 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Player/MaxCache.tsx:62` | 选择或重新授权归档目录 | selectManagedFolder、recoverArchiveFolder、保存 player.audioCache.archiveDir | 设置→播放→音频缓存 | Task 11 |

## 设置 · 桌面歌词

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Views/Setting/settings/LyricDesktop/IsShowLyric.tsx:24` | 启用悬浮歌词 | handleChangeEnableDesktopLyric，读取 desktopLyric.enable | 设置→歌词→桌面歌词 | Task 11 |
| `src/screens/Home/Views/Setting/settings/LyricDesktop/IsLockLyric.tsx:23` | 锁定悬浮歌词 | desktopLyric.isLock | 设置→歌词→桌面歌词 | Task 11 |
| `src/screens/Home/Views/Setting/settings/LyricDesktop/IsShowToggleAnima.tsx:23` | 歌词切换动画 | desktopLyric.showToggleAnima | 设置→歌词→桌面歌词 | Task 11 |
| `src/screens/Home/Views/Setting/settings/LyricDesktop/IsSingleLine.tsx:23` | 单行显示 | desktopLyric.isSingleLine | 设置→歌词→桌面歌词 | Task 11 |
| `src/screens/Home/Views/Setting/settings/LyricDesktop/Theme.tsx:27` | 点击歌词配色色样 | 同时设置 desktopLyric.style.lyricPlayedColor 与 lyricShadowColor | 设置→歌词→桌面歌词 | Task 11 |
| `src/screens/Home/Views/Setting/settings/LyricDesktop/TextSize.tsx:30` | 拖动文字大小 | setDesktopLyricTextSize，保存 desktopLyric.style.fontSize | 设置→歌词→桌面歌词 | Task 11 |
| `src/screens/Home/Views/Setting/settings/LyricDesktop/ViewWidth.tsx:30` | 拖动浮窗宽度 | setDesktopLyricWidth，保存 desktopLyric.width | 设置→歌词→桌面歌词 | Task 11 |
| `src/screens/Home/Views/Setting/settings/LyricDesktop/MaxLineNum.tsx:30` | 拖动最大行数 | setDesktopLyricMaxLineNum，保存 desktopLyric.maxLineNum，1–8 行 | 设置→歌词→桌面歌词 | Task 11 |
| `src/screens/Home/Views/Setting/settings/LyricDesktop/TextOpacity.tsx:30` | 拖动文字透明度 | setDesktopLyricAlpha，保存 desktopLyric.style.opacity | 设置→歌词→桌面歌词 | Task 11 |
| `src/screens/Home/Views/Setting/settings/LyricDesktop/TextPositionX.tsx:34` | 左／中／右对齐 | setDesktopLyricTextPosition，保存 desktopLyric.textPosition.x | 设置→歌词→桌面歌词 | Task 11 |
| `src/screens/Home/Views/Setting/settings/LyricDesktop/TextPositionY.tsx:32` | 上／中／下对齐 | setDesktopLyricTextPosition，保存 desktopLyric.textPosition.y | 设置→歌词→桌面歌词 | Task 11 |

## 设置 · 列表与搜索

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Views/Setting/settings/List/IsClickPlayList.tsx:20` | 点击歌单／排行榜歌曲时自动切换到该列表播放 | list.isClickPlayList 控制点歌时是否切换当前播放列表 | 设置→列表与搜索 | Task 11 |
| `src/screens/Home/Views/Setting/settings/List/IsShowAlbumName.tsx:22` | 列表显示专辑名 | list.isShowAlbumName | 设置→列表与搜索 | Task 11 |
| `src/screens/Home/Views/Setting/settings/List/IsShowInterval.tsx:22` | 列表显示歌曲时长 | list.isShowInterval | 设置→列表与搜索 | Task 11 |
| `src/screens/Home/Views/Setting/settings/List/AddMusicLocationType.tsx:27` | 新加入歌曲置顶／置底 | list.addMusicLocationType，top／bottom | 设置→列表与搜索 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Search/IsShowHotSearch.tsx:20` | 显示热门搜索 | search.isShowHotSearch | 设置→列表与搜索 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Search/IsShowHistorySearch.tsx:20` | 显示历史搜索 | search.isShowHistorySearch | 设置→列表与搜索 | Task 11 |

## 设置 · 推荐

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Views/Setting/settings/Recommend/SectionOrder.tsx:37` | 模块上移 | moveRecommendHomeSection，写入 recommend.homeSectionOrder | 设置→推荐→首页模块顺序 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Recommend/SectionOrder.tsx:38` | 模块下移 | moveRecommendHomeSection，写入 recommend.homeSectionOrder | 设置→推荐→首页模块顺序 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Recommend/SectionOrder.tsx:32` | 重置模块顺序 | 将 recommend.homeSectionOrder 恢复为 RECOMMEND_HOME_SECTION_IDS | 设置→推荐→首页模块顺序 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Recommend/DailySongTags.tsx:114` | 点选／取消分类标签 | toggle 写入 recommend.dailySongCategoryTagKeys | 设置→推荐→每日分类歌曲标签 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Recommend/DailySongTags.tsx:92` | 将已选标签上移 | move(index, -1)，调整已选标签顺序 | 设置→推荐→每日分类歌曲标签 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Recommend/DailySongTags.tsx:93` | 将已选标签下移 | move(index, 1)，调整已选标签顺序 | 设置→推荐→每日分类歌曲标签 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Recommend/DailySongTags.tsx:79` | 恢复默认标签 | recommend.dailySongCategoryTagKeys 置 null，使用默认项 | 设置→推荐→每日分类歌曲标签 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Recommend/DailySongTags.tsx:80` | 清空已选标签 | recommend.dailySongCategoryTagKeys 置为空数组 | 设置→推荐→每日分类歌曲标签 | Task 11 |

## 设置 · 音源选择与候补顺序

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Views/Setting/settings/Source/PrimarySource.tsx:42` | 选择主音源仓库分组 | setChosenGroup 在 pdone、ikun、guoyue 与“其他”候选列表间切换 | 设置→音源→主音源 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Source/PrimarySource.tsx:49` | 从当前分组选择主音源 | setApiSource，读取 common.apiSource，显示当前来源与脚本状态 | 设置→音源→主音源 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Source/PlatformSources.tsx:23` | 分平台指定音源／沿用主播放源 | 为酷我、酷狗、QQ、网易云或咪咕设置 common.apiSourceByPlatform，沿用主源时移除该平台覆盖项 | 设置→音源→分平台音源 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/SourceName.tsx:30` | 音源名称显示真名／别名 | common.sourceNameType 设为 real 或 alias | 设置→音源→来源名称 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Source/index.tsx:28` | 查看 GD 音源提供方 | openUrl 打开 GD 音乐服务提供方页面 | 设置→音源→GD 提供方说明 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Source/FallbackSources.tsx:44` | 勾选启用／禁用候补音源 | 更新 player.disabledFallbackSources，保留候补顺序 | 设置→音源→候补音源 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Source/FallbackSources.tsx:48` | 候补音源上移 | move(index, -1)，写入 player.fallbackSources | 设置→音源→候补音源 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Source/FallbackSources.tsx:49` | 候补音源下移 | move(index, 1)，写入 player.fallbackSources | 设置→音源→候补音源 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Source/FallbackSources.tsx:50` | 移除候补项 | 从 player.fallbackSources 和 player.disabledFallbackSources 同时移除 | 设置→音源→候补音源 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Source/FallbackSources.tsx:53` | 添加候补音源 | openPicker 重置搜索和选中项并打开选择器 | 设置→音源→候补音源 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Source/FallbackSources.tsx:56` | 输入／清空搜索词 | setQuery，按名称过滤尚未加入的来源 | 设置→音源→候补音源→添加 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Source/FallbackSources.tsx:60` | 多选／取消候选来源 | setSelected 暂存勾选，可跨搜索结果保留 | 设置→音源→候补音源→添加 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Source/FallbackSources.tsx:62` | 取消添加 | 关闭选择器并放弃本次选择 | 设置→音源→候补音源→添加 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Source/FallbackSources.tsx:63` | 确认添加所选音源 | addSelected 追加候补 ID 并启用选中项 | 设置→音源→候补音源→添加 | Task 11 |

## 设置 · 自定义音源管理与脚本同步

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Views/Setting/settings/Source/SourceManagement.tsx:71` | 选择合并模式 | setSyncMode('merge')，影响本次音源同步 | 设置→音源→脚本同步 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Source/SourceManagement.tsx:72` | 选择覆盖模式 | setSyncMode('overwrite')，拉取或推送时要求确认 | 设置→音源→脚本同步 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Source/SourceManagement.tsx:75` | 从同步服务器拉取脚本 | pullUserApiFromServer(syncMode) | 设置→音源→脚本同步 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Source/SourceManagement.tsx:76` | 向同步服务器推送脚本 | pushUserApiToServer(syncMode) | 设置→音源→脚本同步 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Source/SourceManagement.tsx:29` | 确认／取消覆盖拉取或推送 | confirmOverwrite 按方向提示覆盖范围，确认后执行对应操作 | 设置→音源→脚本同步 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Source/SourceManagement.tsx:66` | 打开自定义音源管理 | UserApiEditModal.show() | 设置→音源→管理自定义音源 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/UserApiEditModal/List.tsx:129` | 展开／收起仓库或本地分组 | toggleGroup 显示该组脚本和数量 | 设置→音源→管理自定义音源 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/UserApiEditModal/List.tsx:133` | 测试指定仓库 | testGitHubUserApiRepository 返回版本与脚本数 | 设置→音源→管理自定义音源 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/UserApiEditModal/List.tsx:136` | 更新指定仓库 | prepareGitHubUserApiUpdate 读取远端更新和本地／远端数量 | 设置→音源→管理自定义音源 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/UserApiEditModal/action.ts:38` | 确认／取消仓库更新 | 确认后 update.commit，展示导入数与跳过路径 | 设置→音源→管理自定义音源→仓库更新确认 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/UserApiEditModal/List.tsx:142` | 长按选择仓库操作结果 | 选中反馈文本，可复制测试、更新或错误详情 | 设置→音源→管理自定义音源 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/UserApiEditModal/List.tsx:59` | 允许该脚本弹出更新提醒 | setUserApiAllowShowUpdateAlert(id, enabled) | 设置→音源→管理自定义音源 | Task 11 |
| `src/core/sourceRuntime.ts:119` | 脚本更新提醒中的“打开更新地址” | 脚本已获准提醒且提供有效 HTTP(S) 地址时，确认后 openUrl 打开该地址 | 全局→自定义音源更新提醒→打开更新地址 | Task 11 |
| `src/core/sourceRuntime.ts:119` | 关闭带更新地址的提醒 | 保留该脚本，关闭本次提醒 | 全局→自定义音源更新提醒→关闭 | Task 11 |
| `src/core/sourceRuntime.ts:120` | 确认无有效更新地址的提醒 | tipDialog 显示脚本消息，点击确认关闭 | 全局→自定义音源更新提醒→确定 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/UserApiEditModal/List.tsx:62` | 删除单个脚本 | 打开带脚本名的删除确认 | 设置→音源→管理自定义音源 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/UserApiEditModal/List.tsx:110` | 确认／取消删除脚本 | 确认后 removeUserApi([id]) | 设置→音源→管理自定义音源→删除确认 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/UserApiEditModal/index.tsx:98` | 打开自定义音源 FAQ | openFAQPage 打开移动版自定义源说明 | 设置→音源→管理自定义音源 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/UserApiEditModal/index.tsx:105` | 关闭管理页／系统返回 | 关闭 UserApiEditModal，仓库操作中禁用关闭 | 设置→音源→管理自定义音源 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/UserApiEditModal/ImportBtn.tsx:56` | 导入脚本菜单 | 弹出“本地导入／在线导入”菜单 | 设置→音源→管理自定义音源 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/UserApiEditModal/ImportBtn.tsx:44` | 从本地文件导入 | ScriptImportExport.import 打开脚本选择器 | 设置→音源→管理自定义音源→导入→本地 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/UserApiEditModal/ScriptImportExport.tsx:95` | 选定本地脚本文件 | handleImportLocalFile 读取选定路径，调用 importUserApi | 设置→音源→管理自定义音源→导入→本地 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/UserApiEditModal/ImportBtn.tsx:46` | 从网址导入 | 打开 ScriptImportOnline 输入框 | 设置→音源→管理自定义音源→导入→在线 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/UserApiEditModal/ScriptImportOnline.tsx:41` | 输入脚本 URL | 暂存输入，提交时校验 http(s) 地址 | 设置→音源→管理自定义音源→导入→在线 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/UserApiEditModal/ScriptImportOnline.tsx:112` | 确认在线导入／取消对话框 | 确认调用 httpFetch、检查大小并交给 handleImportScript | 设置→音源→管理自定义音源→导入→在线 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Basic/UserApiEditModal/ImportBtn.tsx:36` | 关闭本地源数量超限提示 | 超过当前本地源数量限制时 tipDialog 代替打开选择器 | 设置→音源→管理自定义音源→导入→数量提示 | Task 11 |

## 设置 · 数据同步与连接记录

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Views/Setting/settings/Sync/IsEnable.tsx:51` | 编辑同步服务器地址 | 校验 HTTP(S) 地址，失焦或收起键盘时 setSyncHost。同步开启时禁止修改 | 抽屉→数据同步，或设置→数据同步 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Sync/IsEnable.tsx:158` | 开启／关闭同步 | sync.enable，添加历史地址并 connectServer 或 disconnectServer。显示本机地址与状态 | 抽屉→数据同步，或设置→数据同步 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Sync/IsEnable.tsx:175` | 输入同步认证码 | 认证失败或缺少认证码时 setAuthCode | 抽屉→数据同步，或设置→数据同步 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Sync/IsEnable.tsx:167` | 确认配对 | connectServer(host, authCode)，清空输入并关闭弹窗 | 抽屉→数据同步，或设置→数据同步 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Sync/IsEnable.tsx:166` | 取消认证 | setSyncMessage('') 并关闭认证弹窗 | 抽屉→数据同步，或设置→数据同步 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Sync/History.tsx:143` | 打开连接历史 | 同步关闭时读取 getSyncHostHistory 并显示地址 | 抽屉→数据同步，或设置→数据同步 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Sync/History.tsx:42` | 从历史选择服务器 | setHost、setSyncHost 并关闭历史页 | 设置→数据同步→连接历史 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Sync/History.tsx:45` | 删除单条连接记录 | removeSyncHostHistory(index) 并更新列表 | 设置→数据同步→连接历史 | Task 11 |

## 同步服务请求选择模式

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/navigation/components/SyncModeModal.tsx:90` | 歌单：本机列表合并远程列表 | 提交 merge_local_remote，按所选方向合并并去重，关闭选择窗 | 数据同步 → 歌单同步方式 → 本机合并远程 | Task 11 |
| `src/navigation/components/SyncModeModal.tsx:93` | 歌单：远程列表合并本机列表 | 提交 merge_remote_local，反向合并并去重，关闭选择窗 | 数据同步 → 歌单同步方式 → 远程合并本机 | Task 11 |
| `src/navigation/components/SyncModeModal.tsx:101` | 歌单：本机列表覆盖远程列表 | 提交 overwrite_local_remote，替换远端同 ID 的歌单。勾选完全覆盖时提交全量模式 | 数据同步 → 歌单同步方式 → 本机覆盖远程 | Task 11 |
| `src/navigation/components/SyncModeModal.tsx:104` | 歌单：远程列表覆盖本机列表 | 提交 overwrite_remote_local，替换本机同 ID 的歌单。勾选完全覆盖时提交全量模式 | 数据同步 → 歌单同步方式 → 远程覆盖本机 | Task 11 |
| `src/navigation/components/SyncModeModal.tsx:109` | 歌单：完全覆盖 | 切换 isOverwrite。下次选覆盖时给模式加 _full，用覆盖方全部歌单替换目标方 | 数据同步 → 歌单同步方式 → 完全覆盖 | Task 11 |
| `src/navigation/components/SyncModeModal.tsx:115` | 歌单：取消同步 | 提交 list 类型的 cancel，结束本次歌单同步选择 | 数据同步 → 歌单同步方式 → 取消同步 | Task 11 |
| `src/navigation/components/SyncModeModal.tsx:156` | 不喜欢的歌曲：本机列表合并远程列表 | 提交 dislike 的 merge_local_remote，按该方向合并、去重 | 数据同步 → 不喜欢的歌曲同步方式 → 本机合并远程 | Task 11 |
| `src/navigation/components/SyncModeModal.tsx:159` | 不喜欢的歌曲：远程列表合并本机列表 | 提交 dislike 的 merge_remote_local，按该方向合并、去重 | 数据同步 → 不喜欢的歌曲同步方式 → 远程合并本机 | Task 11 |
| `src/navigation/components/SyncModeModal.tsx:167` | 不喜欢的歌曲：本机列表覆盖远程列表 | 提交 dislike 的 overwrite_local_remote，以本机内容替换远程内容 | 数据同步 → 不喜欢的歌曲同步方式 → 本机覆盖远程 | Task 11 |
| `src/navigation/components/SyncModeModal.tsx:170` | 不喜欢的歌曲：远程列表覆盖本机列表 | 提交 dislike 的 overwrite_remote_local，以远程内容替换本机内容 | 数据同步 → 不喜欢的歌曲同步方式 → 远程覆盖本机 | Task 11 |
| `src/navigation/components/SyncModeModal.tsx:178` | 不喜欢的歌曲：取消同步 | 提交 dislike 类型的 cancel，结束本次不喜欢列表的同步选择 | 数据同步 → 不喜欢的歌曲同步方式 → 取消同步 | Task 11 |

## 设置 · WebDAV 云盘

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Views/Setting/settings/Other/WebDAV.tsx:73` | 编辑服务器地址 | 输入框失焦或收起键盘后去除首尾空白，保存 webdav.url | 设置→WebDAV 云盘 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Other/WebDAV.tsx:79` | 编辑用户名 | 保存去除首尾空白的 webdav.username | 设置→WebDAV 云盘 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Other/WebDAV.tsx:86` | 编辑密码 | 掩码输入，保存 webdav.password | 设置→WebDAV 云盘 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Other/WebDAV.tsx:89` | 自动刷新云盘 | webdav.autoRefresh | 设置→WebDAV 云盘 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Other/WebDAV.tsx:92` | 测试云盘连接 | testWebDAV 使用当前地址及凭据，反馈成功／错误 | 设置→WebDAV 云盘 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Other/WebDAV.tsx:93` | 立即刷新云盘 | refreshWebDAVList 重新获取云盘音乐列表 | 设置→WebDAV 云盘 | Task 11 |

## 设置 · 存储与缓存

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Views/Setting/settings/Other/ResourceCache.tsx:20` | 查看并清除音频缓存 | 显示占用字节及完整／断点片段数量，确认后 clearAudioCache 保留当前播放曲目 | 设置→存储与缓存 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Other/ResourceCache.tsx:23` | 查看并清除资源缓存 | 显示 getAppCacheSize 的大小，确认后 clearAppCache | 设置→存储与缓存 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Other/MetaCache.tsx:13` | 查看并清除换源缓存 | 显示 otherSourceKeys 数量，确认后 clearOtherSource | 设置→存储与缓存 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Other/MetaCache.tsx:16` | 查看并清除歌曲地址缓存 | 显示 musicUrlKeys 数量，确认后 clearMusicUrl | 设置→存储与缓存 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Other/MetaCache.tsx:19` | 查看并清除原始歌词缓存 | 显示 lyricKeys 数量，确认后 clearLyric | 设置→存储与缓存 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Other/CacheItem.tsx:33` | 确认／取消清除所选缓存 | 确认仅清除所选类别，完成后刷新该项用量。取消保留数据 | 设置→存储与缓存→所选项清除确认 | Task 11 |

## 设置 · 备份与恢复

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Views/Setting/settings/Backup/Part.tsx:20` | 导入歌单 | 打开可选文件的 ChoosePath，确认后调用 handleImportList | 抽屉→备份与恢复，或设置→备份与恢复 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Backup/Part.tsx:21` | 导出歌单 | 打开目录选择器，handleExportList 将歌单和资料写入 lx_list.slxmc | 抽屉→备份与恢复，或设置→备份与恢复 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Backup/actions.ts:29` | 确认／取消导入单个歌单 | 确认后按 ID 覆盖或新建并恢复资料 | 设置→备份与恢复→导入歌单→导入确认 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Backup/actions.ts:52` | 确认／取消导入多歌单或旧全量备份中的歌单 | 确认后合并目标列表并恢复资料 | 设置→备份与恢复→导入歌单→导入确认 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Backup/Full.tsx:50` | 导出完整备份 | choose('all')、createFullBackup(false)，在选择的目录保存归档 | 抽屉→备份与恢复，或设置→备份与恢复 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Backup/Full.tsx:51` | 仅导出设置 | choose('setting')、createFullBackup(true)，在选择的目录保存设置 | 抽屉→备份与恢复，或设置→备份与恢复 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Backup/Full.tsx:52` | 恢复完整备份或设置 | choose('import') 打开 slxmc／lxmc／json 文件选择器 | 抽屉→备份与恢复，或设置→备份与恢复 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Backup/Full.tsx:30` | 确认／取消替换备份数据 | 读取选定文件，确认后 restoreFullBackup | 设置→备份与恢复→恢复确认 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Backup/Full.tsx:53` | 回退上次恢复／升级 | 确认后 recoverData，恢复先前副本 | 抽屉→备份与恢复，或设置→备份与恢复 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Backup/Full.tsx:21` | 恢复或回退后关闭应用 | 点击提示中的“关闭应用”调用 exitApp，供用户重新打开 | 设置→备份与恢复→恢复完成提示 | Task 11 |

## 设置 · 听歌时间

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Views/Setting/settings/ListeningTime.tsx:84` | 切换歌曲 Top 100 排序 | setRankByCount，在按次数和按时长之间切换 | 听歌时间→歌曲排行 | Task 11 |

## 设置 · 版本与关于

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Views/Setting/settings/Version.tsx:77` | 打开更新窗口 🚀（当前构建停用更新） | showModal 仅将本地版本状态标为最新，见 src/core/version.ts:15 | 设置→关于→版本信息（沿用当前构建行为） | Task 11 |
| `src/screens/Home/Views/Setting/settings/About.tsx:67` | 项目开源地址 | openHomePage 打开项目 README | 抽屉→关于，或设置→关于 | Task 11 |
| `src/screens/Home/Views/Setting/settings/About.tsx:73` | 最新版下载地址 | openGHReleasePage 打开 GitHub Releases | 抽屉→关于，或设置→关于 | Task 11 |
| `src/screens/Home/Views/Setting/settings/About.tsx:79` | 常见问题 | openFAQPage 打开移动版 FAQ | 抽屉→关于，或设置→关于 | Task 11 |
| `src/screens/Home/Views/Setting/settings/About.tsx:86` | 提交 Issue | openIssuePage 打开问题列表 | 抽屉→关于，或设置→关于 | Task 11 |
| `src/screens/Home/Views/Setting/settings/About.tsx:108` | 查看许可协议 | showPactModal 打开应用内协议 | 抽屉→关于，或设置→关于 | Task 11 |
| `src/screens/Home/Views/Setting/settings/About.tsx:110` | 查看在线许可协议 | openPartPage 打开项目协议章节 | 抽屉→关于，或设置→关于 | Task 11 |

## 播放初始化与蓝牙歌词首次提示

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/utils/tools.ts:238`、`src/core/player/player.ts:401` | 通知权限提示 → 不再显示 | 保存 notificationTipEnable 并继续初始化播放器 | 播放初始化 → 通知权限提示 → 不再显示 | Task 12 |
| `src/utils/tools.ts:246` | 通知权限提示 → 不同意 | 提示未授权，继续初始化播放器 | 播放初始化 → 通知权限提示 → 不同意 | Task 12 |
| `src/utils/tools.ts:253` | 通知权限提示 → 同意前往 | requestNotificationPermission 请求系统权限，返回后继续 | 播放初始化 → 通知权限提示 → 系统授权 | Task 12 |
| `src/utils/tools.ts:280`、`src/core/player/player.ts:402` | 忽略电池优化提示 → 不再显示 | 保存 ignoringBatteryOptimizationTipEnable，收起提示 | 播放初始化 → 电池优化提示 → 不再显示 | Task 12 |
| `src/utils/tools.ts:288` | 忽略电池优化提示 → 不同意 | 提示未授权，收起对话框 | 播放初始化 → 电池优化提示 → 不同意 | Task 12 |
| `src/utils/tools.ts:295` | 忽略电池优化提示 → 同意 | requestIgnoreBatteryOptimization 打开相应的系统授权流程 | 播放初始化 → 电池优化提示 → 系统授权 | Task 12 |
| `src/utils/tools.ts:552`、`src/screens/Home/Views/Setting/settings/Player/IsShowBluetoothLyric.tsx:21` | 蓝牙歌词首次启用提示 → 我知道了 / 关闭 | 按钮或关闭提示后记录已读，继续启用蓝牙歌词 | 设置 → 歌词 → 初次启用蓝牙歌词的提示 | Task 12 |

## 文件与目录选择器 · 导入、导出和选择存储位置时共用

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/components/common/ChoosePath/index.tsx:65` | 在系统文件选择器中选文件 | selectFile 取得临时文件，验证扩展名并 onConfirm(file.data)。选目录走内置选择器 | 歌单导入／设置中的备份或音源导入 → 系统文件选择器 | Task 12 |
| `src/components/common/ChoosePath/index.tsx:85` | 系统选文件失败后确认改用内置选择器 | 关闭 common.useSystemFileSelector 并 handleOpenExternalStorage(options) | 系统文件选择失败 → 改用内置选择器 | Task 12 |
| `src/components/common/ChoosePath/index.tsx:86` | 系统选文件失败后取消切换 | 结束此次选择、提示未同意 | 系统文件选择失败 → 取消 | Task 12 |
| `src/components/common/ChoosePath/index.tsx:124` | 同意请求存储权限 | handleTipsConfirm → requestStoragePermission，成功后显示内置列表 | 内置文件选择器 → 存储权限说明 → 同意 | Task 12 |
| `src/components/common/ChoosePath/index.tsx:123` | 不同意存储权限 | handleTipsCancel → toast | 内置文件选择器 → 存储权限说明 → 不同意 | Task 12 |
| `src/components/common/ChoosePath/components/Header.tsx:73` | 切换存储位置 | openStorage → OpenStorageModal.show(storagePaths) | 内置文件选择器 → 存储位置 | Task 12 |
| `src/components/common/ChoosePath/components/Header.tsx:76` | 新建文件夹 | handleShowNewFolderModal 传入当前路径 | 内置文件选择器 → 新建文件夹 | Task 12 |
| `src/components/common/ChoosePath/components/NewFolderModal.tsx:40` | 输入文件夹名称 | setText 记录待建目录名 | 新建文件夹 → 名称 | Task 12 |
| `src/components/common/ChoosePath/components/NewFolderModal.tsx:92` | 确认新建文件夹 | 校验名称、mkdir、刷新父目录并进入新文件夹 | 新建文件夹 → 确认 | Task 12 |
| `src/components/common/ChoosePath/components/Header.tsx:79` | 刷新目录 | refresh → onRefreshDir(path) | 内置文件选择器 → 刷新 | Task 12 |
| `src/components/common/ChoosePath/components/Main.tsx:30` | 上一级目录 | toParentDir 根据 parentDirInfo 读取上级目录 | 内置文件选择器 → 上一级 | Task 12 |
| `src/components/common/ChoosePath/components/ListItem.tsx:51`、`src/components/common/ChoosePath/List.tsx:147` | 点子文件夹 | onSetPath → readDir，保持本次文件筛选条件 | 内置文件选择器 → 文件夹行 | Task 12 |
| `src/components/common/ChoosePath/components/ListItem.tsx:51`、`src/components/common/ChoosePath/List.tsx:150` | 点文件 | onSetPath → onConfirm(pathInfo.path)，把文件交给当前导入或编辑流程 | 内置文件选择器 → 文件行 | Task 12 |
| `src/components/common/ChoosePath/components/Footer.tsx:22` | 选定此目录（仅目录模式） | handleConfirm → onConfirm(path) | 内置目录选择器 → 确认 | Task 12 |
| `src/components/common/ChoosePath/components/Footer.tsx:18` | 取消选择 | handleHide → 隐藏选择窗口 | 内置文件选择器 → 取消 | Task 12 |
| `src/components/common/ChoosePath/components/OpenStorageModal.tsx:45` | 手工输入存储路径 | setText，支持文件系统路径或已授权的 content URI | 存储位置 → 输入路径 | Task 12 |
| `src/components/common/ChoosePath/components/OpenStorageModal.tsx:141` | 点设备的存储路径 | setPath(path) 填入路径框 | 存储位置 → 设备路径 | Task 12 |
| `src/components/common/ChoosePath/components/OpenStorageModal.tsx:151` | 点已授权目录 | setPath(path) 填入托管路径 | 存储位置 → 已授权目录 | Task 12 |
| `src/components/common/ChoosePath/components/OpenStorageModal.tsx:154` | 移除某个已授权目录 | removeSelectStoragePath → removeManagedFolder，刷新授权列表 | 存储位置 → 已授权目录 → 移除 | Task 12 |
| `src/components/common/ChoosePath/components/OpenStorageModal.tsx:166` | 通过系统选择目录 | selectManagedFolder(true)，成功后 onOpenDir(dir.path) | 存储位置 → 系统文件夹选择器 | Task 12 |
| `src/components/common/ChoosePath/components/OpenStorageModal.tsx:125` | 确认输入的存储位置 | handleConfirmAlert 校验路径和读取权限、打开目录并 saveOpenStoragePath | 存储位置 → 确认 | Task 12 |

## 共用对话框、表单与菜单

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/components/common/Dialog.tsx:94` | 点对话框标题栏的关闭键 | 启用 closeBtn 时 setVisible(false) | 各业务 Dialog → 标题栏关闭 | Task 12 |
| `src/components/common/Popup.tsx:86` | 点弹出面板的关闭键 | 启用关闭键时 setVisible(false) | 各业务 Popup → 面板关闭 | Task 12 |
| `src/components/common/Modal.tsx:94` | 点弹层外侧 | bgHide 启用时 handleBgClose，触发 onHide | 底部菜单／弹窗 → 遮罩 | Task 12 |
| `src/components/common/Modal.tsx:89` | 弹层内按系统返回 | keyHide 启用时 handleRequestClose，触发 onHide | 底部菜单／弹窗 → Android 返回 | Task 12 |
| `src/components/common/ConfirmAlert.tsx:115` | 取消／关闭确认框 | handleCancel 收起并调用业务 onCancel（如有） | 业务确认框 → 取消 | Task 12 |
| `src/components/common/ConfirmAlert.tsx:119` | 确认对话框里的操作 | 按钮启用时调用该场景的 onConfirm | 业务确认框 → 确认 | Task 12 |
| `src/components/common/Input.tsx:128` | 点有清空键的输入框 × | clearText 清空原生文本并通知调用方 | 搜索／编辑表单 → 输入框尾部 | Task 12 |
| `src/components/common/DorpDownMenu.tsx:37` | 点下拉选择器 | showMenu 根据按钮位置展开 Menu。具体选项在各页面列出 | 对应设置选择行／筛选胶囊 → 选项 | Task 12 |
| `src/components/common/Menu.tsx:157` | 点可用的菜单项 | menuPress 执行业务 onPress(menu) 后收起。禁用项和当前项没有点击回调 | 歌曲、歌单底部菜单／各选项选择单 | Task 12 |
| `src/components/common/CheckBox/index.tsx:85`、`src/components/common/CheckBox/index.tsx:86` | 点复选框或它的标签 | handleLabelPress → onChange，复选与单选取决于调用方 | 设置行／排序、分组表单 → 选项 | Task 12 |

## 全局启动提示、许可协议与 Android 返回

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/utils/tools.ts:538`、`src/core/init/index.ts:20` | 首次启动的「我知道了」或关闭防骗提示 | 记录已读，继续启动流程。可点按钮、点弹窗外或按系统返回 | 首次启动的防骗提示 | Task 12 |
| `src/navigation/components/PactModal.tsx:36`、`src/navigation/components/PactModal.tsx:37` | 滚动、长按选取协议正文 | 纵向阅读完整条款，按系统文本选择操作复制 | 首次启动协议。设置 → 关于 → 许可协议 | Task 12 |
| `src/navigation/components/PactModal.tsx:38` | Apache License 2.0 | 用外部浏览器打开 Apache 许可证原文 | 许可协议正文中的许可证链接 | Task 12 |
| `src/navigation/components/PactModal.tsx:53` | GitHub | 打开 LX Music 手机项目的自述页 | 许可协议正文中的项目链接 | Task 12 |
| `src/navigation/components/PactModal.tsx:143` | 首次签署时点「不接受」 | 调用原生 exitApp 退出应用 | 首次启动许可协议 → 不接受 | Task 12 |
| `src/navigation/components/PactModal.tsx:148` | 首次签署时点「接受」 | 等 5 秒倒计时结束后可点，保存同意状态、关闭协议并显示免费开源提示 | 首次启动许可协议 → 接受 | Task 12 |
| `src/navigation/components/PactModal.tsx:89` | 签署后免费开源提示中的「好的」 | 关闭提示并调用 initDeeplink 初始化外部链接处理 | 首次签署后的提示 → 好的 | Task 12 |
| `src/navigation/components/PactModal.tsx:148` | 已同意后重读协议的「关闭」 | dismissOverlay 返回之前的页面 | 设置 → 关于 → 许可协议 → 关闭 | Task 12 |
| `src/navigation/navigation.ts:56`、`src/utils/hooks/useBackHandler.ts:6` | Android 根页面系统返回键 / 返回手势 | 首页为单根栈。页面处理器优先，旧设置可回原标签、我的歌单详情可返回总览。其余根页面由 Android 处理默认返回 | 三个主标签的根页面 → 系统默认返回。二级页先返回来源页 | Task 4 |

## 待决定

下列旧入口在设计中缺少明确落点，或与计划中的显示条件冲突。每行保留建议位置，供对应任务验收时确认。

**验收方决定（2026-12-09）：** 下表 43 条全部按“新界面中的位置”一列的建议执行，另有两项补充：

1. 个人歌单中的本地歌曲保留“换源”（沿用现有行为，不得丢失功能）。`buildMusicActionItems` 中“本地歌曲隐藏换源”的规则改为：本地歌曲隐藏评论；在可编辑的个人歌单里保留换源（WebDAV 歌曲与云盘歌单仍隐藏）。相应测试改名为 `local songs hide comment but keep source switching in personal lists`。由 Task 4 修正。
2. 竖屏迷你播放条支持左右滑动切换上一首 / 下一首（参考 Spotify 的迷你播放条），替代旧迷你条上的“下一首”按钮；横屏全宽播放条保留上一首 / 下一首按钮。由 Task 4 实现。

| 当前位置（文件:行号） | 入口名称 | 触发的功能 | 新界面中的位置 | 负责任务 |
| --- | --- | --- | --- | --- |
| `src/screens/Home/Vertical/DrawerNav.tsx:141` | 首页抽屉 · 竖屏 · 返回桌面（开启显示返回按钮时） | backHome()，让应用进入后台 | 建议抽屉 → 返回桌面，继续受 common.showBackBtn 控制 | Task 4 |
| `src/screens/Home/Horizontal/Aside.tsx:140` | 首页侧栏 · 横屏 · 返回桌面（开启显示返回按钮时） | backHome()，让应用进入后台 | 建议抽屉 → 返回桌面，继续受 common.showBackBtn 控制 | Task 12 |
| `src/screens/Home/Views/Recommend/index.tsx:99` | 推荐首页 · 网易云快捷卡与货架 · 下拉刷新首页 | refresh → loadRecommendHome(true)，更新快捷卡 refreshKey | 建议保留下拉手动刷新整页，同时提供各货架独立刷新并保留 FM 队列 | Task 5 |
| `src/screens/Home/Views/Recommend/components/PlatformHub.tsx:200` | 平台推荐货架 · QQ 音乐与酷狗 · QQ 收藏并反馈平台 | feedback(song, false) 同时加入 LOVE 和调用 platformFeedback | 长按 QQ 推荐歌曲卡片 → ActionSheet → 收藏并同步到 QQ 音乐 | Task 5 |
| `src/screens/Home/Views/Recommend/components/PlatformHub.tsx:200` | 平台推荐货架 · QQ 音乐与酷狗 · QQ「不感兴趣」 | feedback(song, true) 向 QQ 提交反馈，成功后从本模块移除 | 长按 QQ 推荐歌曲卡片 → ActionSheet → 不感兴趣 | Task 5 |
| `src/screens/Home/Views/SongList/HeaderBar/OpenList/index.tsx:52` | 歌单广场 · 来源、排序、分类与按链接打开 · 「打开」指定歌单 | Modal.show(currentSource)，打开 ID／链接输入框 | 建议歌单广场顶栏 ⋮ → 按链接或 ID 打开 | Task 6 |
| `src/screens/Home/Views/SongList/HeaderBar/OpenList/Modal.tsx:40` | 歌单广场 · 来源、排序、分类与按链接打开 · 输入歌单 ID、链接或平台支持的代码 | setText。使用广场当前平台，不支持跨源 | 建议歌单广场 → 按链接或 ID 打开 → 输入框 | Task 6 |
| `src/screens/Home/Views/SongList/HeaderBar/OpenList/Modal.tsx:97`、`src/screens/Home/Views/SongList/HeaderBar/OpenList/index.tsx:32` | 歌单广场 · 来源、排序、分类与按链接打开 · 确认打开指定歌单 | handleConfirm 验证非空并截到 500 字，onOpenId → pushSonglistDetailScreen | 建议歌单广场 → 按链接或 ID 打开 → 确认 | Task 6 |
| `src/screens/Home/Views/Mylist/MusicList/ActiveList.tsx:69` | 我的歌单详情与歌曲操作 · 长按我的歌单标题回顶 | 滚到歌曲列表顶部 | 建议保留我的歌单详情吸顶标题长按回顶 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/index.tsx:178`、`src/screens/Home/Views/Mylist/MusicList/List.tsx:69` | 我的歌单详情与歌曲操作 · 点我的歌单浮动回顶按钮 | 滚过六行高度后显示，点击回到列表顶部 | 建议保留我的歌单详情滚动后的回顶按钮 | Task 8 |
| `src/screens/Home/Views/Mylist/MusicList/ListMenu.tsx:73`、`src/screens/Home/Views/Mylist/MusicList/index.tsx:223` | 我的歌单详情与歌曲操作 · 本地歌曲换源 | 个人歌单的本地歌曲可打开 MusicToggleModal，以在线候选替换。现有判断仅排除云盘歌单与 WebDAV 歌曲 | 建议保留在本地歌曲 ⋮ → 换源，并确认计划三 Task 3 的本地歌曲隐藏规则 | Task 8 |
| `src/components/player/PlayerBar/components/Pic.tsx:50` | 迷你播放条 · 长按封面 | 首页且当前列表非下载列表时，发出 jumpListPosition 定位歌曲 | 建议保留迷你条封面和歌名长按，定位所属歌单的当前歌曲 | Task 4 |
| `src/components/player/PlayerBar/components/Title.tsx:42` | 迷你播放条 · 长按歌名 | 有非下载列表时发出 jumpListPosition，标题允许在二级页触发 | 建议保留迷你条封面和歌名长按，定位所属歌单的当前歌曲 | Task 4 |
| `src/components/player/PlayerBar/components/ControlBtn.tsx:25` | 迷你播放条 · 上一首（横屏） | playPrev() | 建议横屏全宽播放条保留上一首和下一首。竖屏从迷你条进入播放页控制行 | Task 4 |
| `src/components/player/PlayerBar/components/ControlBtn.tsx:36` | 迷你播放条 · 下一首 | playNext() | 建议横屏全宽播放条保留上一首和下一首。竖屏从迷你条进入播放页控制行 | Task 4 |
| `src/components/player/PlayerBar/components/PlayInfo.tsx:31`、`src/components/player/Progress.tsx:57` | 迷你播放条 · 点按 / 拖动迷你进度条 | 启用 common.allowProgressBarSeek 时按下预览，松手按位置跳转。关闭时渲染只读进度线 | 建议底边保留 2dp 进度线，扩大触控区，继续按 common.allowProgressBarSeek 接受点按和拖动 | Task 4 |
| `src/screens/PlayDetail/Vertical/components/Header.tsx:52` | 竖屏播放页与歌词 · 顶栏调节图标 | showSetting 打开播放及歌词设置 | 建议在播放页 ⋮ 内保留「播放设置」，横竖屏共用 | Task 9 |
| `src/screens/PlayDetail/Vertical/Player/components/MoreBtn/DesktopLyricBtn.tsx:25` | 竖屏播放页与歌词 · 长按悬浮歌词 | toggleDesktopLyricLock 切换锁定，写入 desktopLyric.isLock | 建议在播放页 ⋮ 的「悬浮歌词」项提供锁定 / 解锁，横竖屏共用 | Task 9 |
| `src/screens/PlayDetail/Vertical/Player/components/MoreBtn/index.tsx:14` | 竖屏播放页与歌词 · 一起听 / 房间状态 | PartyLauncher 打开建房、加入或现有房间面板。在房间时图标显示状态点 | 建议在播放页 ⋮ 旁显示房间状态，点击或从抽屉「一起听」打开房间 | Task 9 |
| `src/screens/PlayDetail/Horizontal/components/Header.tsx:52` | 横屏播放页与歌词 · 调节图标 | showSetting 打开 position=left 的设置面板 | 建议在播放页 ⋮ 内保留「播放设置」，横竖屏共用 | Task 10 |
| `src/screens/PlayDetail/Horizontal/components/DesktopLyricBtn.tsx:25` | 横屏播放页与歌词 · 长按悬浮歌词 | toggleDesktopLyricLock 切换锁定并保存设置 | 建议在播放页 ⋮ 的「悬浮歌词」项提供锁定 / 解锁，横竖屏共用 | Task 10 |
| `src/screens/PlayDetail/Horizontal/MoreBtn/index.tsx:13` | 横屏播放页与歌词 · 一起听 / 房间状态 | 打开 PartyLauncher，房间状态点提示已加入 | 建议在播放页 ⋮ 旁显示房间状态，点击或从抽屉「一起听」打开房间 | Task 10 |
| `src/screens/PlayDetail/components/SettingPopup/settings/SettingVolume.tsx:41` | 播放快捷设置、定时退出与悬浮歌词授权 · 音量滑块 | 拖动实时 setVolume，松手保存 player.volume | 建议在播放页 ⋮ 内保留「播放设置」，横竖屏共用 → 音量 | Task 9 |
| `src/screens/PlayDetail/components/SettingPopup/settings/SettingPlaybackRate.tsx:59` | 播放快捷设置、定时退出与悬浮歌词授权 · 倍速滑块 | 0.60–2.00 倍实时试听，松手同步歌词、通知栏并保存 player.playbackRate | 建议在播放页 ⋮ 内保留「播放设置」，横竖屏共用 → 倍速 | Task 9 |
| `src/screens/PlayDetail/components/SettingPopup/settings/SettingPlaybackRate.tsx:69` | 播放快捷设置、定时退出与悬浮歌词授权 · 重置倍速 | 播放、歌词和通知栏速率恢复 1 倍并保存 | 建议在播放页 ⋮ 内保留「播放设置」，横竖屏共用 → 倍速 → 重置 | Task 9 |
| `src/screens/PlayDetail/components/SettingPopup/settings/SettingLrcAlign.tsx:32` | 播放快捷设置、定时退出与悬浮歌词授权 · 歌词左对齐 | 将 playDetail.style.align 设为 left | 建议在全屏歌词和横屏右栏共用「歌词设置」 → 对齐 → 左 | Task 9 |
| `src/screens/PlayDetail/components/SettingPopup/settings/SettingLrcAlign.tsx:32` | 播放快捷设置、定时退出与悬浮歌词授权 · 歌词居中 | 将 playDetail.style.align 设为 center | 建议在全屏歌词和横屏右栏共用「歌词设置」 → 对齐 → 中 | Task 9 |
| `src/screens/PlayDetail/components/SettingPopup/settings/SettingLrcAlign.tsx:32` | 播放快捷设置、定时退出与悬浮歌词授权 · 歌词右对齐 | 将 playDetail.style.align 设为 right | 建议在全屏歌词和横屏右栏共用「歌词设置」 → 对齐 → 右 | Task 9 |
| `src/screens/PlayDetail/components/SettingPopup/settings/SettingLyricProgress.tsx:21` | 播放快捷设置、定时退出与悬浮歌词授权 · 允许通过拖拽歌词调整播放进度 | 切换 playDetail.isShowLyricProgressSetting，控制定位线按钮是否出现 | 建议在全屏歌词和横屏右栏共用「歌词设置」 → 允许拖拽定位 | Task 9 |
| `src/components/player/PlayQueueModal.tsx:76`、`src/core/player/queue.js:51` | 播放队列 · 点历史段的已播歌曲 | 从播放器历史中重查条目后播放。旧队列可有独立 history 段 | 建议在队列标题提供「已播放」入口，保留三段主视图和点历史行回播 | Task 10 |
| `src/screens/Comment/index.tsx:138` | 评论 · 更新到正在播放的歌曲 | refreshComment 重新读取当前曲目，歌曲 ID 变更时换曲目的评论，同一 ID 只提示 | 建议在热门 / 最新胶囊旁保留「切到当前歌曲的评论」 | Task 10 |
| `src/screens/Home/Views/Setting/settings/List/Scale.tsx:23` | 设置 · 列表与搜索 · 拖动我的列表侧栏缩放 | 保存 list.myListSidebarScale，80–140%。当前布局未读取该键 | 建议在设置→列表与搜索保留缩放并作用于横屏音乐库侧栏，U4 已取消竖屏双栏 | Task 11 |
| `src/screens/Home/Views/Setting/settings/List/Scale.tsx:31` | 设置 · 列表与搜索 · 拖动歌单头图缩放 | 保存 list.playlistProfileScale，80–140%。当前布局未读取该键 | 建议保留在设置 → 列表与搜索，确认统一详情封面的尺寸是否响应该值 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Other/DislikeList.tsx:36` | 设置 · 屏蔽规则与日志 · 查看不喜欢列表 | 显示规则数并打开 DislikeEditModal | 建议设置→列表与搜索→不喜欢列表 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Other/DislikeEditModal.tsx:44` | 设置 · 屏蔽规则与日志 · 编辑屏蔽规则 | 多行文本输入，暂存歌曲／歌手匹配规则 | 建议设置→列表与搜索→不喜欢列表 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Other/DislikeEditModal.tsx:115` | 设置 · 屏蔽规则与日志 · 保存规则 | onSave 在内容变化时调用 overwirteDislikeInfo | 建议设置→列表与搜索→不喜欢列表 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Other/DislikeEditModal.tsx:112` | 设置 · 屏蔽规则与日志 · 取消规则编辑 | 关闭弹窗并放弃本次修改 | 建议设置→列表与搜索→不喜欢列表 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Other/Log.tsx:66` | 设置 · 屏蔽规则与日志 · 记录同步日志 | 设置运行时 global.lx.isEnableSyncLog | 建议设置→关于→诊断日志 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Other/Log.tsx:67` | 设置 · 屏蔽规则与日志 · 记录自定义源日志 | 设置运行时 global.lx.isEnableUserApiLog | 建议设置→关于→诊断日志 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Other/Log.tsx:70` | 设置 · 屏蔽规则与日志 · 查看日志 | openLogModal 读取 getLogs 并逆序显示 | 建议设置→关于→诊断日志 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Other/Log.tsx:84` | 设置 · 屏蔽规则与日志 · 长按选择日志文本 | 选中并复制诊断内容 | 建议设置→关于→诊断日志 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Other/Log.tsx:77` | 设置 · 屏蔽规则与日志 · 清空日志 | clearLogs 后重新读取日志内容 | 建议设置→关于→诊断日志 | Task 11 |
| `src/screens/Home/Views/Setting/settings/Other/Log.tsx:75` | 设置 · 屏蔽规则与日志 · 隐藏日志 | 关闭日志对话框 | 建议设置→关于→诊断日志 | Task 11 |

## 统计

| 总入口数 | 已分配数 | 待决定数 |
| ---: | ---: | ---: |
| 614 | 571 | 43 |
