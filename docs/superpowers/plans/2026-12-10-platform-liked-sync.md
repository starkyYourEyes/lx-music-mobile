# 平台"我喜欢"展示与同步：实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal：** 网易云和 QQ 的"我喜欢"在手机端可以查看和删除（酷狗这一轮暂缓，见 spec §11）；本地"我喜欢"的加入和移除会双向同步到对应平台，手机端和桌面端都生效。

**Architecture：**
- 每个平台实现同一个 `LikedService` 接口，包含 locate、list、add、remove 四个操作。
- 一个同步调度器挂在本地列表事件上：手机端是 `src/event/listEvent.ts`，桌面端是主进程的 `ListEvent`。调度器按平台串行执行，失败时汇总成一个报错框。
- 手机端新增一种 ListDetail 页面，用来显示平台"我喜欢"。首页卡片和 Library 平台分页都跳到这个页面。
- 桌面端侧栏里平台"我喜欢"的复制列表：同步后刷新，并且可以删除。

**Tech Stack：** React Native（TypeScript）、Electron + Vue（TypeScript），测试用 `node --test`（`.cjs` 和 `.js`，通过 `load-ts-module` 加载 TS）。

**Spec：** `docs/superpowers/specs/2026-12-10-platform-liked-sync-design.md`。执行每个任务前都要先读 spec，计划里引用的 § 编号都指 spec。

**执行方式（用户偏好）：**
- Task 1 和 Task 11 由 Claude 亲自执行，因为要动用户的真实账号。
- 其余任务交给 Codex 实现。Claude 审查 diff、提交（作者身份沿用仓库现有的），然后验收。
- 手机端在分支 `feat/desktop-sync-spotify-ui` 上做；桌面端在 `/home/zh/projects/lx-music-desktop` 的 master 上做。
- 不 push。

## Global Constraints

- `isRemote == true` 的列表事件**绝不**调用平台接口。
- 这些操作**不**调用平台：`list_music_clear`、`list_music_overwrite`、`list_data_overwrite`（spec §5.2）。
- 这一轮只有 `source` 为 `wy`、`tx` 的歌参与同步，分别对应 netease、qq_music。`kg` 的歌不调用平台，所有酷狗界面保持现状（spec §11）。
- 网易云移除一律用 `playlist/manipulate/tracks`（`op=del`），**不能用** `radio/like` 的 `like=false`，实测无效（spec §6）。
- 平台没登录：跳过，不报错（spec §5.2）。
- 平台失败不回滚本地操作，只弹报错框（spec §3）。
- `StaleAccountError`（用户切换或退出账号）不弹框。其他错误都要弹框，包括 `accountCall` 抛出的"平台登录已失效"（spec §5.2）。
- 报错框：一次操作只弹一个。正文最多列 5 个歌名，其余写"等 N 首"（spec §5.4）。
- 文案要有 zh-cn、zh-tw、en 三种语言，占位符用单花括号 `{name}`（两个仓库现有的写法）。
- 不能在日志、测试快照、提交或输出里出现 cookie、token 等凭据。
- 同一平台的同步操作按发生顺序串行执行，保证最后的平台状态和最后的本地状态一致。
- 手机端验证命令：`npm run test:logic`、`npm run lint`、`node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json`。
- 桌面端验证命令：`npm run typecheck`、`npm run test:unit`，以及受影响的 `node --test build-config/<file>.test.js`。
- 开工前在两个仓库各跑一次上面的命令，记下基线。任务完成时不能比基线多出新的失败。

## Review Focus

1. **很快地连点两次 ♥（加了又删）。** 平台最后不能留着这首歌，靠调度器按平台串行保证。测试在 Task 6 和 Task 9：`serializes add then remove for the same provider`。
2. **本地"我喜欢"里很多歌从没同步过**（功能上线前加的、没登录时加的）。删掉这些歌时平台上找不到，应该静默跳过，不弹框。测试在 Task 3、4（`remove skips songs missing on platform`）和 Task 6（`skipped songs do not report`）。
3. **登录在同步途中过期。** 要弹框；用户主动切换账号时则静默。测试在 Task 6 和 Task 9：`auth expiry reports but stale account is silent`。
4. **在平台页删歌后，本地"我喜欢"随之删除。** 这一步本地删除不能再触发一次平台移除。测试在 Task 7（`page removal calls platform once`）和 Task 10。
5. **平台"我喜欢"有上千首。** 分页要拉全，并且能正常结束。测试在 Task 3、4：`list pages until complete`（造 650 首的数据）。

---

### Task 1：用真实账号实测（Claude 执行）——已完成网易云和 QQ，酷狗暂缓（spec §6、§11）

**Files：**
- 修改：`docs/superpowers/specs/2026-12-10-platform-liked-sync-design.md` §6，把每个"需实测"换成结论。
- 临时脚本放在 scratchpad，不入库。

**Interfaces：** Produces：spec §6 里的实测结论，Task 3、4、5 按结论只实现一条路径。

