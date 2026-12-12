# 共享平台接口库 · 第一阶段（QQ）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把两端各有一份的 QQ 音乐接口代码收拢到独立仓库 `lx-platform-api`，两端改用脚本同步进来的副本，并加上防手改的校验和真实账号的实测脚本。

**Architecture:** `~/projects/lx-platform-api` 是原件，只放纯接口代码（签名、请求、解析），加密和随机数由两端注入。`scripts/sync.mjs` 把 `src/` 复制进两端的副本目录并写 `manifest.json`；两端各有一个测试核对副本和 manifest。请求头的统一（会改变桌面端发出的请求）放在最后单独做。

**Tech Stack:** TypeScript（严格模式，`tsc` 编译成 CommonJS 后用 `node --test` 跑）、Node 26、无运行时依赖。

**Spec:** `docs/superpowers/specs/2026-12-11-shared-platform-api-design.md`（下文的"分歧表第 N 条"指它的 §7.1）。执行者两份都要读。

## Global Constraints

- `lx-platform-api/src/` 里只能用 ES2020 语法、`fetch`、`URL`、`AbortController`、`setTimeout`/`clearTimeout`。不能出现 `node:`、`require(`、`Buffer`、`process.`、全局的 `crypto.`、`LX.`、`react-native`、`electron`。
- `src/` 里的相对引用不带扩展名；只当类型用的引用写 `import type`。
- 不给任何仓库新增运行时 npm 依赖。共享仓库的开发依赖只有 `typescript`、`@types/node`。
- 行为变化只能是分歧表里列出的那些。发现表里没有的两端差异，停下来写进报告，不要自己选一边。
- 代码、日志、测试输出、实测脚本都不能打印 cookie、token、带凭据的 URL。
- 不推送。改动留在工作区不提交，由 Claude 审阅后提交。
- 不碰桌面端的 `src/renderer/components/layout/PlayBar/ModernBar.vue`。
- 副本目录：手机端 `src/shared/platform-api/`，桌面端 `src/common/platform-api/`。副本里的文件只能由同步脚本写。
- 同步脚本加在每个副本文件开头的那一行，逐字为：`// 由 lx-platform-api 同步生成，请勿手改。到 lx-platform-api 仓库修改后运行 npm run sync。`

## 谁在哪干活

| 任务 | 工作目录（Codex 只能写这里） | 分支 |
|---|---|---|
| 0 | Claude 自己做 | — |
| 1、2、3、6、7 的共享库部分 | `/home/zh/projects/lx-platform-api` | `master` |
| 4、7 的手机端部分 | `/home/zh/projects/lx-music-mobile-codex` | `feat/shared-platform-api-qq` |
| 5、7 的桌面端部分 | `/home/zh/projects/lx-music-desktop-codex` | `feat/shared-platform-api-qq` |
| 8 | Claude 自己做 | — |

实现：Codex（`gpt-6.3-astra`，xhigh）。审阅：Opus 5.5（xhigh），每个任务审一次改动。提交和验收：Claude。

## 与设计的出入

- 设计 §6.6 写的是用 `tsx` 加载 TS 跑测试。这里改成 `tsc` 编译到 `.build/` 再用 `node --test` 跑，少一个依赖，也不依赖 Node 26 上的加载钩子。

## Review Focus

1. **没注入 runtime 就发起签名请求**：应当抛出一条说明原因的错误，而不是 `undefined is not a function`。任务 1 的 `runtime.test.ts`；任务 4、5 各有一条测试确认两端的入口模块先注入。
2. **同步脚本的目标目录给错**（比如指到 `src/`，或一个有别的文件的目录）：应当拒绝执行，一个文件都不删。任务 3。
3. **副本被手改、多了文件、少了文件**：两端的校验测试应当失败，并说明去哪改、怎么同步。任务 4、5。
4. **平台返回的不是 JSON（风控页、网关错误）或 HTTP 5xx**：每个服务应当抛出自己固定的错误信息，不带上游原文，定时器被清掉。空 cookie 应当抛 `QQMusicAuthError` 且不发请求。任务 1 的表驱动测试。
5. **实测脚本里某个接口失败**：输出里不能出现 cookie 或 URL，其余接口照常跑完，退出码非零。任务 6。

---

### Task 0: 准备工作区（Claude）

- [ ] 建 `/home/zh/projects/lx-platform-api`，`git init -b master`。
- [ ] 写 `package.json`、`tsconfig.json`、`.gitignore`，运行 `npm install`（Codex 的沙箱没有网络）。

`package.json`：`"private": true`，`devDependencies` 为 `typescript`、`@types/node`，scripts：

```json
{
  "build": "tsc",
  "test": "tsc && node --test \".build/test/**/*.test.js\" \"test/**/*.test.mjs\"",
  "sync:mobile": "node scripts/sync.mjs ../lx-music-mobile/src/shared/platform-api",
  "sync:desktop": "node scripts/sync.mjs ../lx-music-desktop/src/common/platform-api",
  "sync": "npm run sync:mobile && npm run sync:desktop",
  "status": "node scripts/sync.mjs --status ../lx-music-mobile/src/shared/platform-api ../lx-music-desktop/src/common/platform-api",
  "probe:qq": "tsc && node .build/probe/qq.js"
}
```

`tsconfig.json`：`strict`、`target` 和 `lib` 为 `ES2020`、`module: CommonJS`、`moduleResolution: node`、`types: ["node"]`、`outDir: .build`、`rootDir: .`、`skipLibCheck`、`include: ["src", "test", "probe"]`。`.gitignore`：`node_modules`、`.build`。

- [ ] 两个 Codex worktree 切到各自 `master` 的最新提交，建分支 `feat/shared-platform-api-qq`，确认 `node_modules` 可用。

