# 共享平台接口库 · 第四阶段 4b（网易云的接口函数和解析）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 共享库里有网易云全部接口的请求函数、响应解析函数和类型，两端在 4c、4d 接入时只需要保留自己的编排和账号处理。这一步不碰两端。

**Architecture:** `src/netease/endpoints.ts` 每个接口一个函数，只决定"发什么"，返回 4a 客户端的原始结果。解析是按领域分文件的纯函数，以手机端的实现为底；两端输出不同的地方由调用方传参。`src/netease/response.ts` 提供检查响应的函数，抛带种类的错误。

**Tech Stack:** TypeScript，无运行时依赖。测试用 `node:test`；固定数据是手写的最小响应，形状以 `live-structure.md` 记录的真实结构为准。

**Spec:** `docs/superpowers/specs/2026-12-12-shared-platform-api-stage4-netease-design.md`，重点是 §5（4b 的设计和分歧表）。上位设计 `docs/superpowers/specs/2026-12-11-shared-platform-api-design.md`。

**两份清单（每个任务都要读自己用到的章节）：** 在手机端仓库的 `.superpowers/sdd/stage4b-analysis/` 下（不入库）：
- `requests.md`：两端每一处网易云请求。§1 手机端，§2 桌面端，§3 逐项对比，§4 建议的函数表（**以本计划的函数表为准**），§9 两端的错误文字。
- `parsers.md`：两端每一个解析函数。§3 配对表，§4–§7 逐项对比，§8 常量，§9 手机端 `helpers.js` 逐函数归类，§10 类型，§11 建议的解析函数表（**以本计划为准**）。
- `live-variants.md`、`live-structure.md`：真实账号上的实测结论。

来源文件的简写同清单：`M-idx` = 手机端 `src/core/netease/index.ts`，`M-hlp` = 手机端 `src/core/netease/helpers.js`，`M-typ` = 手机端 `src/core/netease/types.d.ts`，`D-ne` = 桌面端 `src/main/modules/netease.ts`，`D-pl` = 桌面端 `src/main/modules/neteasePlaylist.ts`，`D-up` = 桌面端 `src/main/modules/netease/userPlaylists.ts`，`D-acc` = 桌面端 `src/main/modules/netease/account.ts`，`D-cat` = 桌面端 `src/common/utils/neteaseDailySongCategory.ts`，`pkg` = 桌面端 `node_modules/@neteasecloudmusicapienhanced/api`。

## Global Constraints

- `lx-platform-api/src/` 的规则不变：只用 ES2020（含 BigInt）、`fetch`、`URL`、`AbortController`、定时器；不能用 `Buffer`、`TextEncoder`/`TextDecoder`、`btoa`/`atob`、`crypto.`、`console.`、`process.`、`node:`；只有相对引用，类型引用写 `import type`；纯净检查必须通过。
- 不给 runtime 加方法。不新增任何 npm 依赖。不动两个应用仓库。
- 不改 `src/qq/`、`src/liked/`、`src/kugou/` 的行为；`src/crypto/`、`src/http.ts`、`src/cookie.ts`、`src/errors.ts`、`src/netease/{crypto,cookie,device,request}.ts` 这一步不改（发现它们有问题就停下来报告）。
- **解析以手机端为底。** 移植时逐个字段、逐个回退对照手机端的来源行；桌面端独有的规则只按本计划写明的开关加进来。计划和清单都没提到的两端差别，停下来报告，不要自己选一边。
- **解析函数不认识应用。** 不出现"手机端""桌面端"字样的参数名；开关按行为命名（见各任务的接口）。默认值都是手机端现在的行为。
- 解析函数是纯函数：不发请求、不读时间、不读设置。遇到缺字段按手机端现在的做法给空值，不抛错（写明 `strict` 的除外）。
- 文件大小、时长、播放次数的格式一律由调用方传入，解析函数里不写死。
- 错误一律是 `PlatformRequestError`；错误里不放响应正文、cookie、地址。
- 不打印 cookie、token、带凭据的 URL、账号 id。
- 不提交、不推送。

## 谁在哪干活

全部任务的工作目录：`/home/zh/projects/lx-platform-api`（`master`）。实现：Codex（`gpt-6.3-astra`，xhigh）。审阅：Opus 5.5（xhigh）。提交和验收：Claude。

## Review Focus

1. **搬的过程中悄悄改了输出。** 每个解析函数都要有一条"与手机端原函数逐字段相同"的固定数据用例；手机端原函数在 `helpers.js` 里的，期望值用它离线生成。
2. **默认值不是手机端的行为。** 每个开关的默认值都要有用例钉住。
3. **请求数据和手机端现在发的不一样。** 每个接口函数都要有用例断言模式、路径和完整的数据对象（包括键的顺序会影响 JSON 的地方）。
4. **真实响应的形状。** 固定数据要照 `live-structure.md` 写：PC 定制版块没有 `blockCode`、资源没有 `uiElement`；每日歌单的播放次数是小写的 `playcount`；新歌是旧的歌曲形状（`artists`、`duration`）。
5. **错误文字。** `assertNeteaseOk` 抛出的 `message` 必须和手机端 `assertOk` 现在抛的逐字相同（网易云的文字优先，其次是调用方给的那句）。

---

### Task 1: 类型、格式、响应检查、歌曲解析

**Files:**
- Create: `src/qq/types.ts`、`src/netease/types.ts`、`src/netease/format.ts`、`src/netease/response.ts`、`src/netease/song.ts`
- Modify: `src/types.ts`（QQ 的类型挪走后原样再导出；导出网易云歌曲的类型）、`README.md`（目录结构）
- Test: `test/netease/{format,response,song}.test.ts`

**读：** `parsers.md` §2（格式）、§4.1–§4.4、§7（#43）、§10（类型）。

