# 共享平台接口库 · 第二阶段（"我喜欢"同步）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把两端各有一份的"我喜欢"同步核心代码收拢进 `lx-platform-api`，两端改用同步进来的副本。

**Architecture:** 5 个文件进 `lx-platform-api/src/liked/`，用类型参数 `S extends LikedSong` 承载两端各自的歌曲类型；两端只留接线。办法和第一阶段相同：共享库提交 → 同步脚本写副本 → 两端测试核对。

**Tech Stack:** TypeScript，`tsc` 编译后用 `node --test` 跑，无运行时依赖。

**Spec:** `docs/superpowers/specs/2026-12-12-shared-platform-api-stage2-liked-design.md`（"分歧表第 N 条"指它的 §3），上位设计 `docs/superpowers/specs/2026-12-11-shared-platform-api-design.md`。共享库的工作流程见 `/home/zh/projects/lx-platform-api/README.md`。

## Global Constraints

- `lx-platform-api/src/` 的规则不变：只用 ES2020、`fetch`、`URL`、`AbortController`、定时器；只有相对引用，类型引用写 `import type`；纯净检查必须通过。
- 不给任何仓库新增运行时 npm 依赖。
- 行为变化只能是分歧表里列出的那些。发现表里没有的两端差异，停下来写进报告。
- 不打印 cookie、token、带凭据的 URL。错误对象不能整体转成字符串（可能带着 cookie）。
- 不提交、不推送；改动留在工作区由调度者提交。副本只能由同步脚本写。
- 不碰桌面端的 `src/renderer/components/layout/PlayBar/ModernBar.vue`。

## 谁在哪干活

| 任务 | 工作目录 | 分支 |
|---|---|---|
| 1 | `/home/zh/projects/lx-platform-api` | `master` |
| 2 | `/home/zh/projects/lx-music-mobile-codex` | `feat/shared-platform-api-liked` |
| 3 | `/home/zh/projects/lx-music-desktop-codex` | `feat/shared-platform-api-liked` |
| 4 | Claude | — |

实现：Codex（`gpt-6.3-astra`，xhigh）。审阅：Opus 5.5（xhigh）。提交和验收：Claude。

## Review Focus

1. **排队期间换账号**：`accountToken` 在排队和执行之间变了，操作必须静默丢弃、不落到新账号上、不报错；读 token 抛错按空串处理。任务 1 的 `sync` 测试。
2. **错误对象里带凭据**：依赖抛出 `{ status, body: { msg }, cookie }` 这样的对象时，失败提示里只能有 `msg`，不能出现 cookie。任务 1。
3. **QQ 移除时类型对不上**：平台行的类型是 1 时必须按 0 发；移除必须用平台行的 id 和类型，不能用本地歌的。任务 1。
4. **列表残缺**：网易云列表某一页为空且重试仍为空时必须报错，不能返回残缺列表。任务 1。
5. **两端各自的歌曲类型**：两端用 `LX.Music.MusicInfo` 代入后不需要任何强转，返回值仍是自己的类型。任务 2、3 的类型检查。

---

### Task 1: 共享库的"我喜欢"核心

**Files（在 `lx-platform-api` 下）:**
- Create: `src/liked/{keys,types,qq,netease,sync}.ts`
- Test: `test/liked/{keys,qq,netease,sync}.test.ts`
- Modify: `README.md`（目录结构里加上 `src/liked/`）

**来源：** 桌面端 `/home/zh/projects/lx-music-desktop/src/main/modules/platformLiked/`，手机端 `/home/zh/projects/lx-music-mobile/src/core/platform/liked/`。`qq.ts` 两端相同；其余按分歧表。

**Interfaces（任务 2、3 依赖这些名字）:**