---

### Task 1: 共享库的 QQ 接口代码

**Files（都在 `lx-platform-api` 下）:**
- Create: `src/runtime.ts`、`src/utils.ts`、`src/types.ts`
- Create: `src/qq/{request,auth,credential,song,dailyRecommend,homeRecommend,playlistDetail,userPlaylists,feedback,likedSongs}.ts`
- Test: `test/helpers/runtime.ts`、`test/runtime.test.ts`、`test/purity.test.ts`、`test/qq/*.test.ts`

**来源：** 以桌面端 `/home/zh/projects/lx-music-desktop/src/main/modules/qqMusic/` 下的同名文件为底，再做下面列的改动。手机端的对应文件在 `/home/zh/projects/lx-music-mobile/src/core/platform/qq/`。两端的类型声明在 `src/types/qq_music.d.ts`、`src/types/platform.d.ts`、`src/types/music.d.ts`（手机端）。

**Interfaces（后面的任务依赖这些名字）:**

```ts
// src/runtime.ts
export interface PlatformRuntime {
  md5: (text: string) => string        // UTF-8 文本的小写十六进制 md5
  sha256Hex: (text: string) => string
  randomInt: (max: number) => number   // [0, max) 的整数
}
export const configurePlatformRuntime: (runtime: PlatformRuntime) => void
export const getPlatformRuntime: () => PlatformRuntime
// 没注入时 getPlatformRuntime 抛 Error('lx-platform-api: 运行环境未注入，请先调用 configurePlatformRuntime()')

// src/utils.ts —— 与两端 common.ts 里的实现逐字相同
export const formatPlayTime: (time: number) => string
export const sizeFormate: (size: number) => string

// src/types.ts —— 形状与两端现有声明相同，只是改成可导出的平铺名字
export type Quality
export type MusicQualityType          // 对应 LX.Music.MusicQualityType
export type MusicQualityTypeMap       // 对应 LX.Music._MusicQualityType
export interface MusicInfoTx          // 对应 LX.Music.MusicInfo_tx
export type PlatformPlaylistProvider  // 'netease' | 'qq_music' | 'kugou'
export type PlatformPlaylistKind      // 'created' | 'collected'
export interface PlatformPlaylistSummary
export interface QQProfile            // 对应 LX.QQMusic.Profile，下同
export type QQRadioMode
export interface QQGuessLikeRequest
export interface QQBrushMode
export interface QQRecommendPlaylist
export interface QQHomeRecommendation
export interface QQPlaylistDetailInfo
```

`src/qq/*` 的导出名与桌面端现有文件相同，除了下面"改动"里删掉的。

**改动（对照分歧表）:**
- 第 1 条：`request.ts` 去掉 `node:crypto`，改用 `getPlatformRuntime()`。随机长度写 `randomInt(7) + 10`（即 10 到 16），取字符写 `SIGN_CHARS[randomInt(SIGN_CHARS.length)]`。
- 第 2 条：`song.ts` 里文件大小和时长按手机端写法包 `Number()`；`formatPlayTime`、`sizeFormate` 从 `../utils` 引。
- 第 3 条：`song.ts`、`homeRecommend.ts` 保持桌面端写法（`await response.json()` 在 try 里）。
- 第 4 条：`likedSongs.ts` 保持桌面端的 `setTimeoutImpl`、`clearTimeoutImpl` 可选参数。
- 第 5 条：这个任务先原样保留桌面端的空页判断，任务 2 再改。
- 第 6 条：`createQQMusicPlaylistDetailService` 加可选参数 `pageSize?: number`。
  - 传了：请求参数加 `song_begin: (Math.max(1, page) - 1) * pageSize` 和 `song_num: pageSize`；返回的 `total` 为 `Number(info.songnum ?? data.total_song_num ?? data.songnum) || list.length`。
  - 没传：请求里没有这两个参数；`total` 为 `list.length`。
- 第 8 条：`auth.ts` 不要 `getGuid`、`createQrSessionStore`、`QQQrSession`、`QQQrSessionStore`。其余原样。
- 第 9 条（执行中补入）：`userPlaylists.ts` 用手机端的 `getCover`，只保留 `http://`、`https://` 开头的封面，其余为空字符串。手机端 `phase2.test.cjs` 里 `QQ liked playlist cover "?n=1" is dropped, real covers are kept` 这条用例搬进共享库。
- 所有 `LX.*` 改成 `import type { … } from '../types'`。
- 第 7 条（请求头）这个任务不做，每个请求的 headers 保持桌面端现状。

- [ ] **Step 1: 写 `test/helpers/runtime.ts` 和 `test/runtime.test.ts`**

`test/helpers/runtime.ts` 导出 `nodeRuntime: PlatformRuntime`（用 `node:crypto` 实现）并在加载时调用 `configurePlatformRuntime(nodeRuntime)`。

`test/runtime.test.ts` 的用例：
- `没注入时 getPlatformRuntime 抛出说明原因的错误`：用全新加载的模块（清掉 `require.cache` 里的 `runtime`），断言 `throws` 且信息为上面那句。
- `注入后返回同一组函数`。

- [ ] **Step 2: 写 `test/purity.test.ts`**

递归读 `src/` 下所有 `.ts`（路径从编译后的 `.build/test/` 回到仓库根的 `src/`），每个文件断言不匹配：`/\bnode:/`、`/\brequire\(/`、`/\bBuffer\b/`、`/\bprocess\./`、`/(?<![.\w])crypto\./`、`/\bLX\./`、`/react-native/`、`/\belectron\b/`。失败信息带文件名和命中的那一行。

- [ ] **Step 3: 跑 `npm test`，确认因为 `src/` 还不存在而失败**