- [ ] **Step 1：找出可用的已登录账号。**
  - 桌面端（`~/.config/starky-lx-music-desktop`）的凭据用 Electron safeStorage 加密。实测脚本要用桌面端的 Electron 运行，app 名称和桌面端相同，通过桌面端自己的凭据模块解密。
  - 如果某个平台在桌面端没登录，就请用户先在桌面端登录该平台。
  - 输出里只能出现"有没有登录"和账号 id 的后 4 位。
- [ ] **Step 2：每个平台选一首测试歌。**
  - 先拉取"我喜欢"，记下总数，确认测试歌不在列表里。如果已经在，换一首。
  - 网易云和 QQ 选当前热门榜上的一首；酷狗选一首有多种音质的歌。
- [ ] **Step 3：网易云。**
  - 用 `/weapi/radio/like` 加入（`like=true`），重新拉取确认出现。
  - 用 `like=false` 移除，重新拉取。
  - 如果歌没消失，改用 `/api/playlist/manipulate/tracks`（`op=del`）再删，并记录"like=false 无效"。
- [ ] **Step 4：QQ。**
  - 用 `AddSonglist`（dirId 201，tid 0）加入，确认出现。
  - 用 `DelSonglist`（tid 0）移除。如果返回 500026 或歌没消失，改用账号里 dirid 201 对应的真实 tid 再删，并记录结论。
  - 同时确认 `CgiGetDiss`（dirid 201）的分页参数和返回字段：`songlist`、`total_song_num`、`hasmore`，以及每首歌的 `id`、`mid`、`type`。
- [ ] **Step 5：酷狗。**
  - 在 `/v7/get_all_list` 里确认"我喜欢"那一行的 `is_def` 值和 `listid`。
  - 用 `add_song` 加入。
  - 用 `get_list_all_file_v3` 拉取，记录这首歌那一行的 `fileid`、`hash`、`mixsongid` 或 `album_audio_id`，并和本地 `normalizeKugouSong` 得到的 `meta.hash`、`meta._qualitys[*].hash`、`meta.songId` 对比。
  - 用这个 `fileid` 调 `delete_songs`，重新拉取确认消失。
  - 用旧的 `/v4/get_list_all_file` 对比 `fileid`，记录两者是否一致。
- [ ] **Step 6：收尾核对。** 每个平台的总数都和测前一致，三首测试歌都不在列表里。
- [ ] **Step 7：把结论写回 spec §6，然后提交。**
```bash
git add docs/superpowers/specs/2026-12-10-platform-liked-sync-design.md
git commit -m "docs: record live probe results for platform liked APIs"
```

---

### Task 2：手机端公共部分（平台键、接口、报错汇总）

**Files：**
- 创建：`src/core/platform/liked/types.ts`、`src/core/platform/liked/keys.ts`、`src/core/platform/liked/report.ts`
- 修改：`src/types/platform.d.ts`，给 `PlatformPlaylistSummary` 加 `liked?: boolean`
- 修改：`src/lang/zh-cn.json`、`zh-tw.json`、`en-us.json`
- 测试：`test/core/platform/liked.test.cjs`

**Interfaces（Produces）：**
```ts
// types.ts
export interface LikedEntry { song: LX.Music.MusicInfo, handle: string } // handle：删除用的平台编号（wy 用 songId；tx 用 `${songId}:${songType}`；kg 用 fileid）
export interface LikedFailure { song: LX.Music.MusicInfo, error: string }
export interface LikedResult { done: LX.Music.MusicInfo[], skipped: LX.Music.MusicInfo[], failed: LikedFailure[] }
export interface LikedService {
  locate: () => Promise<LX.PlatformPlaylistSummary> // 当前账号的"我喜欢"；找不到就抛错
  list: () => Promise<LikedEntry[]>                  // 每次都完整拉取，顺序和平台一致
  add: (songs: LX.Music.MusicInfo[]) => Promise<LikedResult>    // skipped = 平台上已有
  remove: (songs: LX.Music.MusicInfo[]) => Promise<LikedResult> // 内部先 list 再匹配；skipped = 平台上没有
}
export type LikedAction = 'add' | 'remove'
export interface LikedReport { provider: Provider, action: LikedAction, failed: LikedFailure[] }
// keys.ts
export const likedProvider: (song: LX.Music.MusicInfo) => Provider | null
export const likedKeys: (song: LX.Music.MusicInfo) => string[]
export const sameLikedSong: (a: LX.Music.MusicInfo, b: LX.Music.MusicInfo) => boolean // 两首歌的 key 集合有交集，并且属于同一平台
// report.ts
export const formatLikedReports: (reports: LikedReport[], t: (key: string, vars?: Record<string, string | number>) => string) => { title: string, message: string }
export const createLikedReporter: (show: (title: string, message: string) => Promise<void>, t: ..., windowMs?: number) => (report: LikedReport) => void
```