**Interfaces:**

```ts
// src/types.ts —— 现有导出一个不少；QQ 开头的类型挪到 src/qq/types.ts，这里 `export * from './qq/types'`
export type MusicInfoWy = …            // 现有的 MusicInfoOnlineCommon 里 source 为 'wy' 的那一支，导出

// src/netease/types.ts —— 以 M-typ 第 3–135 行为底，去掉只属于应用的（NeteaseAccountData、ListeningTime*）
// 名字加 Netease 前缀：NeteaseProfile、NeteaseLoginQr、NeteasePlaylist、NeteaseDailySongTag、NeteaseDailySongCategory、
// NeteaseHomeChartSong、NeteaseHomeChart、NeteasePrivateFmModeId、NeteasePlaylistDetailInfo …（清单 §10 列出的两端相同的那些）
// 两端不同的字段（AccountStatus.unavailableReason、LoginQrCheck.cookie、HomeRecommendation.updatedAt）不进库，留在各端

// src/netease/format.ts
export interface NeteaseFormat { size: (bytes: number) => string, interval: (seconds: number) => string }
export const neteaseFormatSpaced: NeteaseFormat     // 就是 src/utils.ts 现有的 sizeFormate、formatPlayTime：'3.45 MB'、'--/--'
export const neteaseFormatCompact: NeteaseFormat    // 移植 M-hlp 第 599–612 行：'3.45MB'、'00:00'
export type NeteasePlayCountFormat = (count: unknown) => string

// src/netease/response.ts
export const getNeteaseResponseMessage: (body: unknown, fallback: string) => string
//   body.message ?? body.msg ?? body.data?.message ?? body.data?.msg ?? fallback（M-idx 第 102–104 行）
export const isNeteaseOk: (body: unknown) => boolean
//   M-idx 第 226–228 行的规则：code 缺失（null/undefined）或 Number(code) == 200 为真；正文不是对象也为真
export const assertNeteaseOk: (body: unknown, fallback: string, status?: number) => void
//   不通过时抛 PlatformRequestError('response', getNeteaseResponseMessage(body, fallback), { status, code: Number(body.code), platformMessage })
//   platformMessage 是正文里的那段文字（没有就是 undefined），不是 fallback

// src/netease/song.ts
export const createNeteaseQualityInfo: (song: any, privilege: any, format: NeteaseFormat) => { qualitys: MusicQualityType[], _qualitys: MusicQualityTypeMap }
export const normalizeNeteaseSong: (song: any, privilege: any, format: NeteaseFormat, extraMeta?: Record<string, unknown>) => MusicInfoWy
export const normalizeNeteaseSongs: (songs: unknown, privileges: unknown, format: NeteaseFormat, extraMeta?: (song: any, index: number) => Record<string, unknown> | undefined) => MusicInfoWy[]
//   按下标配对（M-idx 第 388–390 行）；songs、privileges 不是数组时当空数组
export const parseNeteaseSongDetail: (body: unknown) => { songs: any[], privileges: any[] }   // M-idx 第 999–1001 行
export const parseNeteaseNewSongs: (body: unknown, format: NeteaseFormat, limit?: number) => MusicInfoWy[]
//   M-idx 第 916–917 行；传了 limit 就只取前 limit 首（D-ne 第 1069 行）
```

- [ ] **Step 1: 固定数据。** 在 `/tmp` 下用 Node `require` 手机端的 `helpers.js`，对下面的输入算出 `normalizeNeteaseSong` 的期望值，写进 `test/netease/songFixtures.ts`（文件头注明生成办法）：新形状的歌曲（`ar`、`al`、`dt`、`hr`/`sq`/`h`/`l`）配 `maxbr` 999000、320000、192000、128000、其他值、没有权限信息；`maxBrLevel: 'hires'`；旧形状（`artists`、`album`、`duration`，没有 `dt`）；`dt` 为 0 和 999；缺 `name`、缺专辑。
- [ ] **Step 2: 写测试**（名字照用）
  - `format`：`紧凑格式与手机端原函数相同`（`3617000`、`500`、`1048576`、`0`；秒数 `0`、`0.999`、`245`、`-5`、`3600`，期望值用 `helpers.js` 的 `sizeFormate`、`formatPlayTime` 离线算）；`带空格的格式就是 utils 里的函数`。
  - `response`：`code 缺失或为 200 算成功，字符串的 '200' 也算`；`正文不是对象算成功`（与手机端相同）；`文字依次取 message、msg、data.message、data.msg、调用方给的`；`抛出的错误：种类 response，message 是网易云的文字，platformMessage 同它，code 是数字`；`正文没有文字时 message 是调用方给的，platformMessage 是 undefined`；`错误里没有正文的其他字段`。
  - `song`：`与手机端原函数逐字段相同（紧凑格式）`（Step 1 的每组）；`带空格的格式只改文件大小和 0 时长`；`额外的 meta 字段合并进去`；`按下标配对权限信息`；`不是数组时返回空数组`；`新歌：旧形状的歌曲也能解析，limit 生效`。
  - 类型：一个只做类型检查的文件，断言 `src/types.ts` 仍然导出原来的每个 QQ 类型名。
- [ ] **Step 3: 跑 `npm test`，确认新测试失败** → **Step 4: 实现** → **Step 5: 跑 `npm test`，全部通过**

---

### Task 2: 接口函数

**Files:**
- Create: `src/netease/endpoints.ts`
- Modify: `README.md`（加一张网易云接口表：函数、模式和路径、是否写入账号）
- Test: `test/netease/endpoints.test.ts`

**读：** `requests.md` §0、§1、§3、§5；`live-variants.md`。数据对象逐字对照手机端的来源行（下表"来源"一栏）；标了"桌面端"的对照桌面端和 `pkg` 的来源行。