- [ ] **Step 4: 搬入并改好 `src/` 下的全部文件**

- [ ] **Step 5: 搬测试**

每个文件一个 `test/qq/<name>.test.ts`，用 `node:test` 和 `node:assert/strict`，直接 import 真实模块（不做模块替换），第一行 `import '../helpers/runtime'`，网络用传入的假 `fetchImpl`。

用例取两端的并集，来源：
- 桌面端：`scripts/test-qq-music-{auth,credential,daily-30,feedback,home-recommend,playlist-detail,song}.js`、`build-config/qq-user-playlists.test.js`、`build-config/qq-music-request-timeout.test.js`，以及 `build-config/platform-liked-services.test.js` 里只测 `likedSongs.ts` 的用例。
- 手机端：`test/core/platform/phase2.test.cjs`、`test/core/platform/likedQQ.test.cjs` 里只测这 10 个文件的用例。

只搬"测这 10 个文件本身"的用例。读源码文本、测 IPC、测界面、测登录、测 `platformLiked` 的不搬。`createQrSessionStore` 的用例不搬。

- [ ] **Step 6: 补这几组新用例**

`test/qq/playlistDetail.test.ts`：
- `不传 pageSize 时请求里没有 song_begin 和 song_num，total 等于返回条数`
- `pageSize 为 200、page 为 3 时 song_begin 是 400、song_num 是 200，total 取 dirinfo.songnum`
- `pageSize 为 200 但接口没给歌曲数时 total 等于返回条数`

`test/qq/failures.test.ts`（表驱动，覆盖 `song`、`dailyRecommend`、`homeRecommend`、`playlistDetail`、`userPlaylists`、`feedback`、`likedSongs` 每个服务的每个发请求的方法）：
- `空 cookie 抛 QQMusicAuthError 且不调用 fetchImpl`
- `HTTP 500 抛该服务的固定错误信息`
- `response.json() 抛错时抛该服务的固定错误信息，且错误信息里不含上游原文`
- `以上两种情况结束后定时器已清掉`（传入的 `clearTimeoutImpl` 被调用；没有这个参数的服务跳过这一条）

如果某个服务现有行为与这四条不符，不要改行为，把它写进报告。

- [ ] **Step 7: 跑 `npm test`，全部通过**

Expected：`tsc` 无错误；`node --test` 报告 0 失败。

---

### Task 2: "我喜欢"的空页规则（分歧表第 5 条）

**Files:**
- Modify: `lx-platform-api/src/qq/likedSongs.ts`（`getLikedSongs`）
- Test: `lx-platform-api/test/qq/likedSongs.test.ts`

**Interfaces:**
- Consumes: 任务 1 的 `createQQMusicLikedSongService`，`getLikedPage(page)` 返回 `{ songlist: unknown[], hasmore: boolean, total: number }`（桌面端现有形状，`total` 可能是 `NaN`）。
- Produces: `getLikedSongs()` 签名不变。

- [ ] **Step 1: 写失败的测试**（`PAGE` 指模块里的每页条数，`INCOMPLETE` 指模块里"列表不完整"的错误信息）

| 用例名 | 各次请求的返回 | 期望 |
|---|---|---|
| `第一页为空且没有更多：返回空列表` | 空，hasmore 0，total 0 | 返回 `[]`，共 1 次请求 |
| `第一页为空但报了总数：重试后仍空则报错` | 空，total 50；空，total 0 | 抛 INCOMPLETE，共 2 次请求 |
| `第一页为空但 hasmore 为 1：重试后仍空则报错` | 空，hasmore 1，total 0；同 | 抛 INCOMPLETE，共 2 次请求 |
| `后续空页且已取够总数：正常结束` | PAGE 首，hasmore 1，total PAGE；空，hasmore 0 | 返回 PAGE 首，共 2 次请求 |
| `后续空页但从没报过总数：重试后报错` | PAGE 首，hasmore 1，无 total；空；空 | 抛 INCOMPLETE，共 3 次请求 |
| `后续空页重试拿到歌：继续并返回全部` | PAGE 首，hasmore 1，total 2×PAGE；空；PAGE 首，hasmore 0 | 返回 2×PAGE 首，共 3 次请求 |
| `后续空页已取够总数但本页 hasmore 为 1：重试后报错` | PAGE 首，hasmore 1，total PAGE；空，hasmore 1；同 | 抛 INCOMPLETE，共 3 次请求 |
| `total_song_num 是字符串时照常识别` | PAGE 首，hasmore 1，total `'PAGE'`（字符串）；空，hasmore 0 | 返回 PAGE 首 |

任务 1 从两端搬来的空页用例里，与这张表矛盾的改成这张表的期望，其余保留。

- [ ] **Step 2: 跑 `npm test`，确认新用例失败**

- [ ] **Step 3: 实现**

```ts
const rows: unknown[] = []
let knownTotal = 0
for (let page = 0; ; page++) {
  if (page >= MAX_PAGES) throw new Error(LIKED_SONGS_ERROR)
  let result = await getLikedPage(page)
  if (result.total > 0) knownTotal = result.total
  if (!result.songlist.length) {
    const emptyList = page == 0 && !result.hasmore && knownTotal == 0
    const complete = knownTotal > 0 && rows.length >= knownTotal && !result.hasmore
    if (emptyList || complete) break
    result = await getLikedPage(page)
    if (result.total > 0) knownTotal = result.total
    if (!result.songlist.length) throw new Error(LIKED_INCOMPLETE_ERROR)
  }
  rows.push(...result.songlist)
  if (!result.hasmore) break
}
return normalizeQQMusicTracks(rows)
```

函数上方的注释改成说明这条规则和原因（残缺列表会让同步把平台上还在的歌当成没了）。