```ts
// src/liked/types.ts
import type { PlatformPlaylistProvider } from '../types'
export type Provider = PlatformPlaylistProvider
export interface LikedSong { /* 只含这 5 个文件实际读的字段：id、name、singer、source、meta 里用到的可选字段 */ }
export interface LikedEntry<S extends LikedSong = LikedSong> { song: S, handle: string }
export interface LikedFailure<S extends LikedSong = LikedSong> { song: S, error: string }
export interface LikedResult<S extends LikedSong = LikedSong> { done: S[], skipped: S[], failed: Array<LikedFailure<S>> }
export interface LikedService<S extends LikedSong = LikedSong> { locate, list, add, remove }   // 方法签名同现有，歌曲类型换成 S
export type LikedAction = 'add' | 'remove'
export interface LikedReport<S extends LikedSong = LikedSong> { provider: Provider, action: LikedAction, failed: Array<LikedFailure<S>> }

// src/liked/keys.ts —— 导出名同现有：likedProvider、likedKeys、sameLikedSong 等，参数类型为 LikedSong
// src/liked/qq.ts
export interface QQSongRef { songId: number, songType: number }
export interface QQLikedDeps<S extends LikedSong = LikedSong> { getUserPlaylists, getLikedSongs, resolveSongIds, addLiked, removeLiked }
export const qqSongType: (type?: number) => number
export const createQQLiked: <S extends LikedSong>(deps: QQLikedDeps<S>) => LikedService<S>
// src/liked/netease.ts
export interface NeteaseLikedDeps<S extends LikedSong = LikedSong> { getUserPlaylists, getPlaylistDetail, getPlaylistTrackIds, like, removeFromPlaylist, concurrency? }
export const createNeteaseLiked: <S extends LikedSong>(deps: NeteaseLikedDeps<S>) => LikedService<S>
// src/liked/sync.ts
export interface LikedSyncDeps<S extends LikedSong = LikedSong> {
  isLoggedIn: (p: Provider) => boolean | Promise<boolean>
  service: (p: Provider) => LikedService<S>
  run: <T>(p: Provider, task: () => Promise<T>) => Promise<T>
  report: (reports: Array<LikedReport<S>>) => void  // 一次传入一批报告，同两端现有的签名
  accountToken?: (p: Provider) => string | number   // 分歧表第 6 条
  onSynced?: (p: Provider) => void
  onApplied?: (p: Provider, action: LikedAction, songs: S[]) => void
}
export const isStaleAccount: (error: unknown) => boolean   // error.name == 'StaleAccountError'
export const indexSongs: <S extends LikedSong>(songs: S[]) => (song: LikedSong) => S | null
export const createLikedSync: <S extends LikedSong>(deps: LikedSyncDeps<S>) => { /* 同现有的返回值 */ }
export type LikedSync<S extends LikedSong = LikedSong> = ReturnType<typeof createLikedSync<S>>
```

依赖类型里没写全的成员（`getUserPlaylists` 等）签名照现有文件，歌曲类型换成 `S`，平台歌单摘要用 `PlatformPlaylistSummary`。QQ 的 `getLikedSongs` 返回 `S[]`（两端传进来的是共享库 QQ 服务的结果）。`sync.ts` 现有返回值里方法的名字和签名不变。

**改动（对照分歧表）:**
- 第 1 条：`keys.ts` 用手机端写法。
- 第 3 条：依赖名 `getPlaylistTrackIds`。
- 第 4 条：`netease.ts`、`sync.ts` 的 `errorMessage` 用桌面端写法（提成一个共用的小函数放在 `src/liked/` 里一个不导出给两端的位置也可以，但不要改变它的行为）。
- 第 5 条：`netease.ts` 的空页处理用桌面端写法。
- 第 6 条：`sync.ts` 用 `accountToken`。没传 `accountToken` 时不做账号比较（桌面端现有的"identity 可选"的行为）。
- 第 7 条：`onSynced`、`onApplied` 都支持，调用时机同各自原来的实现。
- 第 8 条：`sync.ts` 里不要 `createAccountRun`、`StaleAccountError`、`AccountRunDeps`；保留并导出 `isStaleAccount`。
- 第 9 条：导出 `indexSongs`。
- 第 10 条（执行中补入）：`netease.ts` 的 `songIdOf` 用手机端写法（只有网易云的歌才算有网易云 id），`list()` 跳过别的平台的行。
- 所有 `LX.*` 换成类型参数或 `../types` 里的类型。

- [ ] **Step 1: 先写测试**（`test/liked/*.test.ts`，直接 import 真实模块，依赖用假实现注入）