**Interfaces:** 每个函数的形状是 `(client: NeteaseClient, …参数, cookie: string, options?: { timeoutMs?: number }) => Promise<NeteaseResponse>`；没有参数的就是 `(client, cookie, options?)`。除两个移除函数外，函数里不检查、不解析。

| 函数 | 模式和路径 | 数据 | 来源 |
|---|---|---|---|
| `getNeteaseLoginStatus` | weapi `/weapi/w/nuser/account/get` | `{}` | `M-idx` 249 |
| `logoutNetease` | weapi `/weapi/logout` | `{}` | `M-idx` 342 |
| `createNeteaseLoginQrKey` | eapi `/api/login/qrcode/unikey`，cookie 固定为空串（函数不收 cookie） | `{ type: 3 }` | `M-idx` 286–301，`M-hlp` 416–421 |
| `checkNeteaseLoginQr` | eapi `/api/login/qrcode/client/login`，cookie 固定为空串 | `key` → `{ key, type: 3 }` | `M-idx` 303–330，`M-hlp` 423–429 |
| `getNeteaseUserPlaylistPage` | weapi `/weapi/user/playlist` | `{ uid, limit, offset }` → `{ uid, limit, offset, includeVideo: true }` | `M-idx` 354 |
| `getNeteaseRecommendSongs` | weapi `/weapi/v3/discovery/recommend/songs` | `{ total: true }` | `M-idx` 524 |
| `getNeteasePersonalFm` | weapi `/weapi/v1/radio/get` | `{}` | `M-idx` 537 |
| `getNeteasePersonalFmByMode` | weapi `/weapi/v1/radio/get` | `{ mode, limit }` | `M-idx` 538 |
| `getNeteasePersonalFmBySubMode`（桌面端） | eapi `/api/v1/radio/get` | `{ mode, subMode, limit }`（值为 `undefined` 的键照 JSON 的规矩不出现） | `D-ne` 173–192，`pkg/module/personal_fm_mode.js` |
| `trashNeteasePersonalFmSong` | weapi，路径 `` `/weapi/radio/trash/add?alg=RT&songId=${songId}&time=${time}` `` | 请求体 `{}`；参数 `{ songId, time }` | `M-idx` 1116–1124 |
| `trashNeteasePersonalFmSongInBody`（桌面端） | weapi `/weapi/radio/trash/add` | `{ songId, time }` → `{ songId, alg: 'RT', time }` | `D-ne` 1335–1349，`pkg/module/fm_trash.js` |
| `likeNeteaseSong` | weapi `/weapi/radio/like` | `{ trackId, like }` → `{ alg: 'itembased', trackId, like, time: '3' }` | `M-idx` 1098–1104 |
| `removeNeteasePlaylistTracks` | weapi `/weapi/playlist/manipulate/tracks`；正文 `code` 为 512 时用重复两遍的 id 再发一次，返回第二次的结果 | `{ pid, ids }` → `{ op: 'del', pid, trackIds: JSON.stringify(ids), imme: 'true' }` | `M-idx` 1106–1114 |
| `removeNeteasePlaylistTracksEapi`（桌面端） | eapi `/api/playlist/manipulate/tracks`，同样的重试 | 同上 | `D-ne` 1315–1333，`pkg/module/playlist_tracks.js` |
| `getNeteasePlaylistDetailV3` | weapi `/weapi/v3/playlist/detail` | `{ id, n, s }` | `M-idx` 675、1008 |
| `getNeteasePlaylistDetailV6`（桌面端） | eapi `/api/v6/playlist/detail` | `id` → `{ id, n: 100000, s: 8 }` | `D-ne` 554–567，`pkg/module/playlist_detail.js` |
| `getNeteaseSongDetail` | weapi `/weapi/v3/song/detail` | `ids: string[]` → `{ c: '[{"id":1},{"id":2}]', ids: '[1,2]' }`；超过 `NETEASE_SONG_DETAIL_LIMIT`（1000）个时抛 `Error('Too many song ids')` | `M-idx` 990–999 |
| `getNeteaseDailySongCategoryConfig` | weapi `/weapi/homepage/daily/song/config/get` | `{ limit: 20 }` | `M-idx` 547 |
| `getNeteaseDailyRcmdBlock` | api `/api/pc/daily/rcmd/block` | `clientTime` → `{ clientTime }`；另导出 `formatNeteaseClientTime(date: Date): string`（`M-idx` 563–574） | `M-idx` 576–580 |
| `getNeteaseDailySongCategorySongs` | weapi `/weapi/homepage/category/daily/song/list` | `seed?: { categoryId, tagId, songId }` → 有种子时 `{ source: 'homepage', categoryId, tagId, songId }`，没有时 `{}` | `M-idx` 604–629 |
| `saveNeteaseDailySongCategoryTag` | weapi `/weapi/homepage/daily/song/tag/save` | `{ categoryId, tagId }` → `{ tags: JSON.stringify({ categoryId, tagIds: [tagId] }) }`，数值的处理同来源行 | `M-idx` 585–592 |
| `getNeteaseHomepageBlockPage` | weapi `/weapi/homepage/block/page` | `{ blockCodes?, refresh }` → `{ refresh, cursor, extInfo, newStyle: 'true' }`，`cursor` 和 `extInfo` 同来源行 | `M-idx` 443–451 |
| `getNeteaseBatch` | eapi `/api/batch` | `entries: Record<string, string>`，只发键以 `/api/` 开头的；另导出两个纯函数 `createNeteaseHomepageBlockPageBatchEntry(blockCodes, refresh)`、`createNeteasePcCustomizeBlockPageBatchEntry(refresh, showType?)` 和两个路径常量 | `M-idx` 432–498 |
| `getNeteaseRecommendResource` | weapi `/weapi/v1/discovery/recommend/resource` | `timestamp: number` → `{ timestamp }` | `M-idx` 897 |
| `getNeteasePersonalizedPlaylists` | weapi `/weapi/personalized/playlist` | `limit` → `{ limit, total: true }` | `M-idx` 891 |
| `getNeteasePersonalizedNewSongs` | weapi `/weapi/personalized/newsong` | `limit` → `{ limit, areaId: 0, total: true }` | `M-idx` 914 |
| `getNeteaseToplistDetail` | weapi `/weapi/toplist/detail` | `{}` | `M-idx` 922 |
| `getNeteaseSongSaleBoard`（桌面端） | weapi `/weapi/feealbum/songsaleboard/daily/type` | `albumType` → `{ albumType }` | `D-ne` 1157–1180，`pkg/module/album_songsaleboard.js` |