- [ ] **Step 4: 跑 `npm test`，全部通过**

---

### Task 3: 同步脚本

**Files:**
- Create: `lx-platform-api/scripts/sync-lib.mjs`、`lx-platform-api/scripts/sync.mjs`
- Test: `lx-platform-api/test/sync.test.mjs`

**Interfaces:**

```js
// scripts/sync-lib.mjs
export const HEADER  // Global Constraints 里那一行 + '\n'
export const collectFiles = (srcDir) => [{ path, content }]
//   递归收集 srcDir 下的 .ts 文件；path 是相对 srcDir 的正斜杠路径；content 是 HEADER + 原文；按 path 排序
export const buildManifest = (files, { commit, dirty }) =>
//   { source: 'lx-platform-api', commit, dirty, files: { [path]: sha256(content 的 UTF-8 字节) 的十六进制 } }
export const compareTarget = (targetDir, files) => { missing: string[], extra: string[], changed: string[] }
//   拿 targetDir 下除 manifest.json 以外的所有文件和 files 比
export const writeTarget = (targetDir, files, manifest) => void
//   安全条件不满足时抛错且不改动任何东西；满足时清空 targetDir，写入 files 和 manifest.json（两格缩进，末尾换行）
```

`writeTarget` 的安全条件：`targetDir` 不存在，或是空目录，或里面有 `manifest.json` 且其 `source` 为 `'lx-platform-api'`。

命令行：
- `node scripts/sync.mjs [--allow-dirty] <目标目录>`：共享仓库有未提交改动且没加 `--allow-dirty` 就以非零状态退出并说明原因；否则同步，manifest 的 `commit` 为 `git rev-parse HEAD`，`dirty` 为是否带着未提交改动同步。
- `node scripts/sync.mjs --check <目标目录>`：只比较，列出 `missing`/`extra`/`changed`，有差异以非零状态退出。
- `node scripts/sync.mjs --status <目标目录>…`：每个目录一行，显示它 manifest 里的 commit（前 8 位）、是否 dirty、与当前 `src/` 是否一致、manifest 的 commit 是否等于当前 HEAD。目录不存在显示"未同步"。总是以 0 退出。

读 git 状态用 `git --no-optional-locks`（沙箱里可能没有共享仓库的写权限）。`src/` 和仓库根目录按脚本自身的位置算，不按当前目录。

- [ ] **Step 1: 写 `test/sync.test.mjs`**（都用 `fs.mkdtempSync` 建的临时目录当源和目标）

- `collectFiles 给每个文件加上头注释并按路径排序`
- `buildManifest 记录写入后内容的 sha256`：断言某个文件的值等于 `sha256(HEADER + 原文)`
- `writeTarget 写入空目录后 compareTarget 没有差异`
- `writeTarget 会清掉上一次同步留下的多余文件`
- `writeTarget 拒绝写入有别的文件的目录，且不删任何东西`：目标里放一个 `keep.txt`，断言抛错、`keep.txt` 还在、没有新文件
- `writeTarget 拒绝写入 manifest 的 source 不是 lx-platform-api 的目录`
- `compareTarget 分别报出改过的、多出的、缺少的文件`
- `行尾被改成 CRLF 算作改过`

- [ ] **Step 2: 跑 `npm test`，确认失败**
- [ ] **Step 3: 实现 `sync-lib.mjs` 和 `sync.mjs`**
- [ ] **Step 4: 跑 `npm test`，全部通过**
- [ ] **Step 5: 手动验证命令行**

Run：`node scripts/sync.mjs "$(mktemp -d)"`（工作区有未提交改动时）
Expected：非零退出，提示先提交或加 `--allow-dirty`。

Run：`T=$(mktemp -d); node scripts/sync.mjs --allow-dirty "$T" && node scripts/sync.mjs --check "$T" && node scripts/sync.mjs --status "$T"`
Expected：三条都以 0 退出；`manifest.json` 里 `dirty` 为 `true`；status 那行显示一致。

---

### Task 4: 手机端改用副本

**工作目录：** `/home/zh/projects/lx-music-mobile-codex`

**Files:**
- Create（由同步脚本写）: `src/shared/platform-api/**`
- Create: `src/core/platform/runtime.ts`、`test/helpers/platformApiCopy.cjs`、`test/shared/platformApiCopy.test.cjs`、`test/core/platform/runtime.test.cjs`
- Delete: `src/core/platform/qq/` 下 10 个文件
- Modify: `src/core/platform/index.ts`（第 5–13 行的引用，第 148 行附近的用法）、`src/types/qq_music.d.ts`、`src/types/platform.d.ts`、`.eslintrc.cjs`、`test/core/platform/phase2.test.cjs`、`test/core/platform/likedQQ.test.cjs`

**Interfaces:**
- Consumes: 任务 1 的导出；任务 3 的 `manifest.json` 格式和头注释。
- Produces: `test/helpers/platformApiCopy.cjs` 导出 `verifyPlatformApiCopy(dir: string): string[]`，返回问题列表（空数组表示没问题）。任务 5 在桌面端照这个写一份。

- [ ] **Step 1: 跑基线**

Run：`npm run test:logic`、`npx tsc --noEmit`、`npm run lint`，记下结果。之后每一步的"通过"都指不比基线差。

- [ ] **Step 2: 同步**

Run：`node /home/zh/projects/lx-platform-api/scripts/sync.mjs "$PWD/src/shared/platform-api"`
Expected：生成 `manifest.json`，`dirty` 为 `false`。

- [ ] **Step 3: 写校验**