- [ ] **Step 1：写测试。**
  - `likedKeys`：
    - wy 歌曲得到 `['id:<数字>']`，`id: 'wy_123'` 和 `meta.songId: '123'` 都能取到。
    - tx 歌曲得到 `mid:<meta.songId>`；如果 `meta.id` 是正整数，再加 `id:<meta.id>`。
    - `kg`、`kw` 等其他来源返回 `[]`，`likedProvider` 返回 `null`。这一轮酷狗暂缓，酷狗的平台键在 Task 5 里补。
  - `sameLikedSong`：两首 tx 歌一首只有 mid、一首有 mid 加数字 id，只要 mid 相同就返回 `true`；wy 和 tx 的歌即使 id 字面相同也返回 `false`。
  - `formatLikedReports`：
    - 7 首失败时，正文列 5 个歌名，后面接"等 2 首"。
    - 两个平台的报告合并成一个标题和一段多行正文。
  - `createLikedReporter`：
    - 时间窗口内的 3 份报告只调用一次 `show`。
    - 第一个框还没关时来了新报告，等它关掉后再弹下一个，不叠加。
- [ ] **Step 2：** 运行 `node --test test/core/platform/liked.test.cjs`，预期 FAIL。
- [ ] **Step 3：实现三个文件，并补文案 key。** `windowMs` 默认 800。文案 key：
  - `liked_sync_failed_title`：zh-cn"平台'我喜欢'同步失败"。
  - `liked_sync_add_failed`：zh-cn"{platform}：《{names}》未能加入'我喜欢'：{error}"。
  - `liked_sync_remove_failed`：zh-cn"{platform}：《{names}》未能从'我喜欢'移除：{error}"。
  - `liked_sync_more`：zh-cn"等 {count} 首"。
  - `liked_remove`：zh-cn"从'我喜欢'删除"。
  - 平台名用现有的 `platformNames` 文案。
  - zh-tw 和 en 照现有风格翻译。
- [ ] **Step 4：** 运行 Step 2 的命令，预期 PASS。再跑 `npm run lint`。
- [ ] **Step 5：提交。**
```bash
git add src/core/platform/liked src/types/platform.d.ts src/lang test/core/platform/liked.test.cjs
git commit -m "feat(liked): shared keys, service contract and failure reports"
```

---

### Task 3：手机端网易云 LikedService

**Files：**
- 创建：`src/core/platform/liked/netease.ts`
- 修改：`src/core/netease/index.ts`
  - `getUserPlaylists` 对 `specialType == 5` 并且 `creator.userId == accountKey` 的那一行，设置 `liked: true`。
  - `likeMusic(musicInfo, like)` 保持不变，只用来加入。
  - 新增 `removeFromPlaylist(pid: string, songIds: string[]): Promise<void>`：调用 `/weapi/playlist/manipulate/tracks`，参数 `{ op: 'del', pid, trackIds: JSON.stringify(songIds), imme: 'true' }`；返回码 512 时把 id 列表重复一遍再请求一次（照抄上游）；最后的返回码不是 200 就抛错。
- 测试：`test/core/platform/likedNetease.test.cjs`

**Interfaces：**
- Consumes：Task 2 的类型和 `likedKeys`。
- Produces：
```ts
export const createNeteaseLiked: (deps: {
  getUserPlaylists: () => Promise<LX.PlatformPlaylistSummary[]>
  getPlaylistDetail: (id: string, page: number, limit: number) => Promise<{ list: LX.Music.MusicInfo[], total: number }>
  like: (song: LX.Music.MusicInfo) => Promise<void>                // 加入
  removeFromPlaylist: (pid: string, songIds: string[]) => Promise<void> // 移除，一次批量
  concurrency?: number // 加入的并发数，默认 3
}) => LikedService
```

- [ ] **Step 1：写测试（全部 mock deps）。**
  - `locate`：返回 `liked` 的那一项；没有 `liked` 的项时抛错。
  - `list pages until complete`：总共 650 首、每页 200，要拉 4 页，拿到 650 条，`handle` 是数字 ID。
  - `add`：每首调用 `like(song)`，并发不超过 3；其中一首抛错时，只有这一首进 `failed`；平台上已有的歌进 `skipped`。
  - `remove`：平台上有的歌合并成一次 `removeFromPlaylist(likedPid, [id...])`；这一次调用抛错时，这一批全部进 `failed`。
  - `remove skips songs missing on platform`：平台上没有的歌进 `skipped`，不调用 `removeFromPlaylist`。
  - `removeFromPlaylist`（用 mock 的 `requestWeapi` 测）：第一次返回 512 时，第二次请求的 `trackIds` 是重复后的数组；返回 200 时 resolve；返回 500 时 reject。
- [ ] **Step 2：** 运行 `node --test test/core/platform/likedNetease.test.cjs`，预期 FAIL。
- [ ] **Step 3：实现 `createNeteaseLiked`，并修改 `getUserPlaylists`。**
- [ ] **Step 4：** 运行测试，预期 PASS。再跑 `npm run test:logic`，现有的 netease 测试不能变红。
- [ ] **Step 5：提交** `feat(liked): NetEase liked service`。

---

### Task 4：手机端 QQ LikedService

**Files：**
- 创建：`src/core/platform/qq/likedSongs.ts`、`src/core/platform/liked/qq.ts`
- 修改：`src/core/platform/qq/feedback.ts`
  - 新增批量的 `addLiked(items)` 和 `removeLiked(items)`，复用现有的 `sendRequest`（musicu），分别用 `AddSonglist` 和 `DelSonglist`，`dirId: 201, tid: 0`。
  - 原来的 `likeMusic` 改成调用 `addLiked`。