不做：歌曲播放地址（两端都没有调用方）；桌面端 weapi 的二维码请求（留到 4d）。

- [ ] **Step 1: 写测试。** 用一个记录调用的假 `NeteaseClient`（`weapi`、`eapi`、`api` 各记下路径、数据、cookie、options）。表里每个函数一条用例，断言模式、路径、**完整的数据对象**、cookie、`options` 原样传给客户端。另加（名字照用）：`移除：第一次 512 时用重复两遍的 id 再发一次，返回第二次的结果`（两个移除函数各一条）；`移除：不是 512 时只发一次`；`二维码的两个请求不带 cookie`；`批量接口只发 /api/ 开头的键`；`歌曲详情超过 1000 个 id 时报错，不发请求`；`每日分类歌曲：没有种子时数据是空对象`；`clientTime 是本地时间的 YYYY-MM-DD HH:mm:ss`（两个时区各一条，照 `test/probe-netease.test.ts` 里现有的办法）；`保存标签：数值的处理与手机端相同`（`M-idx` 585–592 的每个分支）。
- [ ] **Step 2: 跑 `npm test`，确认失败** → **Step 3: 实现** → **Step 4: 跑 `npm test`，全部通过**

---

### Task 3: 歌单的解析

**Files:**
- Create: `src/netease/playlist.ts`、`src/netease/playlistDetail.ts`、`src/netease/userPlaylists.ts`
- Test: `test/netease/{playlist,playlistDetail,userPlaylists}.test.ts`

**读：** `parsers.md` §4.5–§4.7、§4.10、§5.8、§7（#44）、§8；`live-structure.md` 第 4–6 条。

**Interfaces:**

```ts
// src/netease/playlist.ts
export const NETEASE_PRIVATE_RADAR_PLAYLIST_ID = '3136952023'
export const NETEASE_FALLBACK_RADAR_PLAYLIST_IDS: readonly string[]      // M-idx 第 54 行的 5 个
export const normalizeNeteasePlaylist: (resource: any, formatPlayCount: NeteasePlayCountFormat) => NeteasePlaylist | null
//   移植 M-hlp 第 489–529 行（getHomepagePlaylistImage、normalizeHomepagePlaylistResource）；formatPlayCount 必传
export const normalizeNeteasePlaylists: (list: unknown, formatPlayCount: NeteasePlayCountFormat) => NeteasePlaylist[]
//   M-idx 第 396–400 行：逐个解析、去掉 null、按 id 去重（先出现的留下）
export const mergeNeteasePlaylists: (...lists: NeteasePlaylist[][]) => NeteasePlaylist[]          // M-hlp 第 531–540 行
export const applyNeteasePlaylistSummary: (playlist: NeteasePlaylist, summary: NeteasePlaylist | null) => NeteasePlaylist   // M-hlp 第 542–553 行
export const parseNeteasePersonalizedPlaylists: (body: unknown, formatPlayCount) => NeteasePlaylist[]   // body.result ?? body.playlists
export const parseNeteaseRecommendResource: (body: unknown, formatPlayCount) => NeteasePlaylist[]       // body.recommend
export const parseNeteasePlaylistSummary: (body: unknown, formatPlayCount) => NeteasePlaylist | null    // body.playlist，M-idx 第 680–681 行
export const excludeNeteasePrivateRadar: (playlists: NeteasePlaylist[]) => NeteasePlaylist[]            // M-idx 第 56、866–868 行
export const isNeteaseDuplicateTrackError: (body: unknown) => boolean                                   // 正文 code 为 512

// src/netease/playlistDetail.ts
export const parseNeteasePlaylistTrackIds: (body: unknown, options?: { strict?: boolean }) => string[]
//   默认（宽松）：M-idx 第 1014–1017 行，缺 playlist 或 trackIds 时返回空数组
//   strict：没有 playlist 抛 PlatformRequestError('response', 'Playlist not found')，trackIds 不是数组抛 …('response', 'Invalid playlist track ids')（D-ne 第 634–638 行）
//   两种都只留纯数字的 id
export const assembleNeteasePlaylistTracks: (input: {
  trackIds: readonly string[], tracks: unknown, privileges: unknown, detailSongs?: unknown, detailPrivileges?: unknown,
}, format: NeteaseFormat) => MusicInfoWy[]
//   桌面端的拼装（D-ne 第 221–258 行）：按 trackIds 的顺序，权限信息按 id 配对，没有详情的歌丢掉；trackIds 为空时按 tracks 的顺序
export const getNeteaseMissingTrackIds: (trackIds: readonly string[], tracks: unknown) => string[]
//   桌面端决定"哪些歌还要再取详情"的那一步（D-ne 第 221–258 行里的对应部分）

// src/netease/userPlaylists.ts
export const normalizeNeteaseUserPlaylist: (row: any, accountUid: string) => PlatformPlaylistSummary | null
//   以 M-idx 第 356–371 行为底：自己建的是 created，其余 collected；specialType == 5 且是自己的才是 liked；
//   加上桌面端认的别名（D-up 第 11–24 行：playlistId、user.userId、picUrl、coverUrl）；没有 id 时返回 null
```