`verifyPlatformApiCopy(dir)` 读 `dir/manifest.json`，递归列出 `dir` 下除 `manifest.json` 外的文件，按内容的 sha256 逐个比。问题的文字：`多出文件：<path>`、`缺少文件：<path>`、`内容被改：<path>`、`副本是带着未提交改动同步的（dirty）`、`找不到 manifest.json`。

`test/shared/platformApiCopy.test.cjs`：
- `副本与 manifest 一致`：`verifyPlatformApiCopy('src/shared/platform-api')` 为空数组。失败信息固定为：`src/shared/platform-api 由 lx-platform-api 同步生成，不能手改。到 ~/projects/lx-platform-api 修改并提交，再运行 npm run sync:mobile。问题：` 加问题列表。
- `能发现改过、多出、缺少的文件和 dirty`：把副本目录复制到临时目录，分别改一个文件、加一个文件、删一个文件、把 manifest 的 `dirty` 改成 `true`，断言各自报出对应的问题。

- [ ] **Step 4: 注入 runtime**

`src/core/platform/runtime.ts`：从 `./crypto` 取 `md5`、`sha256Hex`、`randomInt`，调用 `configurePlatformRuntime`。`src/core/platform/index.ts` 的第一条 import 改为 `import './runtime'`。

`test/core/platform/runtime.test.cjs`：
- `加载 runtime.ts 时注入了 md5、sha256Hex、randomInt`：用 `test/helpers/load-ts-module.cjs` 加载，把 `@/shared/platform-api/runtime` 和 `./crypto` 换成假的，断言 `configurePlatformRuntime` 被调用一次且拿到这三个函数。
- `index.ts 的第一条 import 是 ./runtime`：读源码断言。

- [ ] **Step 5: 换引用、删旧文件**

`src/core/platform/index.ts` 的 QQ 引用改到 `@/shared/platform-api/qq/…`。创建歌单详情服务时传 `pageSize: 200`（保持手机端现有的分页行为）。删掉 `src/core/platform/qq/` 下 10 个文件。`src/core/platform/crypto.ts` 不动。

- [ ] **Step 6: 类型**

`src/types/qq_music.d.ts` 里 `Profile`、`RadioMode`、`GuessLikeRequest`、`BrushMode`、`RecommendPlaylist`、`HomeRecommendation`、`PlaylistDetailInfo` 改成指向副本的类型，写法：`type Profile = import('../shared/platform-api/types').QQProfile`。`src/types/platform.d.ts` 的三个类型同样处理。`LX.Music.*` 不动。

某个类型这样改之后，要改声明文件以外的业务代码才能通过 `tsc`：那个类型保持原声明不动，写进报告。

- [ ] **Step 7: 测试**

`phase2.test.cjs`、`likedQQ.test.cjs` 里只测这 10 个文件的用例已经在任务 1 搬走，这里删掉。留下的用例把加载路径改到 `src/shared/platform-api/qq/…`，原来替换 `'../crypto'` 的地方改成替换 `'../runtime'`（给一个返回同样三个函数的 `getPlatformRuntime`），`'@/utils'` 改成 `'../utils'`。任务 2 改了空页规则，留下的用例里期望与新规则矛盾的，按新规则改。

- [ ] **Step 8: ESLint 忽略副本**

`.eslintrc.cjs` 的 `ignorePatterns` 加 `'src/shared/platform-api'`。

- [ ] **Step 9: 验证**

Run：`npm run test:logic`，Expected：0 失败。
Run：`npx tsc --noEmit`，Expected：退出码 0。
Run：`npm run lint`，Expected：不比基线多出问题。
Run：`grep -rn "core/platform/qq/" src test`，Expected：没有输出。

---

### Task 5: 桌面端改用副本

**工作目录：** `/home/zh/projects/lx-music-desktop-codex`

**Files:**
- Create（由同步脚本写）: `src/common/platform-api/**`
- Create: `src/main/modules/platformRuntime.ts`、`scripts/test-utils/platform-api-copy.js`、`build-config/platform-api-copy.test.js`
- Delete: `src/main/modules/qqMusic/` 下 10 个文件
- Modify: `src/main/modules/qqMusic/index.ts`（第 9–26 行的引用）、`src/main/modules/qqMusic/browserAuth.ts:7`、`src/main/services/musicUrlAuthorization.ts:2`、`src/common/types/qq_music.d.ts`、`src/common/types/list.d.ts`、`.eslintrc.cjs`、`package.json`（加一条 `test:platform-api` 脚本）、加载这 10 个文件的测试

**Interfaces:**
- Consumes: 任务 1 的导出；任务 4 的 `verifyPlatformApiCopy` 的行为（这里照着写一份 CommonJS 的）。

- [ ] **Step 1: 跑基线**

Run：`for f in scripts/test-qq-music-*.js; do node "$f" >/dev/null 2>&1 && echo "PASS $f" || echo "FAIL $f"; done`
Run：`node --test build-config/qq-*.test.js build-config/platform-liked-services.test.js build-config/storage/music-url-authorization.test.js`
Run：`npm run build:main`
记下结果。之后的"通过"都指不比基线差。

- [ ] **Step 2: 同步**

Run：`node /home/zh/projects/lx-platform-api/scripts/sync.mjs "$PWD/src/common/platform-api"`

- [ ] **Step 3: 写校验**

`scripts/test-utils/platform-api-copy.js` 导出 `verifyPlatformApiCopy(dir)`，行为和问题文字与任务 4 相同。`build-config/platform-api-copy.test.js` 的两条用例与任务 4 相同，失败信息里的命令是 `npm run sync:desktop`、目录是 `src/common/platform-api`。`package.json` 加 `"test:platform-api": "node --test build-config/platform-api-copy.test.js"`。

- [ ] **Step 4: 注入 runtime**