- 修改：`src/core/platform/qq/userPlaylists.ts`，created 列表里 `dirid == 201` 的那一行设置 `liked: true`。
- 测试：`test/core/platform/likedQQ.test.cjs`

**Interfaces（Produces）：**
```ts
// qq/likedSongs.ts
export const createQQMusicLikedSongService: (deps: { fetchImpl: typeof fetch, getCookie: () => string }) => {
  getLikedSongs: () => Promise<LX.Music.MusicInfo_tx[]>  // CgiGetDiss，dirid 201，按 hasmore/total_song_num 分页拉完
  resolveSongIds: (mids: string[]) => Promise<Map<string, { songId: number, songType: number }>>
}
// liked/qq.ts
export interface QQSongRef { songId: number, songType: number }
export const qqSongType: (type?: number) => number // 0 和 1 → 0；5、111、112、113 原样；其他 → 1
export const createQQLiked: (deps: {
  getUserPlaylists: () => Promise<LX.PlatformPlaylistSummary[]>
  getLikedSongs: () => Promise<LX.Music.MusicInfo_tx[]>
  resolveSongIds: (mids: string[]) => Promise<Map<string, QQSongRef>>
  addLiked: (items: QQSongRef[]) => Promise<void>
  removeLiked: (items: QQSongRef[]) => Promise<void>
}) => LikedService
```
- `tid`：固定传 0（实测可用，spec §6）。`removeLiked` 的 `tid` 参数去掉，签名改为 `removeLiked: (items: QQSongRef[]) => Promise<void>`。
- `getLikedSongs` 的请求参数用 spec §6 里实测的那一组；行数据用现有的 `normalizeQQMusicTracks` 转成歌曲。
- `resolveSongIds` 用哪个 QQ 接口，由实现者选（spec §9）。用 Task 1 里的测试歌验证过的接口优先。

- [ ] **Step 1：写测试。**
  - `qqSongType`：输入 0、1、5、111、2、`undefined`，依次得到 0、0、5、111、1、0。
  - `add`：有 `meta.id` 的歌直接批量加入，只发一个请求，`v_songInfo` 有 2 项。缺 `meta.id` 的歌先 `resolveSongIds`；解析不出来的进 `failed`，其余照常加入。
  - `add` 时平台上已有的歌进 `skipped`，不发请求。
  - `remove`：先 `getLikedSongs` 匹配，只发一次批量 `removeLiked`。
  - `remove skips songs missing on platform`。
  - `list pages until complete`：650 首，用 mock 的 `fetchImpl` 测 `getLikedSongs`，按 `hasmore` 结束分页。
  - 返回码 1000 时抛 `QQMusicAuthError`，沿用现有的 `sendRequest` 行为。
- [ ] **Step 2：** 运行 `node --test test/core/platform/likedQQ.test.cjs`，预期 FAIL。
- [ ] **Step 3：实现。**
- [ ] **Step 4：** 测试 PASS，`npm run test:logic` 不新增失败。
- [ ] **Step 5：提交** `feat(liked): QQ Music liked service`。

---

### Task 5：手机端酷狗 LikedService（暂缓，这一轮不执行，见 spec §11）

> 等用户能登录酷狗、补完酷狗实测后再执行。届时同时在 Task 2 的 `likedKeys` 里补上酷狗规则：`meta.hash` 和每个 `meta._qualitys[*].hash` 转大写后生成 `hash:<HASH>`；`meta.songId` 是纯数字时再加 `mix:<meta.songId>`。另外 `likedProvider` 对 `kg` 返回 `kugou`，以及补齐 Task 7、8、10 里的酷狗部分。

**Files：**
- 修改：`src/core/platform/kugou/api.ts`，新增三个接口，签名、加密方式和 `x-router` 照桌面端 `kugoumusicapi` 的对应模块移植：
  - `cloudListSongs({ cookie, listid, page, pagesize })`：v3 还是 v4 按 Task 1 的结论；
  - `cloudListAdd({ cookie, listid, songs })`；
  - `cloudListDelete({ cookie, listid, fileids })`。
- 修改：`src/core/platform/kugou/userPlaylists.ts`
  - 导出 `isKugouLikedRow(row): boolean`：`is_def == 2`（或 Task 1 确认的值）为真；找不到这种行时，名称为"我喜欢"的为真。
  - 符合的那一行，对应的 summary 设置 `liked: true`。
- 创建：`src/core/platform/liked/kugou.ts`
- 测试：`test/core/platform/likedKugou.test.cjs`

**Interfaces（Produces）：**
```ts
export const createKugouLiked: (deps: {
  api: Pick<KugouApi, 'userPlaylist' | 'cloudListSongs' | 'cloudListAdd' | 'cloudListDelete'>
  getCookie: () => string
  getProfile: () => LX.KuGouMusic.Profile | null
}) => LikedService
```
- `locate` 和其他操作内部用 `userPlaylist` 的行加上 `isKugouLikedRow` 拿到 `listid`，不写死。
- `list` 的行用 `normalizeKugouSong` 转成歌曲，`handle = String(row.fileid)`。