翻页（每页多少、什么时候停、重复的 id 怎么办、出错说什么）留在两端，这里不做。歌单详情页的 `info` 怎么拼也留在两端。

- [ ] **Step 1: 固定数据。** `normalizeNeteasePlaylist`、`mergeNeteasePlaylists`、`applyNeteasePlaylistSummary` 的期望值用手机端 `helpers.js` 的原函数离线生成（传同一个 `formatPlayCount`）。输入照 `live-structure.md`：首页版块资源（有 `uiElement`、`resourceId`、`resourceExtInfo.playCount`、`resourceExtInfo.users`）；PC 定制资源（没有 `uiElement`）；`personalized` 的一行（`playCount`、`picUrl`、`copywriter`、`trackCount`）；`recommend/resource` 的一行（小写的 `playcount`、`picUrl`、`creator`）；歌单详情的 `playlist`；`id` 为负数；没有 `id`。
- [ ] **Step 2: 写测试**（名字照用）
  - `playlist`：`与手机端原函数逐字段相同`（Step 1 的每组）；手机端 `helpers.test.cjs` 的两条搬过来，期望不变：`homepage playlist resources use desktop block image and creator fields`、`playlist merge and summary hydration keep desktop order and fill missing covers`；`每日歌单那一行的小写 playcount 不被读取`（期望值就是 `formatPlayCount(undefined)` 的结果，钉住现状）；`去重留下先出现的`；`私人雷达从公开推荐里去掉`；`512 的判断`。
  - `playlistDetail`：`宽松：缺 playlist 或 trackIds 时是空数组`；`严格：两种报错的文字`；`只留纯数字的 id`；`拼装：按 trackIds 的顺序`；`拼装：权限信息按 id 配对，顺序打乱也对得上`；`拼装：没有详情的歌被丢掉`；`拼装：trackIds 为空时按 tracks 的顺序`；`还缺详情的 id`。桌面端 `platform-liked-services.test.js` 第 145–172、201–233 行里属于解析的断言搬过来。
  - `userPlaylists`：`自己建的和收藏的`；`只有自己的 specialType 5 是 liked`（手机端 `likedNetease.test.cjs` 同名用例的解析部分）；`别名字段`；`没有 id 时返回 null`。
- [ ] **Step 3: 跑 `npm test`，确认失败** → **Step 4: 实现** → **Step 5: 跑 `npm test`，全部通过**

---

### Task 4: 首页版块、每日推荐、私人 FM、每日分类

**Files:**
- Create: `src/netease/homeBlocks.ts`、`src/netease/dailyRecommend.ts`、`src/netease/privateFm.ts`、`src/netease/dailyCategory.ts`
- Test: `test/netease/{homeBlocks,dailyRecommend,privateFm,dailyCategory}.test.ts`

**读：** `parsers.md` §4.2、§4.3、§4.8、§4.9、§5（逐行）、§8；`live-structure.md` 第 1–3、8 条。

**Interfaces:**

```ts
// src/netease/homeBlocks.ts
export const NETEASE_HOME_BLOCK_CODES: { radarPlaylists, styleSongs, similarSongs, legacyRadarPlaylists, legacyRecommendPlaylists }   // M-idx 第 47–53 行
export const parseNeteaseHomeBlocks: (body: unknown) => any[]                         // body.data?.blocks，M-idx 第 453–454 行
export const parseNeteaseBatchBlocks: (body: unknown, apiPath: string, fallback: string) => any[]
//   M-idx 第 426–430 行：取 body[apiPath]，用 assertNeteaseOk(子响应, fallback) 检查，返回 data.blocks；子响应没有 code 算成功
export const findNeteaseHomeBlock: (blocks: readonly any[], code: string, options?: { matchShowType?: boolean }) => any | undefined
//   默认只比 blockCode（M-idx 第 402–404 行）；matchShowType 时 blockCode 或 showType 相等都算（D-ne 第 691–693 行）
export const getNeteaseHomeBlockTitle: (block: any, options?: { fallbacks?: 'subTitle' | 'all' }) => string
//   默认 'subTitle'（M-idx 第 406–408 行）；'all' 是桌面端的四层回退（D-ne 第 695–702 行）；都没有时返回空串，库里不放默认文字
export const getNeteaseHomeBlockResources: (block: any, options?: { inheritCreative?: boolean }) => any[]
//   默认 M-idx 第 410–416 行；inheritCreative 时照 D-ne 第 704–721 行：把创意的 creativeId、uiElement 带进每个资源，resources 为空数组的创意忽略
export const parseNeteaseHomePlaylistBlock: (block: any, formatPlayCount, options: { requireImage: boolean, inheritCreative?: boolean }) => NeteasePlaylist[]
//   M-idx 第 418–424、698–702 行；requireImage 必填：两端在普通首页版块都要求有封面，在 PC 定制版块都不要求
export const collectNeteaseHomeSongs: (block: any, format: NeteaseFormat) => MusicInfoWy[]   // M-idx 第 730–812 行里纯解析的部分（含 songRcmdTag → recommendTag）

// src/netease/dailyRecommend.ts
export const parseNeteaseDailySongs: (body: unknown, format: NeteaseFormat, options?: { withRecommendTag?: boolean }) => MusicInfoWy[]
//   M-idx 第 525–530 行；withRecommendTag 默认 true：recommendTag 是 song.reason ?? song.recommendReason ?? null；为 false 时 meta 里没有这个键

// src/netease/privateFm.ts
export const parseNeteasePrivateFm: (body: unknown, format: NeteaseFormat) => MusicInfoWy[]      // M-idx 第 539–540 行
export const NETEASE_PRIVATE_FM_SCENE_MODES: readonly string[]                                   // D-ne 第 173–177 行
export const toNeteasePrivateFmSubModeRequest: (mode: string) => { mode: string, subMode?: string }   // 场景模式 → { mode: 'SCENE_RCMD', subMode: mode }，其余原样

// src/netease/dailyCategory.ts
export const DAILY_SONG_CATEGORY_TAG_KEY_SEPARATOR = ':'
export const DAILY_SONG_CATEGORY_PLAYLIST_ID_PREFIX = 'daily_song_category'
export const getDailySongCategoryTagKey, parseDailySongCategoryTagKey, getDailySongCategoryPlaylistId, parseDailySongCategoryPlaylistId   // M-hlp 第 83–101 行，名字不变
export const parseNeteaseDailySongCategories: (body: unknown) => NeteaseDailySongCategory[]     // M-idx 第 548–560 行
export const collectNeteaseDailySongSeeds: (data: unknown, seeds?: Map<string, string>) => Map<string, string>   // M-hlp 第 143–207 行
export const isNeteaseDailyCategoryDemoted: (body: unknown) => boolean                           // body.data?.demote
export const parseNeteaseDailyCategorySongs: (body: unknown, format: NeteaseFormat, options?: { withRecommendTag?: boolean }) => MusicInfoWy[]
//   M-idx 第 594–602 行；withRecommendTag 默认 true：每首歌的 recommendTag 是 body.data?.title ?? null；为 false 时没有这个键
export const createNeteaseDailyCategoryPlaylist: (category: { categoryId: string, categoryName: string }, tag: { tagId: string, tagName: string }, songs: readonly MusicInfoWy[]) => NeteasePlaylist | null
//   M-idx 第 659–668 行；没有歌时返回 null
```