`src/main/modules/platformRuntime.ts`：用 `node:crypto` 实现三个函数（`randomInt: max => crypto.randomInt(max)`），调用 `configurePlatformRuntime`。`src/main/modules/qqMusic/index.ts` 的第一条 import 改为 `import '../platformRuntime'`。

在 `build-config/platform-api-copy.test.js` 里再加两条：
- `platformRuntime.ts 注入了 md5、sha256Hex、randomInt`：用 `scripts/test-utils/load-ts-module.js` 加载，把 `@common/platform-api/runtime` 换成假的，断言被调用一次；并断言 `md5('abc')` 为 `900150983cd24fb0d6963f7d28e17f72`。
- `qqMusic/index.ts 的第一条 import 是 ../platformRuntime`：读源码断言。

- [ ] **Step 5: 换引用、删旧文件**

三个文件的引用改到 `@common/platform-api/qq/…`。创建歌单详情服务时不传 `pageSize`（保持桌面端现有的不分页行为）。删掉 `src/main/modules/qqMusic/` 下 10 个文件。

- [ ] **Step 6: 类型**

与任务 4 的 Step 6 相同，文件是 `src/common/types/qq_music.d.ts` 和 `src/common/types/list.d.ts`，相对路径是 `'../platform-api/types'`。同样的退路：要动业务代码才能过类型检查的，保持原声明，写进报告。

- [ ] **Step 7: 测试**

- 任务 1 已搬走的用例从这些文件里删掉：`scripts/test-qq-music-{auth,credential,daily-30,feedback,home-recommend,playlist-detail,song}.js`、`build-config/qq-user-playlists.test.js`、`build-config/qq-music-request-timeout.test.js`。一个文件删完没有用例了就删掉文件。`createQrSessionStore` 的用例删掉。
- 其余加载这 10 个文件的地方改路径到 `src/common/platform-api/qq/…`：上面这些文件里留下的用例，加上 `scripts/test-qq-music-{browser-auth,browser-login,account,ipc}.js`、`build-config/platform-liked-services.test.js`、`build-config/storage/music-url-authorization.test.js`。加载器需要替换模块的地方，`'../runtime'` 给一个返回 `node:crypto` 实现的 `getPlatformRuntime`。
- 留下的用例里期望与任务 2 的空页规则矛盾的，按新规则改。

- [ ] **Step 8: ESLint 忽略副本**

`.eslintrc.cjs` 的 `ignorePatterns` 加 `'src/common/platform-api'`。

- [ ] **Step 9: 验证**

Run：Step 1 的三组命令，加 `npm run test:platform-api`。
Expected：基线里通过的仍然通过（删掉的文件除外）；`build:main` 成功。
Run：`grep -rn "modules/qqMusic/\(request\|auth\|credential\|song\|dailyRecommend\|homeRecommend\|playlistDetail\|userPlaylists\|feedback\|likedSongs\)" src scripts build-config`，Expected：没有输出。
Run：`git status --short src/renderer/components/layout/PlayBar/ModernBar.vue`，Expected：没有输出。

---

### Task 6: QQ 实测脚本

**Files:**
- Create: `lx-platform-api/probe/qq.ts`、`lx-platform-api/probe/README.md`
- Test: `lx-platform-api/test/probe-qq.test.ts`

**Interfaces:**

```ts
// probe/qq.ts
export interface ProbeLine { status: '通过' | '失败' | '跳过', name: string, detail: string }
export const maskId: (id: string) => string   // '123456789' → '****6789'；不足 4 位全部打星
export const runQQProbe: (options: {
  cookie: string
  fetchImpl?: typeof fetch
  log?: (line: string) => void
}) => Promise<ProbeLine[]>
```

直接运行时（`require.main === module`）：从环境变量 `LX_PROBE_QQ_COOKIE_FILE` 指的文件读 cookie（去掉首尾空白），没设或文件不存在就报错退出；注入 `node:crypto` 的 runtime；调用 `runQQProbe`，每条结果打一行 `状态  接口名  说明`，有 `失败` 就以 1 退出。

`runQQProbe` 依次做（每一项独立 try，失败不影响后面的）：
1. 账号：`getQQMusicAccountUin(cookie)`，说明写 `maskId` 后的结果。
2. `getUserPlaylists(['created', 'collected'])`：断言是数组，每项有非空的 `id` 和 `name`。说明写条数。
3. `getPlaylistDetail`（`pageSize: 200`）取前 3 个歌单的第 1 页：断言 `list` 每首有非空的 `id`、`name`。说明写 `返回 X / 共 total`。
4. 同样 3 个歌单用不传 `pageSize` 的服务再取一次。说明写 `不分页返回 X / 共 total`（`total` 用上一步的）；`X < total` 时在说明末尾加 `（截断）`。这一项只报告，不算失败。
5. `getDailyRecommendSongs()`：非空数组，每首有 `id`、`name`。
6. 首页推荐（`createQQMusicHomeRecommendService` 的只读方法）：返回结构里的列表是数组。
7. `getLikedSongs()`：数组。说明写条数。
8. `resolveSongIds([第 7 步第一首的 mid])`：返回的 Map 里有这个 mid（第 7 步为空就跳过）。
9. `createQQMusicSongService` 里其余只读的方法，各调一次并检查返回的是数组或对象。

不调用：`feedback` 的 `likeMusic`、`dislikeMusic`、`addLiked`、`removeLiked`，`credential` 的 `refresh`。各输出一行 `跳过`，说明写 `写入账号` 或 `会刷新凭据`。`song` 服务里如果有方法会向平台上报播放或反馈，同样跳过并说明。

失败项的说明只写 `error.message`。

