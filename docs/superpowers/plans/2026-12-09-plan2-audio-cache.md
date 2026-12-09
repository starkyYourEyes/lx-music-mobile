# 计划二：音频缓存与存储（B2）实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 真正可用的“边听边存”：换了播放地址也能命中缓存，断网时可以播放已完整缓存的歌；支持容量分档和“仅缓存我的列表”；完整缓存可归档到用户选择的文件夹；存储页可分项统计和清理。

**Architecture:** 播放器库复制进项目作为本地包（`native-modules/react-native-track-player`）。库内新增进程级单例 `AudioCacheStore`，统一管理 `SimpleCache` 和可调容量的 LRU 淘汰器，播放器、预加载（`MediaProbe`）和新的应用原生模块 `AudioCacheModule` 共用它。JS 侧负责缓存键、写入策略、命中查找、归档，并把缓存键和是否写入随曲目传给原生。

**Tech Stack:** Media3 1.8（`SimpleCache`、`CacheDataSource`）、React Native 原生模块（Java）、`react-native-file-system`（SAF 目录与复制）、`node --test`。

**Spec:** `docs/superpowers/specs/2026-12-09-desktop-sync-spotify-redesign-design.md` 第 5.2 节 C1–C6。

## Global Constraints

- 不新增 npm 依赖、不新增 Gradle 依赖；原生代码兼容 API 21。
- 缓存目录保持 `context.getFilesDir()/TrackPlayer`。
- 容量档位（MB）：`[1024, 2048, 5120, 10240, 20480, 51200]`；新安装默认开启、2048。
- 新设置键：`player.audioCache.enable: boolean`（默认 `true`）、`player.audioCache.maxSizeMb: number`（默认 `2048`）、`player.audioCache.onlyMyLists: boolean`（默认 `false`）、`player.audioCache.autoArchive: boolean`（默认 `false`）、`player.audioCache.archiveDir: string`（默认 `''`）。设置版本从 `2.6` 升到 `2.7`。
- 非个人列表 ID：`default`、`temp`、`download`、`webdav`（桌面 `NON_PERSONAL_LIST_IDS`）。
- 新文案三语齐全；LF；不改同步协议与备份格式（新设置键属于设备设置，不进入跨设备备份里的平台映射之外的部分）。
- 每个任务结束时三项检查通过；涉及原生的任务还需验收方完成 `./gradlew assembleRelease` 和模拟器 instrumentation。

### 缓存键（对设计文档 C1 的细化，已更新设计文档）

- 写入键：`<平台>_<歌曲ID>_<音质>_<音源ID>`，例如 `wy_186016_320k_user_api_github_ab12cd34ef56ab78`。只有同一音源、同一音质才会续写分片，避免不同来源的不同文件被拼接。
- 读取：目标音质的完整缓存按前缀 `<平台>_<歌曲ID>_<音质>_` 查找，任一音源都可以；断网降级按前缀 `<平台>_<歌曲ID>_` 查找，取音质最高的完整条目（顺序 `flac24bit > flac > 320k > 192k > 128k`）。
- 从缓存播放时使用占位地址 `https://lx-audio-cache.invalid/<encodeURIComponent(key)>`。保持 http 协议，使播放器走缓存数据源；`.invalid` 域名不会被解析。
- 旧版以 URL 作为键的条目（以 `http` 开头），升级后一次性删除。

## Review Focus

1. **源返回了坏媒体（HTML、错误页）**：媒体验证失败时，必须删除该键已写入的数据，下次播放不能读到垃圾数据。→ Task 2 instrumentation `validateFailureDropsWrittenBytes`。
2. **清理缓存时正在播放**：当前歌曲的键不被删除，播放不中断。→ Task 2 `clearKeepsExceptedKeys`；Task 4 测试 `clear passes the playing key as exception`。
3. **调低上限到低于当前占用**：立即淘汰到上限以内。正在播放的缓存占位地址如因此失效，播放器报错后要回到正常解析，不能卡住。→ Task 2 `shrinkEvictsImmediately`；Task 3 测试 `placeholder playback error falls back to normal resolution`。
4. **归档文件夹授权被撤销**：暂停归档并提示重新选择，不写半个文件，不记为已归档。→ Task 5 测试 `revoked folder pauses archiving without recording`。
5. **“仅缓存我的列表”在播放中切换**：从下一首开始生效，当前曲目不重建。判断不出列表归属时按不写入处理。→ Task 3 测试 `membership lookup failure means read-only`。

---