选中哪些标签（`M-hlp` 第 103–141 行）留在两端。首页推荐的整条编排（先取哪个版块、失败退到哪个）留在两端。

- [ ] **Step 1: 固定数据。** 照 `live-structure.md` 手写最小的版块响应：一个首页歌单版块（创意有 `creativeId`、`uiElement`，资源有自己的 `uiElement`、`resourceId`）；一个 PC 定制版块（**没有 `blockCode`**，`showType` 是 `PC_CUSTOMIZE_PLAYLIST_SLIDE_PAPE`，资源没有 `uiElement`）；一个歌曲版块（`HOMEPAGE_BLOCK_STYLE_RCMD`，主副标题都有，资源里带歌曲和 `songRcmdTag`）；批量接口的响应（两个子响应都有 `code`）。`collectNeteaseDailySongSeeds`、四个编码函数的期望值用 `helpers.js` 原函数离线生成。
- [ ] **Step 2: 写测试**（名字照用）
  - `homeBlocks`：`默认只按 blockCode 找：PC 定制版块找不到`；`matchShowType 时能找到 PC 定制版块`；`标题默认只取副标题`；`标题四层回退的顺序`（每一层各一条）；`都没有时标题是空串`；`资源默认不继承创意`；`inheritCreative：PC 定制的资源得到创意的 uiElement 和 creativeId`；`inheritCreative：resources 为空数组的创意被忽略`；`歌单版块解析出的歌单与 normalizeNeteasePlaylist 一致`；`requireImage 为 true 时去掉没有封面的`；`requireImage 为 false 时保留没有封面的`；`歌曲版块：歌曲和推荐标签`；`批量：子响应的 code 不是 200 时抛错，文字是网易云的或调用方给的`；`批量：子响应没有 code 算成功`；`批量：没有这个子响应时的行为与手机端相同`（读 `M-idx` 第 426–430 行确定并钉住）。
  - `dailyRecommend`：`data.dailySongs 优先，其次 recommend`；`默认带推荐理由：reason 优先，其次 recommendReason，都没有是 null`；`withRecommendTag 为 false 时没有 recommendTag 这个键`。
  - `privateFm`：`data 优先，其次 songs`；`场景模式映射成 SCENE_RCMD 加 subMode，其余模式原样`。
  - `dailyCategory`：手机端 `helpers.test.cjs` 的两条搬过来，期望不变：`daily song category tag and playlist IDs round trip`、`daily song seed cards are collected from desktop homepage blocks`；`分类：真实形状（data.categorys[].tagVOList[]）`；`分类：别名字段`；`分类：没有 id 的标签和没有标签的分类被去掉`；`分类歌曲：默认带，取 data.title；为 false 时没有这个键`；`demote 的判断`；`分类歌单卡片的每个字段`；`没有歌时卡片是 null`。
- [ ] **Step 3: 跑 `npm test`，确认失败** → **Step 4: 实现** → **Step 5: 跑 `npm test`，全部通过**

---

### Task 5: 排行榜、账号和二维码的解析，README 的宿主适配表

**Files:**
- Create: `src/netease/charts.ts`、`src/netease/account.ts`
- Modify: `README.md`
- Test: `test/netease/{charts,account}.test.ts`

**读：** `parsers.md` §4.11、§6、§8；`requests.md` §5。

**Interfaces:**