- [ ] **Step 1：写测试。**
  - `locate`：从 3 行里认出 `is_def == 2` 的那一行。没有 `is_def == 2` 的行时，按名称"我喜欢"匹配。
  - `list pages until complete`：650 首、每页 300，拉 3 页结束。
  - `add`：只调用一次 `cloudListAdd`，`songs` 每项带 `name`、`hash`、`album_id`、`mixsongid`，缺的字段传 0。平台上已有的歌进 `skipped`。
  - `remove`：本地歌的 `meta.hash` 是 128k，平台行的 hash 是这首歌的 320k hash 并且大小写不同，仍然能匹配上；只调用一次 `cloudListDelete`，`fileids` 正确。
  - `remove skips songs missing on platform`。
  - 每次 `remove` 都重新调用 `cloudListSongs`，不复用上一次 `list` 的结果。
- [ ] **Step 2：** 运行 `node --test test/core/platform/likedKugou.test.cjs`，预期 FAIL。
- [ ] **Step 3：实现。**
- [ ] **Step 4：** 测试 PASS，`npm run test:logic` 不新增失败。
- [ ] **Step 5：提交** `feat(liked): KuGou liked service`。

---

### Task 6：手机端同步调度器和列表事件挂钩

**Files：**
- 创建：`src/core/platform/liked/sync.ts`、`src/core/platform/liked/index.ts`
- 修改：`src/event/listEvent.ts`
  - 删除 `import { likeMusic } from '@/core/netease'` 及其调用。
  - `list_music_add`、`list_music_move`、`list_music_remove` 接入调度器。
- 修改：`src/core/list.ts`，`removeListMusics(listId, ids, options?: { platformSync?: boolean })` 把 options 透传下去。
- 修改：`src/screens/Home/Views/Recommend/usePlatformHome.ts`、`src/screens/ListDetail/index.tsx`
  - QQ 的 ♥ 只调用 `favoriteSong`，删掉 `platformFeedback(..., false)` 和 `home_qq_sync_failed`。
  - "不喜欢"不变。
  - 成功时的 toast 改成现有的"已收藏"类文案，由实现者选。
- 修改：三种语言的文案文件，删除不再使用的 `home_qq_sync_failed`。
- 测试：`test/core/platform/likedSync.test.cjs`

**Interfaces：**
- Consumes：Task 2、3、4。
- Produces：
```ts
// sync.ts
export const createLikedSync: (deps: {
  isLoggedIn: (p: Provider) => boolean
  service: (p: Provider) => LikedService
  run: <T>(p: Provider, task: () => Promise<T>) => Promise<T> // 线上传 accountCall
  report: (r: LikedReport) => void
  onSynced?: (p: Provider) => void // 某平台这一批里有 done 时调用；手机端不用，桌面端 Task 10 用它刷新复制列表
}) => {
  added: (songs: LX.Music.MusicInfo[]) => Promise<void>
  removed: (songs: LX.Music.MusicInfo[], remaining: LX.Music.MusicInfo[]) => Promise<void>
}
// index.ts
export const likedService: (p: Provider) => LikedService // 接到真实的 netease、qq 实现；kugou 这一轮抛 "not supported"，但 likedProvider 已保证不会走到这里
export const likedSync: ReturnType<typeof createLikedSync> // report 接 createLikedReporter(tipDialog 包装)
export const loadLikedSongs: (p: Provider) => Promise<LX.Music.MusicInfo[]>
```

listEvent 规则（只在 `!isRemote` 时生效）：
- `list_music_add`：`listId == LOVE` → `likedSync.added(musicInfos)`。
- `list_music_move`：`toId == LOVE` → `added`；`fromId == LOVE` → `removed(musicInfos, 移动后的 LOVE)`。
- `list_music_remove(listId, ids, isRemote = false, options = {})`：`listId == LOVE` 并且 `options.platformSync !== false` 时，先从 `getListMusics(LOVE)` 取出这些 id 对应的歌，删除之后再调用 `removed(歌曲, 删除后的 LOVE)`。
- 所有调用都用 `void`，不 await，不阻塞本地操作。

- [ ] **Step 1：写测试（mock deps）。**
  - `added` 把 wy、tx、kg、kw 混在一起的歌按平台分组，wy、tx 各调一次 `add`，kg 和 kw 被忽略。
  - 没登录的平台不调用 `service`，也不 `report`。
  - `removed` 时，`remaining` 里还有同一首（`sameLikedSong`）的歌不提交给平台。
  - `serializes add then remove for the same provider`：
    - 第一次 `add` 还没 resolve 时就调用 `removed`；
    - `remove` 要等 `add` 结束后才开始；
    - 不同平台之间互不阻塞。
  - `auth expiry reports but stale account is silent`：
    - `run` 抛出 `Error('平台登录已失效，请重新登录')` 时，`report` 一次，这一批歌全部算失败；
    - 抛出 `name == 'StaleAccountError'` 的错误时，不 report。
  - `skipped songs do not report`：只有 `failed` 非空时才 report。
  - 用 `load-ts-module` 加载 `src/event/listEvent.ts`，mock 掉 `@/core/platform/liked`，验证：
    - `isRemote = true` 时三个事件都不调用 `likedSync`；
    - `list_music_clear` 和 `list_music_overwrite` 不调用；
    - `platformSync: false` 时不调用 `removed`。