`probe/README.md`：怎么运行；cookie 文件必须放在仓库之外、权限 600、用完删除；从桌面端凭据库取 cookie 是这台机器特有的步骤，由 Claude 按自己的备忘操作，这里不写具体命令。

- [ ] **Step 1: 写 `test/probe-qq.test.ts`**

- `maskId 只留后 4 位`：`maskId('123456789') === '****6789'`，`maskId('12') === '**'`。
- `输出里不出现 cookie`：cookie 为 `'uin=o123456789; qqmusic_key=SECRET_KEY_VALUE'`，`fetchImpl` 一律返回 HTTP 500；收集 `log` 的全部输出和返回的 `ProbeLine`，断言都不含 `SECRET_KEY_VALUE`、不含 `123456789`、不含 `http`。
- `一个接口失败不影响其余接口`：同上，断言返回里第 2 到第 7 项都有且状态为 `失败`，写入类的四项和 `refresh` 为 `跳过`。
- `全部成功时没有失败项`：`fetchImpl` 按请求返回最小的合法响应。

- [ ] **Step 2: 跑 `npm test`，确认失败**
- [ ] **Step 3: 实现**
- [ ] **Step 4: 跑 `npm test`，全部通过**

（用真实账号运行由 Claude 在任务 8 做。）

---

### Task 7: 请求头进共享库（分歧表第 7 条）

三个仓库各自单独一个提交。

**Files:**
- Create: `lx-platform-api/src/qq/headers.ts`、`lx-platform-api/test/qq/headers.test.ts`
- Modify: `lx-platform-api/src/qq/` 下每个发请求的文件
- Modify（手机端 worktree）: `src/core/platform/http.ts`、`test/core/platform/phase2.test.cjs`，重新同步 `src/shared/platform-api/`
- Modify（桌面端 worktree）: 重新同步 `src/common/platform-api/`，以及断言了请求头的测试

**Interfaces:**

```ts
// src/qq/headers.ts
export const QQ_RPC_USER_AGENT: string
//   逐字取自手机端 src/core/platform/http.ts 第 2 行现在的值
export const withQQHeaders: (url: string | URL, headers?: Record<string, string>) => Record<string, string>
```

`withQQHeaders` 的规则：`String(url)` 匹配 `/^https:\/\/(?:[a-z0-9-]+\.)*y\.qq\.com\//i` 时，对 `User-Agent`（值为 `QQ_RPC_USER_AGENT`）、`Referer`（`https://y.qq.com/`）、`Origin`（`https://y.qq.com`）三个头，传入的 headers 里没有（头名不分大小写）就补上，有就保留原值；不匹配时原样返回。返回新对象，不改传入的对象。

- [ ] **Step 1: 写 `test/qq/headers.test.ts`**

- `y.qq.com 和它的子域名补上三个头`：`https://u.y.qq.com/cgi-bin/musicu.fcg`、`https://y.qq.com/x`
- `已有的头不覆盖，头名不分大小写`：传 `{ referer: 'https://y.qq.com/n/ryqq/' }`，结果里没有第二个 Referer，原值保留
- `其他域名原样返回`：`https://ssl.ptlogin2.qq.com/x`、`https://y.qq.com.evil.example/x`、`http://y.qq.com/x`
- `不改传入的对象`
- `每个服务发往 y.qq.com 的请求都带这三个头`：表驱动，覆盖 `test/qq/failures.test.ts` 里那同一批方法，从假 `fetchImpl` 收到的参数里断言

- [ ] **Step 2: 跑 `npm test`，确认失败**
- [ ] **Step 3: 实现 `headers.ts`，把每个服务的 `fetchImpl(url, { headers: {…} })` 改成 `headers: withQQHeaders(url, {…})`**
- [ ] **Step 4: 跑 `npm test`，全部通过**

（Claude 审阅并提交共享仓库后，再做下面两步。）

- [ ] **Step 5: 手机端**

重新同步。`src/core/platform/http.ts` 删掉 `QQ_RPC_USER_AGENT`、它上面那行注释、以及 `y.qq.com` 的那个 if 块，其余不动。`test/core/platform/phase2.test.cjs` 里断言 `platformFetch` 给 QQ 请求补头的用例删掉（已由共享库的测试覆盖），`platformFetch` 的超时和取消用例保留。

Run：`npm run test:logic`、`npx tsc --noEmit`，Expected：通过。
Run：`grep -rn "QQ_RPC_USER_AGENT" src test | grep -v "src/shared/platform-api"`，Expected：没有输出。

- [ ] **Step 6: 桌面端**

重新同步。任务 5 Step 1 的三组命令加 `npm run test:platform-api` 再跑一遍；断言了精确请求头而失败的用例，按新的请求头改期望。

---

### Task 8: 验收（Claude）

按设计 §9。任务 6 之后做一遍，任务 7 之后再做一遍。

- [ ] 共享仓库 `npm test` 全过；`npm run status` 的两行都显示一致且 commit 等于当前 HEAD（指向两个 worktree 的副本目录）。
- [ ] 手机端 worktree：`npm run test:logic`、`npx tsc --noEmit`、`npm run lint`。
- [ ] 桌面端 worktree：任务 5 Step 1 的三组命令、`npm run test:platform-api`。
- [ ] 从桌面端凭据库取出 QQ cookie 写到仓库外的临时文件（600），跑 `npm run probe:qq`，用完删除文件。记录每一项的结果，特别是第 4 项有没有"截断"。
- [ ] 手机端模拟器：QQ 登录状态保持；首页推荐、每日推荐、歌单详情翻页、"我喜欢"页面正常。
- [ ] 桌面端运行起来做同样的检查。
- [ ] 加减"我喜欢"会写入用户账号，做之前先问用户。

---

## 执行记录（2026-12-12）