```ts
// src/netease/charts.ts
export const parseNeteaseToplist: (body: unknown, formatPlayCount: NeteasePlayCountFormat, limit: number) => NeteaseHomeChart[]
//   手机端的做法：榜单总表的前 limit 个（M-idx 第 924–936 行）
export const NETEASE_HOME_CHART_CONFIGS: ReadonlyArray<{ id: string, name: string }>   // 桌面端的 4 个固定榜单（D-ne 第 1113–1118 行附近，逐字）
export const buildNeteasePlaylistChart: (input: { config: { id: string, name: string }, toplistRow?: any, playlist?: NeteasePlaylist | null, playlistUpdateFrequency?: unknown, songs?: readonly MusicInfoWy[] }, formatPlayCount: NeteasePlayCountFormat) => NeteaseHomeChart | null
//   桌面端从歌单详情拼一个榜单（D-ne 第 1120–1155 行里纯拼装的部分；取详情的请求留在桌面端）；歌单和总表的那一行都没有时返回 null；只取前 3 首
export const parseNeteaseSalesChart: (body: unknown) => NeteaseHomeChart | null         // D-ne 第 1157–1180 行，固定的 id 和文字逐字照抄

// src/netease/account.ts
export const normalizeNeteaseProfile: (profile: any) => NeteaseProfile | null           // M-idx 第 106–115 行
export type NeteaseLoginStatus =
  | { kind: 'loggedIn', profile: NeteaseProfile }
  | { kind: 'noProfile' }            // 请求成功，但没有资料
  | { kind: 'invalidProfile' }       // 有资料对象，但没有 userId
  | { kind: 'unknown', status: number, code?: number }   // 正文不是对象、HTTP 不是 2xx、或 code 存在且不是 200
export const parseNeteaseLoginStatus: (response: { status: number, body: unknown }) => NeteaseLoginStatus
//   判断的顺序和条件照 M-idx 第 250–259 行；资料取 body.profile ?? body.data?.profile
export const NETEASE_QR_CODES: { expired: 800, waiting: 801, scanned: 802, authorized: 803 }
export const shouldContinueNeteaseQrPolling: (code: unknown) => boolean                 // M-hlp 第 81 行
export const parseNeteaseQrKey: (body: unknown) => string                               // body.data?.unikey ?? body.unikey ?? ''
export const createNeteaseLoginQrUrl: (key: string, chainId?: string) => string         // M-hlp 第 431–433 行；有 chainId 时追加 &chainId=…
export const createNeteaseQrChainId: (sDeviceId: string, now: number) => string         // `v1_${sDeviceId}_web_login_${now}`（pkg/util/index.js 第 163–173 行）
```

README：
- 网易云一节补上：解析函数的约定（纯函数、格式由调用方传、默认值是哪种行为）；
- "宿主适配"一节加一张表，列出两端各自保留的做法和对应的库函数或开关：登录状态的四种结果各端怎么处理；文件大小和时长的格式；播放次数；推荐理由；找版块和继承创意；版块标题；取歌曲 id 的严格程度；歌单详情用哪个版本；私人 FM 的模式、FM 不感兴趣、从歌单移除各用哪个函数；用户歌单每页多少；二维码登录。只写这一步已经存在的东西。

- [ ] **Step 1: 写测试**（名字照用）
  - `charts`：`榜单总表取前 limit 个，字段逐个断言`（含 `playCount` 缺失时传给 `formatPlayCount` 的值，照来源行）；`四个固定榜单的 id 和名字`；`从歌单详情拼榜单`；`销量榜的固定 id 和文字`；`销量榜没有数据时是 null`。
  - `account`：`资料的每个字段`；`没有 userId 的资料是 null`；`登录状态：四种结果各一条，外加 code 是字符串 '200'、HTTP 500、正文是字符串`；手机端 `loginStatus.test.cjs` 第 27–64 行里属于解析的断言搬过来；`二维码：只有 801 和 802 继续轮询`（手机端同名用例）；`key 的两个位置`；`地址：不带和带 chainId`；`chainId 的格式`。
- [ ] **Step 2: 跑 `npm test`，确认失败** → **Step 3: 实现** → **Step 4: 跑 `npm test`，全部通过**

---

### Task 6: 实测脚本改用接口函数，并检查解析结果

**Files:** Modify `probe/netease.ts`、`probe/README.md`、`test/probe-netease.test.ts`

现有的 12 项改成调用 Task 2 的接口函数（请求不变）。每一项在原有检查之后再用对应的解析函数解析一遍，并把结果的条数写进说明；解析结果不合预期记为失败：

| 项 | 解析 | 预期 |
|---|---|---|
| 账号 | `parseNeteaseLoginStatus` | `loggedIn` |
| 用户歌单 | `normalizeNeteaseUserPlaylist` 逐行 | 每行都不是 null；恰好一个 `liked` |
| 每日推荐 | `parseNeteaseDailySongs` | 条数等于响应里的歌曲数；每首的 `id` 以 `wy_` 开头，`name` 非空 |
| 推荐歌单 | `parseNeteasePersonalizedPlaylists` | 条数等于 `result` 的长度；每个有 `id`、`name`、`img` |
| 排行榜 | `parseNeteaseToplist`（limit 8） | 8 个 |
| 歌单详情 v3 | `parseNeteasePlaylistTrackIds`（严格） | 条数等于 `trackIds` 的长度 |
| 歌曲详情 | `parseNeteaseSongDetail` + `normalizeNeteaseSongs` | 条数等于请求的个数 |
| 每日分类 | `parseNeteaseDailySongCategories` | 至少一个分类，每个分类至少一个标签 |
| 每日推荐版块 | `collectNeteaseDailySongSeeds` | 不抛错（种子可以是 0 个，条数写进说明） |
| 首页版块 | `parseNeteaseHomeBlocks` | 条数等于 `data.blocks` 的长度 |
| 批量接口 | `parseNeteaseBatchBlocks` | 不抛错 |
| 歌单详情 v6 | `parseNeteasePlaylistTrackIds`（严格） | 条数等于 `trackIds` 的长度 |