- [ ] **Step 2：** 运行 `node --test test/core/platform/likedSync.test.cjs`，预期 FAIL。
- [ ] **Step 3：实现。**
- [ ] **Step 4：** 测试 PASS。`npm run test:logic`、lint、tsc 都不新增失败。
- [ ] **Step 5：提交** `feat(liked): sync local Liked songs changes to platforms`。

---

### Task 7：手机端平台"我喜欢"页面、首页卡片和 Library 入口

**Files：**
- 修改：`src/screens/ListDetail/model.ts`，`ListDetailParams` 增加 `{ kind: 'liked', provider: Provider, cover?: string }`。入口（首页卡片、Library）已经知道歌单封面，直接传进来。
- 修改：`src/screens/ListDetail/data.ts`
  - `liked` 分支返回 `complete(await loadLikedSongs(provider))`。
  - 这个分支不调用 `onCached`，避免先闪出旧数据。
- 修改：`src/screens/ListDetail/useDetailProfile.ts`，标题用 `library_liked`，封面用 `params.cover`。
- 修改：`src/screens/ListDetail/TrackActions.tsx` 和 `index.tsx`
  - `liked` 页面的歌曲菜单增加 `liked_remove`。
  - 多选的删除也走同一个函数。
- 修改：`src/core/platform/liked/index.ts`，新增 `removeFromPlatformLiked`（签名见下）。
- 修改：`src/screens/Home/Views/Recommend/quickGrid.ts` 和 `index.tsx`
  - 网易云和 QQ：未登录时不生成 `love` 卡片；已登录时 `openQuick('love')` 打开 `{ kind: 'liked', provider, cover }`。
  - 酷狗：`love` 卡片保持现状，始终显示并打开本地"我喜欢"（spec §11）。
  - 封面取 `refreshPlatformPlaylists(provider, 'created')` 里 `liked` 那一项的 `coverUrl`；取不到就不传 cover。
  - `homeShelf.tsx` 里 `section.id == 'love'` 的分支按同样规则处理。
- 修改：`src/screens/Home/Views/Mylist/PlatformLists.tsx`，`item.liked` 为真时打开 `{ kind: 'liked', provider, cover: item.coverUrl }`。酷狗这一轮不设置 `liked`，所以酷狗分页不受影响。
- 测试：`test/screens/platformLiked.test.cjs`；`test/screens/homeCards.test.cjs` 和 `listDetail.test.cjs` 里受影响的断言要更新。

**Interfaces：**
- Consumes：Task 6 的 `likedService`、`loadLikedSongs`，Task 2 的 `sameLikedSong` 和报错汇总。
- Produces：
```ts
export const removeFromPlatformLiked: (p: Provider, songs: LX.Music.MusicInfo[]) => Promise<LikedResult>
```

`removeFromPlatformLiked` 的顺序：
1. 在 `accountCall` 里调用 `likedService(p).remove(songs)`。
2. 对 `done` 加 `skipped` 里的每首歌，找出本地 LOVE 里所有 `sameLikedSong` 的条目，用 `removeListMusics(LOVE, ids, { platformSync: false })` 删除。
3. `failed` 交给 reporter 弹框。
4. 页面用 `removeTrack` 去掉 `done` 和 `skipped` 的歌。

- [ ] **Step 1：写测试。**
  - `buildQuickGrid({ platform: 'wy', loggedIn: false, ... })` 不包含 `love`，已登录时包含；`platform: 'kg'` 无论是否登录都包含 `love`，打开的是本地"我喜欢"。
  - `page removal calls platform once`：
    - mock 的 `remove` 返回 `done: [A]`、`failed: [B]`；
    - 本地 LOVE 里有 A 和 B；
    - 结果：只删除 A，并且是带 `platformSync: false` 调用的；`report` 一次，内容包含 B；`service.remove` 一共只被调用 1 次。
  - `data.ts` 的 `liked` 分支不调用 `onCached`。
  - `PlatformLists` 里 `liked: true` 的条目跳转参数是 `{ kind: 'liked', provider, cover }`。
- [ ] **Step 2：** 运行 `node --test test/screens/platformLiked.test.cjs`，预期 FAIL。
- [ ] **Step 3：实现。**
- [ ] **Step 4：** `npm run test:logic`、lint、tsc 都不新增失败。
- [ ] **Step 5：提交** `feat(liked): platform Liked songs page with removal`。

---

### Task 8：桌面端三个平台的 LikedService

**Files：**
- 创建：`src/main/modules/platformLiked/types.ts`、`keys.ts`
  - 照搬手机端 Task 2 的同名接口。
  - 报错文案要用渲染进程的 i18n，所以 `formatLikedReports` 和 `createLikedReporter` 放到 Task 9 的渲染进程里。
  - 跨进程传递的 `LikedReport` 载荷类型放在 `src/common/types/` 下。