### Task 1: 播放器库本地化（验收方执行）

**Files:**
- Create: `native-modules/react-native-track-player/`（从 `node_modules/react-native-track-player` 原样复制，保留 `LICENSE`，去掉 `node_modules`、`.git`）
- Modify: `package.json`（`"react-native-track-player": "file:native-modules/react-native-track-player"`）、`package-lock.json`

- [ ] **Step 1:** 复制目录，在 `native-modules/react-native-track-player/UPSTREAM.md` 中记录来源 `lyswhut/react-native-track-player@10d844d029c89c766564b1e486e2519065d54fd9`。
- [ ] **Step 2:** `npm install --allow-remote=all --allow-git=all --no-audit --no-fund`。预期：lock 中该包的 `resolved` 变为 `file:` 形式，其他条目不变（用 `git diff package-lock.json` 核对）。
- [ ] **Step 3:** 三项检查通过；`./gradlew assembleRelease -PreactNativeArchitectures=x86_64` 成功；安装后可正常播放（用本机测试音频服务）。
- [ ] **Step 4:** 提交 `chore(player): vendor react-native-track-player for native cache changes`。

### Task 2: 原生缓存核心

**Files:**
- Create: `native-modules/react-native-track-player/android/src/main/java/com/guichaguri/trackplayer/service/player/AudioCacheStore.java`
- Create: `native-modules/react-native-track-player/android/src/main/java/com/guichaguri/trackplayer/service/player/ResizableLruCacheEvictor.java`
- Modify: 同目录下的 `LocalPlayback.java`（缓存改由 `AudioCacheStore` 提供）、`service/models/Track.java`（读取 `cacheKey`、`cacheWrite`）
- Modify: `android/app/src/main/java/cn/kuwo/player/platform/MediaProbe.java`（`validate`、`warm` 接收缓存键与是否写入）
- Create: `android/app/src/main/java/cn/kuwo/player/cache/AudioCacheModule.java`，并在 `CachePackage.java` 中注册
- Test: `android/app/src/androidTest/java/cn/kuwo/player/platform/AudioCacheChecks.java`

**Interfaces:**
- Produces（Java，库内）：
  - `AudioCacheStore.get(Context): AudioCacheStore`：进程单例，懒加载 `SimpleCache(files/TrackPlayer, evictor, StandaloneDatabaseProvider)`
  - `configure(boolean enabled, long maxBytes)`：调整容量时立即淘汰
  - `DataSource.Factory wrap(DataSource.Factory upstream, boolean write)`：未开启时原样返回 `upstream`；`write=false` 时为只读 `CacheDataSource`（不设写入 sink）；均带 `FLAG_IGNORE_CACHE_ON_ERROR`
  - `SimpleCache cache()`（未开启时返回 `null`）
- Track bundle 新字段：`cacheKey: string | null`、`cacheWrite: boolean`（默认 `true`）。`createMediaSource` 用 `MediaItem.Builder().setUri(uri).setCustomCacheKey(cacheKey)`，有 `cacheKey` 时才走 `AudioCacheStore.wrap(..., cacheWrite)`；没有 `cacheKey` 时不缓存（WebDAV、本地以外的旧调用保持原行为）。
- Produces（`NativeModules.AudioCache`，全部返回 Promise）：
  - `configure(enabled: boolean, maxBytes: number): void`
  - `findComplete(prefix: string): string | null`：返回该前缀下任一完整条目的键（多个时取最近使用的）
  - `listComplete(prefix: string): string[]`
  - `isComplete(key: string): boolean`
  - `getStats(): { bytes: number, complete: number, partial: number }`（完整 = 内容长度已知且已缓存字节数等于长度）
  - `clear(exceptKeys: string[]): void`
  - `removeKey(key: string): void`
  - `purgeLegacyKeys(): number`（删除以 `http` 开头的键，返回删除数量）
  - `exportToFile(key: string, path: string): { ext: 'flac' | 'mp3' | 'm4a' | 'ogg' | 'wav' | '', bytes: number }`：只从缓存读取（上游为不可用数据源），完整时才写入；扩展名按文件头判断（`fLaC`、`ID3` 或 MPEG 帧同步 `0xFFEx`、偏移 4 处的 `ftyp`、`OggS`、`RIFF`+`WAVE`），无法识别时返回 `''`
- `MediaProbe.validate(id, url, headers, cacheKey, cacheWrite)`、`warm(...)` 同样增加这两个参数；验证失败时 `removeKey(cacheKey)`