用例取两端的并集，来源：
- 手机端 `test/core/platform/{liked,likedNetease,likedQQ,likedSync}.test.cjs` 里只测这 5 个文件的用例。
- 桌面端 `build-config/platform-liked-services.test.js`、`build-config/platform-liked-sync.test.js` 里只测这 5 个文件的用例。测 `createAccountRun`、`index.ts`、IPC、复制列表的不搬。

两端期望矛盾的地方按分歧表定。另外必须有这些用例（名字照用）：
- `sync`：`排队期间 accountToken 变了：操作静默丢弃，不调用服务，不报告失败`
- `sync`：`读取 accountToken 抛错按空串处理`
- `sync`：`没传 accountToken 时不比较账号`
- `sync`：`onApplied 收到 done 和 skipped，onSynced 只在有 done 时调用`
- `netease`：`依赖抛出带 cookie 的对象时，失败信息只取其中的文字`（对象 `{ status: 400, body: { msg: '操作频繁' }, cookie: 'MUSIC_U=SECRET' }`，断言 `error` 为 `'操作频繁'` 且不含 `SECRET`）
- `netease`：`抛出的对象里没有文字时，失败信息是 Unknown error`
- `netease`：`空页重试后仍为空：报列表不完整，即使重试那次返回的总数是 0`
- `qq`：`类型 0 和 1 按 0 发，5、111、112、113 原样，其他按 1，缺失按 0`
- `qq`：`移除用平台那一行的 id 和换算后的类型，不用本地歌的`（本地歌的 `meta.songType` 是 5，平台行是 1：发出去的必须是平台行的 id 和 0）
- `qq`：`加入时本地歌没有数字 id：用 resolveSongIds 查到的 id，类型按换算规则`

- [ ] **Step 2: 跑 `npm test`，确认失败（模块还不存在）**
- [ ] **Step 3: 搬入并改好 5 个文件；更新 `README.md` 的目录结构**
- [ ] **Step 4: 跑 `npm test`，全部通过**

---

### Task 2: 手机端改用副本

**工作目录：** `/home/zh/projects/lx-music-mobile-codex`（调度者已同步好副本）

**Files:**
- Delete: `src/core/platform/liked/{keys,types,qq,netease,sync}.ts`
- Modify: `src/core/platform/liked/index.ts`、`src/core/platform/liked/report.ts`、`src/core/platform/index.ts:15`（`QQLikedDeps` 的引用）、`src/types/platformApiTypes.ts`（如需要）、加载这 5 个文件的测试（`test/core/platform/liked*.test.cjs`、`test/screens/platformLiked.test.cjs` 等）

- [ ] **Step 1: 跑基线**：`npm run test:logic`、`npm run typecheck`、`npm run lint`。
- [ ] **Step 2: 改引用。** 5 个文件的引用改到 `@/shared/platform-api/liked/…`；工厂函数用 `LX.Music.MusicInfo` 代入类型参数；接线里 `getTrackIds` 改名 `getPlaylistTrackIds`；`createLikedSync` 的 `generation` 改成 `accountToken: generation`（就是把账号代数传给它）。除此之外 `liked/index.ts` 的逻辑不变。不许用 `as` 强转来让类型通过；过不了就停下来报告。
- [ ] **Step 3: 删掉 5 个文件。**
- [ ] **Step 4: 测试。** 只测这 5 个文件的用例已在共享库，从手机端删掉；测接线的留下，加载路径改到副本，相对引用的替换补全。期望与分歧表第 4、5 条矛盾的按表改，并在报告里逐条列出。
- [ ] **Step 5: 验证。** `npm run test:logic`、`npm run typecheck`、`npm run lint` 通过；`grep -rnE "core/platform/liked/(keys|types|qq|netease|sync)" src test` 没有输出。

---

### Task 3: 桌面端改用副本

**工作目录：** `/home/zh/projects/lx-music-desktop-codex`（调度者已同步好副本）

**Files:**
- Delete: `src/main/modules/platformLiked/{keys,types,qq,netease,sync}.ts`
- Create: `src/main/modules/platformLiked/accountRun.ts`
- Modify: `src/main/modules/platformLiked/index.ts`、`src/common/types/platform_liked.d.ts`、`src/main/types/platformApiAliases.ts`、加载这 5 个文件的测试（`build-config/platform-liked-*.test.js` 等）