- 创建：`src/main/modules/platformLiked/netease.ts`、`qq.ts`
  - 工厂签名和手机端 Task 3、4 的 `createNeteaseLiked`、`createQQLiked` 相同。
  - deps 接到桌面端现有模块：
    - 网易云加入：`src/main/modules/netease.ts` 的 `neteaseApi.like`（`like: true`），以及用户歌单和歌单详情。
    - QQ：`src/main/modules/qqMusic/feedback.ts` 加 `addLiked`、`removeLiked`；新建 `qqMusic/likedSongs.ts`。
    - 网易云移除：`src/main/modules/netease/api.ts` 的 `endpointNames` 加入 `playlist_tracks`，调用参数 `{ cookie, op: 'del', pid, tracks: ids.join(',') }`。上游模块自己处理 512，检查返回 `body.body.code == 200`（实测时外层 `body` 没有 `code`）。
    - 酷狗暂缓，不建 `kugou.ts`（spec §11）。
- 修改：`src/common/types/list.d.ts`
  - `PlatformPlaylistSummary` 加 `liked?: boolean`；
  - `UserListProfile` 加 `liked?: boolean`。
- 修改：网易云和 QQ 的 `userPlaylists.ts`，标记 `liked`，规则同手机端 Task 3、4。酷狗不改。
- 测试：`build-config/platform-liked-services.test.js`

**Interfaces（Produces）：**
- `src/main/modules/platformLiked/index.ts` 导出 `likedService(p: LX.PlatformPlaylistProvider): LikedService`。
- 每个平台的调用都包在该平台现有的认证包装里，比如 QQ 的 `runAuthenticatedRequest`。

- [ ] **Step 1：写测试。** 把手机端 Task 2 到 4 的用例改写到桌面端：平台键、分页 650 首、`skipped`、网易云批量移除和 512 重试、QQ songType 映射。
- [ ] **Step 2：** 运行 `node --test build-config/platform-liked-services.test.js`，预期 FAIL。
- [ ] **Step 3：实现。**
- [ ] **Step 4：** 测试 PASS；`npm run typecheck`、`npm run test:unit` 不新增失败。
- [ ] **Step 5：提交** `feat(liked): platform liked services in the main process`。

---

### Task 9：桌面端同步挂钩和报错框

**Files：**
- 创建：`src/main/modules/platformLiked/sync.ts`
  - `createLikedSync` 的签名和手机端 Task 6 相同。
  - `report` 改为向主窗口发送 IPC 事件。
- 修改：`src/main/event/ListEvent.ts`
  - `list_music_add`、`list_music_move`、`list_music_remove` 按手机端 Task 6 的"listEvent 规则"调用 `likedSync`。
  - `list_music_remove(listId, ids, isRemote = false, options: { platformSync?: boolean } = {})`：删除前用 `global.lx.worker.dbService.getListMusics(LIST_IDS.LOVE)` 取出要删的歌，删除后再取一次作为 `remaining`。
- 修改：`src/common/ipcNames.ts`，`WIN_MAIN_RENDERER_EVENT_NAME` 增加：
  - `platform_liked_sync_failed`（主进程到渲染进程，载荷 `LikedReport[]`）；
  - `platform_liked_changed`（主进程到渲染进程，载荷是 provider）。
- 创建：`src/renderer/utils/platformLikedReport.ts`，照搬手机端 Task 2 的 `formatLikedReports` 和 `createLikedReporter`。`show` 接 `src/renderer/plugins/Dialog`。
- 修改：渲染进程。在应用初始化时注册 `platform_liked_sync_failed` 的监听，把收到的报告交给 reporter。具体挂在哪个 `useApp` 初始化文件由实现者定。
- 修改：`src/renderer/store/list/action.ts`
  - 删掉 `syncNeteaseLikedMusics`、`syncQQMusicLikedMusics`、`settleWithConcurrency`，以及 `addListMusics` 的 `wait*Sync`、`skip*Sync` 选项。
  - 删掉 `src/renderer/store/localMusic/action.ts` 里的 `skipNeteaseSync`。
  - 删掉渲染进程里不再使用的 `likeNeteaseMusic`、`likeQQMusic`，以及主进程对应的 IPC 处理（`netease_like_music`、`qq_music_like_music`）。
  - 先 grep 确认没有别的调用方。
- 修改：三种语言的文案文件，加入和手机端 Task 2 相同的 key，占位符写法相同。
- 测试：
  - 新建 `build-config/platform-liked-sync.test.js`；
  - `build-config/list-like-sync-concurrency.test.js` 测的是被删掉的渲染进程同步，删除这个文件，并在 `scripts/run-unit-tests.js` 或其列表里同步删掉它（如果它被列在那里）。

- [ ] **Step 1：写测试。**
  - 照搬手机端 Task 6 的调度器用例，包括串行、登录过期弹框和账号切换静默、`skipped` 不报，以及有 `done` 时调用 `onSynced`。
  - 照搬手机端 Task 2 的 `formatLikedReports` 和 `createLikedReporter` 用例，测 `src/renderer/utils/platformLikedReport.ts`。
  - 用 `load-ts-module` 加载 `ListEvent.ts` 并 mock dbService，验证：
    - `isRemote = true` 时不调用；
    - clear 和 overwrite 不调用；
    - `platformSync: false` 时不调用；
    - remove 时传给 `removed` 的是删除前取到的完整歌曲信息。