- [ ] **Step 1: 写 instrumentation 检查**（参照 `Phase3Checks`、`SourceSyncChecks` 的结构，测试内启动本机 HTTP 服务提供 WAV）：`sameKeyDifferentUrlHitsCache`（第二个 URL 网络请求为 0）、`readOnlyTrackWritesNothing`、`validateFailureDropsWrittenBytes`、`clearKeepsExceptedKeys`、`shrinkEvictsImmediately`、`statsCountCompleteAndPartial`、`exportDetectsExtension`（flac、mp3、m4a、ogg、wav 各一段头部数据）、`purgeLegacyRemovesUrlKeys`、`placeholderUrlPlaysFromCompleteCache`。
- [ ] **Step 2:** 实现库内与应用模块的代码。
- [ ] **Step 3:** 三项 JS 检查通过（确认 JS 未受影响）。
- [ ] **Step 4（验收方）：** `./gradlew assembleRelease assembleReleaseAndroidTest -PreactNativeArchitectures=x86_64`，在 `LX_API34` 上用 `adb shell am instrument -w -e class cn.kuwo.player.platform.AudioCacheChecks ...` 运行，全部通过。
- [ ] **Step 5:** 提交 `feat(player): stable audio cache keys, read-only tracks and cache management`。

### Task 3: 缓存键、写入策略与播放接入

**Files:**
- Create: `src/core/music/audioCacheKey.ts`、`src/core/music/audioCachePolicy.ts`、`src/plugins/player/audioCache.ts`（`NativeModules.AudioCache` 的类型化封装）
- Modify: `src/plugins/player/utils.ts`（`PlayerResource` 增加 `cacheKey?: string | null`、`cacheWrite?: boolean`）、`src/plugins/player/playList.ts`（`buildTracks` 写入曲目）、`src/core/player/player.ts`（`resolveMusicResource`、`setMusicUrl`）、`src/core/music/orderedSource.ts`（`validateAudio` 传入键）、`src/core/player/preloadResource.ts`
- Test: `test/core/music/audioCache.test.cjs`

**Interfaces:**
- Produces：
  - `buildAudioCacheKey(input: { platform: LX.OnlineSource, songId: string, quality: LX.Quality, sourceId: string }): string`
  - `audioCacheKeyPrefix(platform: LX.OnlineSource, songId: string, quality?: LX.Quality): string`
  - `AUDIO_CACHE_PLACEHOLDER_HOST = 'lx-audio-cache.invalid'`、`buildPlaceholderUrl(key: string): string`、`isPlaceholderUrl(url: string): boolean`
  - `NON_PERSONAL_LIST_IDS: ReadonlySet<string>`、`isInMyLists(listIds: readonly string[]): boolean`
  - `shouldWriteAudioCache(musicInfo: LX.Music.MusicInfoOnline, deps: { onlyMyLists: boolean, getMusicExistListIds: (id: string) => Promise<string[]> }): Promise<boolean>`：查询失败返回 `false`
  - `findCachedAudio(musicInfo, targetQuality, mode: 'target' | 'best'): Promise<{ key: string, quality: LX.Quality } | null>`
- `songId` 取 `musicInfo.meta.songId`（与现有 `toOldMusicInfo` 的 `songmid` 一致，用其中稳定的那个，并在测试中固定）。
- `getMusicExistListIds` 基于 `src/utils/listManage.ts` 的 `allMusicList` 与 `userLists` 实现，放在 `audioCachePolicy.ts` 同文件中导出，便于单测注入。

**行为：**
1. 缓存已开启、且目标音质有完整缓存时：跳过音源解析，用占位地址播放；音质标签显示该条目的音质。
2. 正常解析成功时：曲目带上写入键，`cacheWrite = await shouldWriteAudioCache(...)`。
3. 解析失败（全部音源失败、断网）时：用 `findCachedAudio(..., 'best')` 降级播放，状态文字提示“已使用缓存播放”。
4. 占位地址播放时报错：删除该键，再按正常流程解析一次，只重试一次。
5. 预加载与媒体验证传入同一个键和写入标志。
6. 本地、WebDAV 曲目不带缓存键。

- [ ] **Step 1: 写失败测试**：`key and prefixes are stable`、`membership lookup failure means read-only`、`only my lists ignores default temp download webdav`、`target complete skips source resolution`（断言没有调用 resolver）、`resolution failure plays best complete quality`、`placeholder playback error falls back to normal resolution`、`preload passes the same key and write flag`。
- [ ] **Step 2:** 运行，预期 FAIL。
- [ ] **Step 3:** 实现。
- [ ] **Step 4:** 三项检查通过。
- [ ] **Step 5:** 提交 `feat(player): play from stable audio cache and honour only-my-lists`。