实现：Codex（gpt-6.3-astra，xhigh）。审阅：Opus 5.5（xhigh），每个任务一次，加一次整体审阅和一次修复复审。提交和验收：Claude。

**最终位置**
- `lx-platform-api`：`master` @ `ff9618e`，只在本地。
- 手机端：分支 `feat/shared-platform-api-qq` @ `cb9b928`（在 worktree `lx-music-mobile-codex`），基于 `master` 的 `fafb338`，未合并。
- 桌面端：分支 `feat/shared-platform-api-qq` @ `24882da5`（在 worktree `lx-music-desktop-codex`），基于 `master` 的 `8621ac0c`，未合并。
- `npm run status`（指向两个 worktree）：两端副本 `commit=ff9618e2 dirty=false src/=一致 HEAD=相同 应用仓库=已提交`。

**自动检查（最终提交上）**
- 共享库 `npm test`：229 通过。
- 手机端：`npm run test:logic` 618 通过，`npm run typecheck` 通过。
- 桌面端：`npm run typecheck` 通过，14 个 `scripts/test-qq-music-*.js` 全过，`node --test`（QQ、"我喜欢"、凭据、副本校验）129 通过，`npm run build:main` 成功。

**实测（真实 QQ 账号，只读）**
- 请求头统一之前、之后、以及最终版本各跑一遍，系统 Node 26 和 Electron 自带的 Node 22 下都全部通过：歌单列表 18 个，歌单详情分页和不分页，每日推荐 30 首，首页推荐，"我喜欢"1045 首，歌曲 id 解析，猜你喜欢。写入类接口和刷新凭据始终跳过。
- 分页：1053 首的歌单第 1、2 页各 200 首且不重复，第 6 页 53 首，第 7 页为空。

**手机端模拟器（LX_API34）**
- 请求头统一之前、之后、最终版本各装一次：QQ 登录保持；QQ 首页刷新出新内容；每日 30 首；"喜欢的音乐"1045 首；平台歌单 13 个自建；歌单详情；一个 229 首的歌单滚到最后一首。

**没做的验收（需要用户决定）**
- 桌面端应用没有用新代码启动过。正确的打包要在主检出里做，会清掉 `build/`，那是用户日常在用的应用。
- 加减"我喜欢"的写入测试没做，它会写入用户的账号。

**执行中的发现**
- 分歧表第 9 条是执行中补的：手机端 `0e152ed`（设计写完之后才提交）改了 `userPlaylists` 的封面处理，桌面端没有这个修复。
- 分歧表第 6 条附带的检查结论：桌面端不分页的歌单详情没有丢歌。1053 首的歌单逐页取和一次取得到的是同样的 1045 首。
- 平台报的歌曲总数（1053）比能取回的可用歌曲（1045）多 8 项，所以总数不能当作"取全了"的依据。审阅提过"最后一页不为空但已取数少于总数时报错"，没有做，行为保持两端原样。
- 手机端 worktree 的 `node_modules` 是符号链接，Metro 打包前要临时改 `metro.config.js`（不提交）。

**留到后面阶段的**
- `src/` 用只允许宿主共有全局的 tsconfig 做类型检查（网易云阶段之前）。
- runtime 改在每个应用的入口注入一次（下一阶段要搬别的平台时）。
- 两端对别名文件的 ESLint 豁免写法统一。
- 手机端 `publish/release.js` 发版前跑副本校验。
- 桌面端 `build-config/TESTS.md` 里还列着已删除的测试脚本。

### 合并与补做的验收（2026-12-12，用户决定：本地合并，两项验收都做）

- **合并。** 手机端分支挪到最新 `master` 之上后快进合并，`master` @ `00551a2`；桌面端快进合并，`master` @ `24882da5`。合并后的结果上各自的检查都通过，功能分支已删除。桌面端未提交的 `ModernBar.vue` 没有动。
- **"我喜欢"写入测试：通过。** 用最终版本的共享库在 Electron 的 Node 下，对真实账号：1045 首 → 加一首不在列表里的歌 → 1046 首且在列表里 → 移除 → 1045 首，列表与测试前完全相同。
  - 第一次尝试失败，原因在测试脚本而不在产品：脚本移除时用了 `resolveSongIds` 查到的原始类型（1），平台对不上就不删，却照样返回成功，测试歌一度留在了用户的列表里。应用自己的做法在 `liked/qq.ts`：类型 0 和 1 都按 0 发，移除用平台那一行自带的 id 和换算后的类型。按这个做法把测试歌移除并重做了一遍。
  - 给第二阶段：类型换算（`qqSongType`）和"移除用平台行的 id 和类型"是接口知识，现在还在两端各自的 `liked/qq.ts` 里；共享库的 `removeLiked` 在类型对不上时会静默什么都不做。第二阶段把这条规则搬进共享库。
- **桌面端应用：通过。** 在主检出的 `master` 上打包（包里有 `@neteasecloudmusicapienhanced/api` 和 `kugoumusicapi`），启动后通过本机调试端口查看和操作窗口：QQ 推荐页（猜你喜欢、每日 30 首、刷歌模式、私荐歌单）、每日 30 首详情、歌单列表（13 个自建、5 个收藏）、229 首的歌单（共 229 首）、QQ"我喜欢"（共 1045 首）都正常。日志里没有和这次改动有关的错误。检查完已关闭这个实例。
  - `build/linux-unpacked` 现在是新代码的构建（含用户未提交的 `ModernBar.vue`，打包前的旧构建也含它）。
  - 界面上的一个小问题，不是这次引入的：侧栏里 QQ"我喜欢"的小封面显示成破图。分歧表第 9 条让封面变成了空字符串，详情页有占位图，侧栏没有处理空封面（以前是 `?n=1`，同样显示破图）。