- [ ] **Step 1: 跑基线**：`npm run typecheck`、`npm run test:platform-api`、`node --test build-config/platform-liked-*.test.js build-config/qq-*.test.js build-config/storage/music-url-authorization.test.js build-config/storage/session-registry.test.js`、`scripts/test-qq-music-*.js` 循环、`npm run build:main`。
- [ ] **Step 2: `accountRun.ts`。** 把现在 `sync.ts` 里的 `StaleAccountError`、`AccountRunDeps`、`createAccountRun` 连同注释原样搬进来（`Provider` 类型从副本引）。`isStaleAccount` 用副本导出的。
- [ ] **Step 3: 改引用。** 5 个文件的引用改到 `@common/platform-api/liked/…`；工厂函数用 `LX.Music.MusicInfo` 代入；`createLikedSync` 的 `identity` 改成 `accountToken: accountIdentity`。除此之外 `index.ts` 的逻辑不变。不许用 `as` 强转来让类型通过。
- [ ] **Step 4: 类型。** `src/common/types/platform_liked.d.ts` 里的 `Action`、`Failure`、`Result`、`Report` 改成指向副本的类型（代入 `LX.Music.MusicInfo`），写法同 `qq_music.d.ts` 里现有的别名；在 `src/main/types/platformApiAliases.ts` 里给这 4 个别名加断言。要动声明文件和保险文件之外的业务代码才能过类型检查的，那个类型保持原声明，写进报告。
- [ ] **Step 5: 删掉 5 个文件。**
- [ ] **Step 6: 测试。** 同任务 2 的原则。测 `createAccountRun` 的用例留在桌面端，加载路径改到 `accountRun.ts`。
- [ ] **Step 7: 验证。** Step 1 的全部命令通过；`grep -rnE "platformLiked/(keys|types|qq|netease|sync)" src scripts build-config` 没有输出；`ModernBar.vue` 没被碰。

---

### Task 4: 验收（Claude）

- [ ] 共享库 `npm test`；`npm run status`（指向两个 worktree）两端 `src/=一致 HEAD=相同 应用仓库=已提交`。
- [ ] 两端各自的检查（任务 2、3 的验证命令）。
- [ ] 真实账号、只读：通过共享库的 QQ 和网易云"我喜欢"服务各读一次列表（QQ 应为 1045 首）。
- [ ] 写入（加减"我喜欢"）和两端界面上的检查：先问用户。

---

## 执行记录（2026-12-12）

实现：Codex（gpt-6.3-astra，xhigh）。审阅：Opus 5.5（xhigh）。提交和验收：Claude。

- 共享库：`src/liked/` 在 `ff9618e..332bc61`（之后的提交属于第三阶段）。
- 两端的分支 `feat/shared-platform-api-liked` 之后接着做了第三阶段（`feat/shared-platform-api-kugou`），两个阶段一起合并。
- 执行中补进分歧表的三条：第 10 条（网易云"我喜欢"列表跳过别的平台的行）、第 11 条（QQ 的错误文字用同一个函数）、第 12 条（兜底日志改由 `onError` 交给宿主）。
- 手机端分支上带一个独立的修复（`a85a710`）：网易云 weapi 的随机密钥约 7.4% 的概率不足 16 位，原生加密因此失败，那次请求必然失败。改成固定取 16 个字符。
- 只读实测（真实账号，Electron 的 Node）：通过共享库的"我喜欢"服务，QQ 读出 1045 首，网易云分 9 页读出 1761 首。写入类操作在测试脚本里被替换成直接报错。
- 审阅：共享库部分一次审阅加一轮修复；两端部分一次合并审阅，通过。整体审阅和第三阶段合在一起做。
- 没做的：在应用里实际点"喜欢"（会写入账号）、桌面端应用的检查，见第三阶段的执行记录。
- 留到网易云阶段的：手机端 `liked/index.ts` 里从"我喜欢"页面移除歌曲失败时，错误文字仍用 `String(error)`。