另加三项只读检查：`每日歌单`（`getNeteaseRecommendResource` + `parseNeteaseRecommendResource`）、`新歌`（`getNeteasePersonalizedNewSongs` + `parseNeteaseNewSongs`）、`PC 定制版块`（`getNeteaseBatch` + `createNeteasePcCustomizeBlockPageBatchEntry(false, NETEASE_HOME_BLOCK_CODES.radarPlaylists)` + `findNeteaseHomeBlock(…, { matchShowType: true })` + `parseNeteaseHomePlaylistBlock(…, { inheritCreative: true, requireImage: false })`，预期能找到版块且解析出至少一个歌单）。格式用 `neteaseFormatCompact`，播放次数用 `String`。

说明里只写条数和固定的文字，不写歌名、歌单名、id。跳过的项不变。

- [ ] **Step 1: 改测试**：现有用例跟着改；新增 `解析结果不合预期时这一项失败，说明里没有响应内容`、`三项新检查的请求数据`。
- [ ] **Step 2: 实现** → **Step 3: 跑 `npm test`，全部通过**

---

### Task 7: 验收（Claude）

- [ ] `npm test`。
- [ ] 真实账号（只读）在系统 Node 和 Electron 的 Node 下各跑一遍 `probe:netease`，15 项全部通过。
- [ ] **对照原函数。** 用抓下来的真实响应（放在仓库之外），把手机端 `helpers.js` 里的原函数和共享库的对应函数各跑一遍，逐项比较输出：歌曲、歌单（首页资源、`personalized`、`recommend/resource`、歌单详情）、种子卡片、合并和补封面。必须完全相同。`index.ts` 和桌面端 `netease.ts` 里内联的解析，留到 4c、4d 用同一批响应对整个功能函数做前后对比。

---

## 执行记录（2026-12-12）

共享库 `bd1d226..1e0c687`，12 个提交。实现：Codex（`gpt-6.3-astra`，xhigh）；审阅：Opus 5.5（xhigh）；提交和验收：Claude。

**结果**
- `npm test`：713 项全部通过。
- 网易云实测脚本（真实账号，只读）：21 项检查在系统 Node 26 和 Electron 的 Node 22 下全部通过；会改动账号、推进私人 FM、涉及登录会话的接口都不调用。
- 对照原函数（抓下来的真实响应，放在仓库之外）：2248 首歌、236 个歌单条目，以及首页版块、种子卡片、每日分类、分类歌曲、每日推荐、排行榜的解析，和手机端原函数的输出没有差别。
- 审阅：六个任务各审一次（任务 5、6 各有一轮修复和复审），整体审阅一次（无严重问题，3 处要紧的），一轮修复，复审通过。审阅者另外把每个接口函数和来源行逐个对过，并对每个解析函数用几万组随机输入和两端原代码的逐行转写对比，默认值和每个开关下都没有差别。

**和计划不同的地方（我定的，按时间顺序）**
1. 参数用错（比如一次传超过 1000 个歌曲 id）抛普通错误，请求或响应出问题才抛带种类的错误。
2. 实测证明两端参数不同但结果相同的 9 处请求，以及真实响应里碰不到的几条回退规则，库里只留一份（手机端的），不为桌面端另留。依据是你要"两端共用一套"、不拉平的是"功能"。定错的代价：把另一种写法作为单独的函数或开关加回来。**这一条请你过目设计 §5.4。**
3. 任务 1 多搬了两个应用层的参数类型和本地、WebDAV 歌曲的类型，已删掉。
4. "带不带推荐理由"的默认值改成带。我在计划里写成了默认不带，和"默认值等于手机端现在的行为"这条总原则矛盾。
5. "歌单没有封面要不要去掉"改成必填。两端在普通首页版块都去掉、在 PC 定制版块都不去掉，没有哪个值算默认。
6. "从歌单详情拼榜单"的函数签名按桌面端的代码重定（计划里那个装不下"更新频率从原始歌单取"）。
7. 实测脚本的 v6 歌单详情原样调用接口函数（请求完整歌单，单独给 60 秒）。我在派工单里写的"请求数据不能变"曾让它绕开接口函数。
8. 实测脚本里歌曲 id 的检查从"以 `wy_` 开头"收紧成"`wy_` 加纯数字"，并给几项原来没有预期的检查补了预期。原来的写法在字段改名时照样通过。
9. 桌面端多出来的两个"特殊歌单"id 留在桌面端，库里只放手机端用的那组。
10. 库函数和桌面端现有函数重名（`likeNeteaseSong`、`removeNeteasePlaylistTracks`）不改名，桌面端接入时给引用起别名。
11. "拼装用的歌曲 id 列表"照桌面端源码过滤空字符串（我在修复清单里写成了不过滤）。

**整体审阅后补的**：严格的成功判断（`code` 必须是 200）；歌单详情、用户歌单的一页、二维码轮询、种子版块的解析函数；v3 歌单详情三种用法各一个函数；特殊歌单的集合和覆盖规则；实测脚本从 15 项扩到 21 项。设计的分歧表补到 30 行。

**留着没处理的小问题**
- 实测脚本有两项在正常响应下也可能误报：`歌曲详情` 要求歌手非空（歌单前三首里有云盘上传的歌时可能为空）；`首页歌曲版块` 要求相似歌曲版块有标题（两端都不用这个标题）。遇到误报时照 `probe/README.md` 里的办法判断；下次动共享库时改掉。
- README 里歌单详情那一行没写明播放次数来自 `parseNeteasePlaylistSummary`。
- `parseNeteaseQrKey` 的返回类型写的是字符串，实际原样返回。

**留给后面的**
- 4c（手机端接入）：见 `2026-12-12-shared-platform-api-stage4c-netease-mobile.md`。
- 4d（桌面端接入）需要你先定的事：二维码登录的发法和设备标识从哪来；那两个特殊歌单 id；成功判断、HTTP 状态、正文不是 JSON 时怎么处理；登录状态"无法判断"时怎么办（设计 §5.4 第 21 行）；播放次数两个取整函数各用在哪；摘要、补封面、排行榜是否继续用 v6。