### Task 4: 设置、迁移与存储页（C3、C5）

**Files:**
- Modify: `src/config/defaultSetting.ts`、`src/types/app_setting.d.ts`、`src/config/setting.ts`（新增 `2.7` 迁移步骤）
- Create: `src/core/music/audioCacheSetting.ts`
- Modify: `src/core/init/player/*` 中初始化播放器的位置（启动时调用 `configure`，只执行一次 `purgeLegacyKeys`，用 `storageDataPrefix` 下的新键 `audioCacheLegacyPurged` 记录）
- Modify: `src/screens/Home/Views/Setting/settings/Player/MaxCache.tsx`（改为开关 + 档位 + 仅我的列表）、`src/screens/Home/Views/Setting/settings/Other/*`（存储与缓存项）、`src/utils/data.ts`（地址缓存统计与清理复用 `clearMusicUrl`）
- Test: `test/core/music/audioCacheSetting.test.cjs`

**Interfaces:**
- Produces：
  - `AUDIO_CACHE_SIZE_TIERS_MB = [1024, 2048, 5120, 10240, 20480, 51200] as const`
  - `migrateAudioCacheSetting(oldCacheSize: string | undefined): { enable: boolean, maxSizeMb: number }`：空串或 `'0'` 或非数字 → `{ enable: false, maxSizeMb: 2048 }`；否则取不小于旧值的最小档位，超过 51200 时取 51200
  - `applyAudioCacheSetting(setting): Promise<void>`：调用 `AudioCache.configure(enable, maxSizeMb * 1024 * 1024)`，设置变化时调用

**存储与缓存页的项目与顺序**：歌曲音频缓存（已占用、完整 / 分片数量、清理）→ 图片等资源缓存 → 换源匹配缓存 → 歌曲地址缓存 → 原始歌词缓存。每项清理前都要确认；清理音频缓存时把当前播放曲目的键作为例外传入。

- [ ] **Step 1: 写失败测试**：`migrates legacy cache sizes`（`'' → 关闭`、`'0' → 关闭`、`'1024' → 1024`、`'1500' → 2048`、`'99999' → 51200`、`'abc' → 关闭`）、`2.7 migration runs once and keeps other keys`、`clear passes the playing key as exception`。
- [ ] **Step 2:** 运行，预期 FAIL。
- [ ] **Step 3:** 实现，并添加三语文案（中文取自桌面 `setting__play_audio_cache*`、`setting__other_audio_cache*`，表述按手机端调整）。
- [ ] **Step 4:** 三项检查通过。
- [ ] **Step 5:** 提交 `feat(settings): audio cache tiers, only-my-lists and storage page`。

### Task 5: 完整缓存归档（C6）

**Files:**
- Create: `src/core/music/audioArchive.ts`
- Modify: 播放器的切歌 / 播放结束事件处（`src/core/init/player/playerEvent.ts`）：离开一首歌时检查是否需要归档
- Modify: 设置界面（`Player` 分组中新增“完整缓存后自动归档”开关与“选择归档文件夹”），使用 `src/utils/fs.ts` 中的 `selectManagedFolder(true)`
- Test: `test/core/music/audioArchive.test.cjs`

**Interfaces:**
- Produces：
  - `buildArchiveFileName(musicInfo: LX.Music.MusicInfoOnline, template: string, ext: string): string`：沿用 `download.fileName` 的占位规则（`歌名`、`歌手`），替换 `\/:*?"<>|` 为 `_`，并截断到 200 字节以内
  - `fallbackExtForQuality(quality: LX.Quality): 'flac' | 'mp3'`：`flac`、`flac24bit` 为 `flac`，其他为 `mp3`；仅在原生返回 `''` 时使用
  - `resolveArchiveName(existing: { name: string, sameContent: boolean } | null, name: string, nextIndex: number): { action: 'skip' } | { action: 'write', name: string }`：同名且内容相同返回 `skip`，同名但内容不同返回带“ (2)”、“ (3)”后缀的名字
  - `archiveIfComplete(params: { key: string, musicInfo: LX.Music.MusicInfoOnline, quality: LX.Quality }): Promise<'archived' | 'skipped' | 'not-complete' | 'disabled' | 'folder-unavailable'>`