- [ ] **Step 2：** 运行 `node --test build-config/platform-liked-sync.test.js`，预期 FAIL。
- [ ] **Step 3：实现。**
- [ ] **Step 4：** 测试 PASS；`npm run typecheck`、`npm run test:unit` 不新增失败。
- [ ] **Step 5：提交** `feat(liked): sync Liked songs changes from the main process`。

---

### Task 10：桌面端侧栏的平台"我喜欢"复制列表

**Files：**
- 修改：`src/renderer/store/platformPlaylists/reconcile.ts`，复制列表时把 summary 的 `liked` 写进 `UserListProfile.liked`。
- 修改：`src/renderer/store/platformPlaylists/action.ts`
  - 监听 `platform_liked_changed`（provider），对这个 provider 当前账号 `profile.liked` 的复制列表调用 `syncPlatformPlaylistSongs([info])` 重新导入。
- 修改：`src/main/modules/platformLiked/index.ts`，新增 `removeFromPlatformLiked(p, songs)`。
  - 流程同手机端 Task 7：先平台；再对本地 LOVE 里 `sameLikedSong` 的条目调用 `list_music_remove(LOVE, ids, false, { platformSync: false })`；`failed` 发 `platform_liked_sync_failed`。
  - 平台有改动时发 `platform_liked_changed`。
- 修改：`src/main/modules/platformLiked/index.ts` 里创建调度器的地方，把 `onSynced` 接成发送 `platform_liked_changed`。
- 修改：`src/common/ipcNames.ts`，增加渲染进程到主进程的 `platform_liked_remove`，载荷 `{ provider, songs }`，返回 `LikedResult`。
- 修改：`src/renderer/views/List/MusicList/index.vue` 和 `useMenu.js`
  - `isReadOnlyList` 对 `profile.liked` 并且 `profile.accountKey` 等于当前登录账号的复制列表，开放"删除"（单首和多选），删除调用 `platform_liked_remove`。
  - 其他写操作仍然禁用。
  - 其他平台歌单的复制保持只读。
- 测试：`build-config/platform-liked-managed-copy.test.js`；按需更新 `build-config/platform-user-playlist-read-only.test.js`。

**Interfaces：**
- Consumes：Task 8 的 `likedService`，Task 9 的 IPC 名称和 `ListEvent.list_music_remove` 的 options 参数。

- [ ] **Step 1：写测试。**
  - reconcile 后，liked 那一份复制的 profile 里 `liked == true`。
  - 收到 `platform_liked_changed('netease')` 时只重新导入网易云当前账号的 liked 复制，其他复制不动。
  - `useMenu`：
    - liked 复制并且是当前账号时，"删除"可用，"移动""排序"等仍然被拦截；
    - 账号不同时，"删除"不可用；
    - 普通的平台复制，"删除"不可用。
  - `removeFromPlatformLiked`：平台只调用 1 次，本地 LOVE 删除带 `platformSync: false`，失败的歌发一次报错。
- [ ] **Step 2：** 运行 `node --test build-config/platform-liked-managed-copy.test.js`，预期 FAIL。
- [ ] **Step 3：实现。**
- [ ] **Step 4：** 测试 PASS；`npm run typecheck`、`npm run test:unit` 不新增失败。
- [ ] **Step 5：提交** `feat(liked): refresh and edit the managed platform liked copy`。

---

### Task 11：构建和验收（Claude 执行）

**Files：**
- 修改：spec 末尾追加验收记录。
- 证据放进 `android/app/build/outputs/delivery-20261210-liked/`。

- [ ] **Step 1：构建手机端。** 运行 `./gradlew assembleRelease -PreactNativeArchitectures=x86_64 :app:createBundleReleaseJsAndAssets --rerun`，然后在模拟器上 `adb install -r`。
  - 用之前确认模拟器没有被别的会话占用（检查 `ps -eo pid,args | grep "[q]emu-system"`，并询问用户）。
- [ ] **Step 2：手机端验收（spec §8.2）。** 只用原本不在"我喜欢"里的测试歌，网易云和 QQ 都验（酷狗只确认界面没变）：
  - 加入后平台出现；
  - 本地删除后平台消失；
  - 在首页 Liked songs 删除后两边都消失；
  - 在 Library 平台分页的"我喜欢"里删除后两边都消失；
  - 断网时加入会弹报错框；
  - 未登录时没有卡片。
- [ ] **Step 3：远程改动不调平台。** 按 memory 里的方法在本机启动同步服务器，连接两个客户端：桌面端加入一首歌，手机端收到后不调用平台。可以通过日志或者抓取平台列表确认没有重复。
- [ ] **Step 4：桌面端验收。** 加入、移除、报错三项；侧栏复制列表在同步后刷新；在复制列表里删除后两边都消失。
- [ ] **Step 5：收尾核对。** 每个平台"我喜欢"的总数和验收前一致。追加验收记录并提交：
```bash
git commit -m "docs: record platform liked sync acceptance"
```