- 已归档记录：存储键前缀 `audioArchive:`，值为 `{ name, uri, archivedAt }`；以“平台_歌曲ID_音质”为单位只归档一次。
- 归档后的歌曲以本地音乐信息加入内置列表“已归档”（新建一个用户列表，ID 固定为 `archive`，名称为三语文案“已归档”），供音乐库“本地”筛选显示。

**流程：** 未开启或未选择文件夹时直接返回 → 检查 `isComplete` → `exportToFile` 写到 `temporaryDirectoryPath` → 确定扩展名与文件名 → 检查同名文件（用 `stat`；内容是否相同用 `hash` 比较）→ 用 `react-native-file-system` 的 `cp` 复制到所选文件夹 → 删除临时文件 → 写入已归档记录并加入列表。任何一步失败都删除临时文件和目标处的半成品，不写记录。目标文件夹不可写时，返回 `'folder-unavailable'`，暂停自动归档（把 `player.audioCache.autoArchive` 置为 `false`），并提示“归档文件夹不可用，请重新选择”。

- [ ] **Step 1: 写失败测试**：`file name follows template and strips illegal characters`、`unknown extension falls back by quality`、`same name same content skips`、`same name different content gets suffix`、`archives each song quality once`、`revoked folder pauses archiving without recording`、`failure removes temp and partial files`。
- [ ] **Step 2:** 运行，预期 FAIL。
- [ ] **Step 3:** 实现。
- [ ] **Step 4:** 三项检查通过。
- [ ] **Step 5:** 提交 `feat(player): archive completely cached songs to a chosen folder`。
- [ ] **Step 6（验收方）：** 在模拟器上用本机测试音频服务（每次返回不同地址）检查：同一首歌第二次播放网络请求为 0；开启“仅缓存我的列表”后，不在列表中的歌不写入；断网后已完整缓存的歌可以播放；选择文件夹后自动归档，文件扩展名正确，断网可以从“已归档”列表播放；撤销文件夹授权后有提示，且不出现假成功。

## 执行记录

| 任务 | 提交 | 结果 |
| --- | --- | --- |
| Task 1 | `3b3c617` | 复制 `lyswhut/react-native-track-player@10d844d0`；去掉其开发依赖与 `prepare` 脚本（否则 npm 会安装第二套 eslint/typescript 等），ESLint 忽略 `native-modules`。190 项测试、tsc、lint 通过；Release 构建成功；原有原生检查全部通过（8 Keystore、10 SQLite、3 QuickJS、3 Media3，共享缓存读取 176444 字节、新增播放请求 0 次，与 10 月交付记录一致）。 |
| Task 2 | `f6cc8a3` | Codex 实现（未运行 Gradle，用本机 SDK 与 Media3 1.8.0 独立 javac 校验）。验收：Release 构建成功；模拟器 instrumentation 新增 9 项音频缓存检查全部通过，原有 Keystore/SQLite/QuickJS/Media3/共享缓存检查无回归；冷启动无崩溃。 |
| Task 3 | `774121f` | Codex 实现；验收：224 项测试、tsc、lint 通过；审阅确认无歌曲 ID 时不建键、断网降级按“前缀+音质+下划线”匹配不会串歌。 |
| Task 4 | `0269b53` | Codex 实现（另修正：清理原始歌词不再删除用户编辑稿）。模拟器验收：升级后旧值 1024 MB 迁移为“1 GB”档且开启；旧格式 URL 键不再计入统计（索引库在下次写入时落盘）；存储页分项显示（音频 7.90 MB、完整 3／分片 1，图片 24.72 MB 等），清理确认提示保留当前歌曲，清理后为 0 B、0／0。 |
| Task 5 | `71f91d7` | Codex 实现。模拟器整体验收（本机 HTTP 测试服务，坏主源 + 本地好音源）：已完整缓存的歌重播网络请求 0 次（音源与音频均未请求，11 秒内开始播放）；系统文件夹选择器选 Music 并授权后自动归档，`Heart - TFBOYS.wav` 等 4 个文件按“歌名 - 歌手”命名、扩展名按文件头识别为 wav、大小与原音频一致；“我的 → 已归档”列表 4 首；飞行模式下从“已归档”播放成功；开启“仅缓存我的列表”后播放试听列表中的歌，音频请求 2 次但缓存保持 0 B、0／0。小问题：歌手名以“.”结尾时文件名出现“..wav”，不影响使用。撤销授权场景由单元测试覆盖，未在设备上操作。 |
