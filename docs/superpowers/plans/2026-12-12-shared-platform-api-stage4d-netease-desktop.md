# 共享平台接口库 · 第四阶段 4d：桌面端接入网易云 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 桌面端的网易云模块改成调用共享库（请求、接口函数、解析、登录），删掉 `@neteasecloudmusicapienhanced/api` 这个依赖和只为它存在的代码。

**Architecture:** 桌面端新增一个很小的 `netease/client.ts`（库的客户端 + 桌面端的设备标识 + 错误转换）。`netease.ts`、`netease/userPlaylists.ts`、`netease/account.ts` 逐步从"调那个包的模块"换成"调库的接口函数和解析函数"；编排、账号保存、给用户看的文字、和界面有关的逻辑留在桌面端。每一步都用改动前录下的基准回放验证输出。

**Tech Stack:** Electron 主进程（TypeScript）、Vue 3 渲染进程、`node:test` 测试（`build-config/*.test.js`，经 `scripts/test-utils/load-ts-module.js` 加载 TS 源码）、共享库副本 `src/common/platform-api/`。

**Spec:** `docs/superpowers/specs/2026-12-12-shared-platform-api-stage4-netease-design.md` 的 §5.2–§5.5 和 §7。逐个调用点的对照表（35 处请求、51 处解析、登录流程、只为那个包存在的 16 项、别处的引用）在 `/home/zh/projects/lx-music-mobile/.superpowers/sdd/stage4d-analysis/callsites.md`，下面简称 **对照表**；它里面的 R1–R35、K1–K16 编号本计划直接引用。对照表和本计划冲突时以本计划为准。

## Global Constraints

- 共享库 `~/projects/lx-platform-api` 是原件；桌面端的 `src/common/platform-api/` 只能由 `node scripts/sync.mjs` 写入，不能手改。
- 实现者（Codex）把改动留在工作区不提交、不推送、不切分支、不派子代理；Claude 验证后提交。
- 桌面端工作区：`/home/zh/projects/lx-music-desktop-codex`，分支 `feat/shared-platform-api-netease`，建在 `fix/kugou-playlist-detail` 之上。这里的 `node_modules` 是指向主检出的符号链接：**不要运行会改动 `node_modules` 的 npm 命令**（`npm install`、`npm uninstall` 不带 `--package-lock-only`、`npm ci`）。
- 不打包、不启动应用、不向网易云发请求（实现者的沙箱没有网络）。真实账号上的检查由 Claude 做。
- 渲染进程和主进程之间的接口名、参数和返回的形状不变，除了本计划明确删掉的 `netease_get_music_url`。
- 桌面端现在给用户看的文字不变：每个调用点原来的固定文字（对照表 §1.1 "on failure" 一栏）继续是那一处的兜底文字。
- 任何错误对象、日志里都不能带 cookie。
- 每个任务结束时：`npm run typecheck`、`npm run test:unit`（0 失败）、`npm run test:scripts`、对改动文件跑 `npx eslint --ext .ts,.js,.vue` 都通过。

## 定下来的事（对照表 §7 的 17 个开放点，逐条）

1. **先同步。** 任务 1 把桌面端的副本同步到库的最新提交。
2. **安装标识。** 桌面端新存一个随机的 32 位十六进制安装标识，生成一次、以后一直用，存在主进程已有的应用级存储里（实现者找现有的、重启后还在、不随账号走的那一处；没有合适的就说明并停下）。`deriveNeteaseDevice(安装标识)` 的结果作为库客户端的 `getDevice`。
3. **二维码登录用库里现成的两个函数**（eapi，不带 cookie）：`createNeteaseLoginQrKey`、`checkNeteaseLoginQr`。不再有设备 cookie、会话 cookie。
4. **二维码地址不带 `chainId`**：`createNeteaseLoginQrUrl(key)`；图片用桌面端自己的 `qrcode`（延迟加载，写法同 `src/main/modules/kugouMusic/account.ts`）。
5. **登录后保存的 cookie**：只取授权成功（803）那次响应的 Set-Cookie，`mergeSetCookie('', setCookie)`；之后查登录状态时再把那次响应的 Set-Cookie 合并进去。和手机端一样（今天在真实账号上走通过两次）。
6. **`{ code: 301 }` 的登录状态**：归为"无法判断"，留着账号。原来那条期望"清掉账号"的测试改掉（那个包在真实情况下本来就会拒绝 301，测试写的是假想情形）。
7. **登录状态怎么处理**（用户定的，设计 §7.2 第 2 条）：`parseNeteaseLoginStatus` 的结果 `loggedIn` → 合并 cookie 并保存；`noProfile` → 和现在一样清掉账号（刷新路径标记登录过期，扫码确认路径不标记）；`invalidProfile`、`unknown`、请求失败 → 留着账号，返回已保存的状态。`code` 是 `0`、`null`、非数字，或 HTTP 200 但正文不是 JSON，都属于 `unknown`。
8. **错误在主进程里就转成普通的 `Error`。** `netease/client.ts` 提供 `toNeteaseError(error, fallback)`：文字取网易云返回的（库的四级取法，见设计 §5.4 第 26 条），为空字符串或没有时用 `fallback`；网络失败和超时也用 `fallback`。返回的一定是 `Error`，`name` 是 `'Error'`，不带 `cookie`、`setCookie`、`body`。
9. **网易云返回空字符串的文字时用兜底文字**（桌面端现在的行为）。
10. **"推荐功能已加载 / 使用中 / 需要重启"这套状态保持渲染进程看到的样子不变**：第一次发网易云请求或调用 `prepareNeteaseRecommendation` 时报告 `loaded: true`；有请求在途时 `active: true`；`restartRequired` 的规则不动。只是不再有东西需要延迟加载。
11. **超时**：库的默认 15 秒；所有 v6 歌单详情请求（R10、R12、R18、R20）给 60 秒。
12. **R12、R18、R20 继续用 v6**，这次不换成更省的 v3 摘要。
13. **删掉没人用的**：`getMusicUrl`（连同接口名 `netease_get_music_url`、渲染进程的 `getNeteaseMusicUrl`、类型 `LX.Netease.MusicUrlParams`、`recommendation-access.test.js` 里对应的两行）、`likeMusic`、R14 那个走不到的分支。
14. **扫码轮询遇到意料之外的状态码**（比如风控）：主进程把 `{ code, message }` 原样返回；渲染进程停止轮询并显示网易云返回的文字，没有文字时显示"二维码登录失败，请重新获取二维码"（按现有做法放进语言文件）。原来这种情况会变成一个内部错误并一直轮询下去。
15. **许可声明**：库里加 `LICENSE-netease.md`（weapi 的固定密钥和接口定义出自那个 MIT 许可的包），随副本同步；桌面端像酷狗那份一样列进 `licenses/` 并随安装包发布。
16. **歌曲和权限信息的配对**用库的做法（先滤掉不是对象的项再按下标配）。真实数据里没有 `null` 项。
17. **测试加载器**：`scripts/test-utils/load-ts-module.js` 加上 `@common/platform-api/*` 的解析，测试不必逐个列库里的模块。
18. **HTTP 状态也算进成功判断**（对照表没列，我补的）。库的客户端不因为 HTTP 状态报错，`assertNeteaseOk` 也只看正文的 `code`；而那个包对 HTTP 不是 2xx 的响应一律拒绝。所以桌面端统一用 `client.ts` 里的 `assertNeteaseResponse(response, fallback, { requireCode })`：HTTP 状态不在 200–299 → 失败；否则按 `assertNeteaseOk` 的严格或宽松规则。原来不检查 `code`、只靠 `.catch(() => null)` 兜住那个包的拒绝的调用点（R6、R12、R18、R20、R21、R22、R24），在原有的 `.catch` 里面用宽松规则加 HTTP 检查，结果仍然是 `null` 或空。

另外定的：

- **播放次数统一向下取整**：全模块只留一个 `formatPlayCount`（现在 `neteasePlaylist.ts` 里那个），传给库的所有解析函数。
- **特殊歌单的 4 个 id**（`netease.ts:641`）留在桌面端，覆盖规则用库的 `overrideNeteasePlaylistFromSummary`。
- **渲染进程里重复的常量**（私人雷达 id、FM 模式等）这次不动。
- **设计 §5.4 的"影响"一栏**里和桌面端有关的第 1、2、3、16、17、18、23、26、27、28、29 条照常发生。其中对照表更正了三处事实（第 21、23、29 条），任务 4 结束时由 Claude 更新设计文档。

## 谁在哪干活

| 任务 | 谁 | 在哪 |
|---|---|---|
| 0 基准 | Claude | 草稿目录，读未改动的桌面端 `master` |
| 1–5 | Codex（gpt-6.3-astra，xhigh）实现；Opus 5.5（xhigh）逐任务审阅 | 库 `~/projects/lx-platform-api`（只有任务 1 的许可文件）和 `lx-music-desktop-codex` |
| 6 验收 | Claude | 回放、真实账号只读检查、打包启动、请用户扫码 |

## Review Focus

1. **登录状态的处理**：一次偶发的异常响应不能再清掉已保存的账号；确定没登录（`noProfile`）时必须清掉。任务 4 的测试逐种响应覆盖（对照表 §3.3 的每一行）。
2. **错误对象不带 cookie**：原来 14 处直接抛出带 Set-Cookie 的原始对象。任务 2 的测试对每个导出函数断言失败时拿到的是 `Error`、文字正确、序列化后不含 cookie。
3. **每个请求都带上了已保存的登录信息**（回放看不出来）：任务 2 的测试对每个需要登录的调用点断言传给接口函数的 cookie。
4. **写入类接口的参数**（喜欢、从歌单移除、FM 不感兴趣、保存每日分类标签）：发错了会改动用户账号上的数据，任务 2 的测试逐个断言路径、加密方式和正文。
5. **打包后的应用不再需要那个包**：任务 5 之后主进程的构建产物里不能再出现它的名字，安装包清单里没有它，干净克隆里能装、能构建。

---

### Task 0: 改动前的基准（Claude）

- [ ] 写录制脚本：在未改动的桌面端 `master` 上加载 `src/main/modules/netease.ts`（真实的 `netease/api.ts` 和那个包），用保存的登录信息调用所有只读的导出函数，记录每个包模块调用的 `(模块名, 参数) → { status, body }` 和每个导出函数的输出。写入类和会推进状态的不发：`likeNeteaseSong`、`removeNeteasePlaylistTracks`、`trashPrivateFmMusic`、`logout`、`createLoginQr`、`checkLoginQr`、私人 FM；保存每日分类标签（R8）用合成的成功响应。
- [ ] 写回放脚本（改动前版本）：用录下的响应重放，输出和录制时逐字节相同，连跑两次。
- [ ] 回放脚本（改动后版本）在任务 2 之后写：把库客户端的 `(模式, 路径, 正文)` 对应到录下的响应。
- [ ] 录下的文件里 cookie 值替换成占位符；登录信息的临时文件用完即删。

### Task 1: 同步共享库，许可声明，客户端和安装标识

**Files:**
- 库：Create `LICENSE-netease.md`；Modify `scripts/sync.mjs`、`README.md`（如果酷狗那份许可是在这两处登记的，照样登记）、对应测试。
- 桌面端：`src/common/platform-api/**`（只由同步脚本写）；Create `src/main/modules/netease/client.ts`；Modify 安装标识所在的存储模块、`scripts/test-utils/load-ts-module.js`、`licenses/` 和打包清单里登记许可的地方、因同步而要跟着改的测试和类型守卫。
- Test: Create `build-config/netease-client.test.js`。

**Interfaces（后面的任务依赖这些）:**
```ts
// src/main/modules/netease/client.ts
export const neteaseClient: NeteaseClient            // createNeteaseClient({ getDevice, timeoutMs: 15000 })，带"使用中"的计数
export const NETEASE_LONG_TIMEOUT_MS = 60000
export const toNeteaseError: (error: unknown, fallback: string) => Error
export const callNetease: <T>(fallback: string, call: () => Promise<T>) => Promise<T>   // 失败一律转成 toNeteaseError(error, fallback)
export const assertNeteaseResponse: (response: { status: number, body: unknown }, fallback: string, options?: { requireCode?: boolean }) => void   // HTTP 2xx + assertNeteaseOk
export const onNeteaseActivity: (listener: (active: boolean) => void) => void            // 给 netease.ts 接回"加载 / 使用中"状态用
```

- [ ] **Step 1**: 库里加 `LICENSE-netease.md`，照 `LICENSE-kugou.md` 的做法让它随副本同步并有测试；库的 `npm test` 通过。
- [ ] **Step 2**: `node scripts/sync.mjs ../lx-music-desktop-codex/src/common/platform-api` 把副本同步到库的最新提交，按库 README 的同步步骤把桌面端跟着要改的地方改完（类型、许可清单、副本校验）。此时没有任何桌面端代码引用 `netease/`。
- [ ] **Step 3**: 先写失败的测试 `build-config/netease-client.test.js`：
  - 安装标识：第一次读生成 32 位小写十六进制并保存；第二次读得到同一个值；保存的值不是 32 位十六进制时重新生成。
  - `getDevice` 返回 `deriveNeteaseDevice(安装标识)` 的结果，多次调用相同。
  - `assertNeteaseResponse`：HTTP 502 加任意正文 → 抛错，文字是正文里的平台文字，没有则是兜底；HTTP 200 加 `{ code: 200 }` 通过；HTTP 200 加没有 `code` 的正文，宽松通过、严格抛错；HTTP 200 加字符串正文，严格抛错。
  - `toNeteaseError`：`PlatformRequestError` 带平台文字 → 那段文字；平台文字是 `''` → 兜底；网络失败、超时 → 兜底；普通 `Error('x')` → `'x'`；任何输入的结果都满足 `error instanceof Error`、`error.name == 'Error'`，`JSON.stringify` 加 `Object.keys` 里没有 `cookie`、`setCookie`、`body`。
  - "使用中"：一个请求在途时监听到 `true`，全部结束后 `false`，两个并发请求只报一次 `true` 一次 `false`。
- [ ] **Step 4**: 实现 `netease/client.ts` 和安装标识的读写。
- [ ] **Step 5**: `load-ts-module.js` 能解析 `@common/platform-api/*`（指向 `src/common/platform-api/*.ts`，按同一个加载器编译），不影响现有测试传入的替身。
- [ ] **Step 6**: Global Constraints 里的检查全部通过；`npm run test:platform-api` 通过。

### Task 2: 请求改用共享库（R1–R31，不含账号）

**Files:** Modify `src/main/modules/netease.ts`、`src/main/modules/netease/userPlaylists.ts`、`src/main/modules/winMain/rendererEvent/netease.ts`、`src/common/ipcNames.ts`、`src/renderer/utils/ipc.ts`、`src/common/types/netease.d.ts`；改写 `build-config/platform-liked-services.test.js`、`netease-playlist-detail-errors.test.js`、`netease-user-playlists.test.js`、`performance/recommendation-access.test.js` 里和那个包的形状绑定的部分；Create `build-config/netease-requests.test.js`。

**Interfaces:** Consumes 任务 1 的 `neteaseClient`、`callNetease`、`toNeteaseError`、`assertNeteaseResponse`、`NETEASE_LONG_TIMEOUT_MS`。Produces：`netease.ts` 和 `userPlaylists.ts` 的导出函数签名不变（对照表 §5），只少了 `getMusicUrl`、`likeMusic`、`toNeteaseError`（改从 `./netease/client` 导出）。

- [ ] **Step 1**: 先写失败的测试 `build-config/netease-requests.test.js`，用一个按 `(模式, 路径)` 记录调用并返回预设响应的假客户端替换 `./netease/client`。对照表 §1.2 的每一行（R1–R31，去掉 R14、R26、R30）一个用例，断言：调用的模式和路径、正文（逐字段）、传入的 cookie 是已保存的那个、成功判断是严格还是宽松（各给一个 `code` 缺失的响应区分）、失败时的 `Error` 文字（平台有文字、平台没文字、网络失败三种）、v6 请求带 `timeoutMs: 60000`。写入类四个（R8、R27、R28、R29）另外断言 R28 遇到 512 会按库的规矩重发。
- [ ] **Step 2**: 按对照表 §1.2 逐个替换。成功判断一律用 `assertNeteaseResponse`：原来 `code != 200` 的用严格规则，原来 `code != null && code != 200` 的用宽松规则，原来不检查的按"定下来的事"第 18 条。原来 `.catch(() => null / [])` 的地方保持。解析这一步不动。
- [ ] **Step 3**: 删掉 `getMusicUrl` 整条链、`likeMusic`、R14 的分支、`ne:1320-1332` 对包装响应的解析；"加载 / 使用中"的状态改接任务 1 的 `onNeteaseActivity`（开放点 10）。`netease/api.ts` 这一步还留着（`account.ts` 在用）。
- [ ] **Step 4**: 改写上面列的旧测试。规则：旧测试里每一条关于文字、输出、发送内容的断言都要有对应的新断言；报告里列出每一条被删掉或改了期望值的断言和原因。
- [ ] **Step 5**: Global Constraints 里的检查全部通过。

### Task 3: 解析改用共享库

**Files:** Modify `src/main/modules/netease.ts`、`src/main/modules/neteasePlaylist.ts`（清空后删除）、`src/main/modules/netease/userPlaylists.ts`、`src/common/types/netease.d.ts`、类型守卫文件、`src/common/utils/neteaseDailySongCategory.ts`（如果和库里的完全相同，改成转出库的实现）；Create `build-config/netease-parsers.test.js`。

- [ ] **Step 1**: 先写失败的测试，逐个固定桌面端要保持的输出（对照表 §2 "exact options" 一栏）：带空格的文件大小和 `--/--`（`neteaseFormatSpaced`）、每日推荐不带推荐理由（`withRecommendTag: false`）、按 `showType` 找到 PC 定制版块（`matchShowType: true`）、资源继承创意的 `creativeId` 和 `uiElement`（`inheritCreative: true`，歌单版块和歌曲版块两处）、标题四层回退最后是 `多元旋律之旅`（`fallbacks: 'all'`）、歌单全部歌曲 id 的严格规则（`strict: true`）、用户歌单认别名（`aliases: true`）、4 个固定榜单加销量榜、特殊歌单的 4 个 id、播放次数向下取整（15500 → `1.5万`，首页版块里的歌单也是）。
- [ ] **Step 2**: 按对照表 §2 逐个替换成库的解析函数；对照表标为"库里没有对应、留在桌面端"的那几项不动（选每日分类标签、组装歌单详情和每日分类详情的结果、榜单按 id 的对照、取歌曲 id）。
- [ ] **Step 3**: `LX.Netease.*` 里和库的类型字段相同的改成库类型的别名，加类型守卫（做法同 QQ 那份）；桌面端独有的类型留着。
- [ ] **Step 4**: 删掉不再被引用的本地解析函数和常量。Global Constraints 里的检查全部通过。

### Task 4: 账号和登录

**Files:** Modify `src/main/modules/netease/account.ts`、`src/main/modules/netease.ts`（账号服务的接线）、`src/renderer/views/Recommend/useNeteaseLoginQr.ts`、`src/renderer/views/Recommend/constants.ts`、语言文件；改写 `build-config/netease-login-session.test.js`、`build-config/storage/account-credential-cutover.test.js`、`build-config/storage/credential-profile-scan.test.js` 里和那个包的形状绑定的部分。

- [ ] **Step 1**: 先写失败的测试：
  - 二维码：`createLoginQr` 调 `createNeteaseLoginQrKey`（eapi，不带 cookie），地址是 `https://music.163.com/login?codekey=<key>`，图片是 `data:image/png;base64,` 开头；并发两次时旧的那次得到"二维码已更新，请使用最新二维码"。
  - 轮询：801、802 返回 `{ code, message, isLoggedIn: false, profile: null }`；800 忘掉会话；未知 key 合成 800；803 时保存的 cookie 等于 `mergeSetCookie('', 803 响应的 Set-Cookie)` 再合并登录状态响应的 Set-Cookie；803 但查不到资料时清掉原来保存的账号（现有行为）；意料之外的状态码（8821）原样返回。
  - 登录状态：对照表 §3.3 的每一行一个用例，期望按"定下来的事"第 7 条；刷新路径的 `noProfile` 标记登录过期，扫码确认路径不标记；5 分钟内不发请求；请求抛错返回已保存的状态。
  - 退出登录：先发 `logoutNetease`（失败不影响），再清账号。
  - 渲染进程：意料之外的状态码停止轮询并显示文字（开放点 14）。
- [ ] **Step 2**: 实现。`account.ts` 不再引用 `./api`。
- [ ] **Step 3**: 改写三个旧测试文件，规则同任务 2 的 Step 4。Global Constraints 里的检查全部通过。

### Task 5: 退掉那个包

**Files:** Delete `src/main/modules/netease/api.ts`、`build-config/performance/netease-lazy-api.test.js`；Modify `package.json`、`package-lock.json`、`build-config/main/webpack.config.base.js`、`build-config/build-pack.js`、`src/main/services/optionalResources.ts`（只在开放点 10 需要时）、`build-config/TESTS.md`、`scripts/run-unit-tests.js`（如果它列了被删的测试）、`doc/MOBILE_PORTING_CHANGES.md`。

- [ ] **Step 1**: 先写失败的测试（放进现有的打包相关测试）：`package.json` 的依赖里没有 `@neteasecloudmusicapienhanced/api`；webpack 的 externals 里没有它；`build-pack.js` 不再打包它；`src/` 下没有任何文件出现这个包名；`licenses/` 里有网易云那份许可并在打包清单里。
- [ ] **Step 2**: 按对照表 §4 的 K1–K13 逐项处理。锁文件用 `npm uninstall @neteasecloudmusicapienhanced/api --package-lock-only` 生成（不动 `node_modules`）；沙箱里做不了就只改 `package.json` 并在报告里说明，由 Claude 生成锁文件。
- [ ] **Step 3**: `npm run build:main` 能过（如果沙箱允许），产物里搜不到包名。Global Constraints 里的检查全部通过。

### Task 6: 验收（Claude）

- [ ] 任务 2、3、4 之后各回放一次基准，和改动前的输出逐项对比；差别只能是"定下来的事"和设计 §5.4 里登记过的，逐条核对并记录。
- [ ] 用保存的登录信息，在 Electron 自带的 Node 下通过新的桌面端模块把只读的导出函数跑一遍（真实请求）。
- [ ] 锁文件在干净克隆里验证：能装、主进程能构建。
- [ ] 整体审阅（Opus 5.5 xhigh）→ 一轮修复 → 复审。
- [ ] 征得用户同意后：合并、在主检出打包、启动，在应用里走一遍网易云的页面，请用户在桌面端扫码登录一次。

## 执行记录（2026-12-12 至 12-13，已合并到桌面端 master：`848c9d12`；应用内验收未完成）

**做了什么**

- 任务 0–5 全部完成，每个任务由 Codex 实现、Opus 审阅，五次任务审阅和一次整体审阅都没有要紧问题；审阅提的小问题合成一轮补完（主要是补测试）。
- 桌面端的网易云模块从 1368 行减到约 780 行，`neteasePlaylist.ts` 和 `netease/api.ts` 删除，`@neteasecloudmusicapienhanced/api` 连同锁文件里的 96 个条目移除。
- 同一条分支上还有早一步做的酷狗歌单修复（5 个提交）：旧的酷狗歌单歌曲接口现在一律被拒绝，桌面端所有按 global collection id 打开的酷狗歌单都"加载失败"；改成走共享库的接口，旧代码只在第一页作为回退，且回退得到空列表也算失败。

**验证过的**

- 桌面端 `master`（合并后）：类型检查通过，脚本测试 46/46，副本校验通过，单元测试 1982 个通过（主检出里另有 2 个失败，来自用户未提交的 `ModernBar.vue` 改动，与本次无关）。
- **基准回放**：改动前在真实账号上只读录了 61 个请求、22 个功能调用的输出。任务 2 之后 22 个输出逐字节相同；任务 3 之后只有 17 个播放次数从四舍五入变成向下取整，别的都相同；之后每个提交都保持这个结果。
- **真实账号只读实测**（最终提交，在一份不含那个 npm 包的干净克隆里，系统 Node 和 Electron 的 Node 各一遍）：真实的账号服务刷新登录状态后登录还在；14 个功能调用全部成功；47 个请求、15 个接口全部返回 200。
- 干净克隆里按新的锁文件能装、主进程和渲染进程都能构建、能打包；安装包里没有那个包，三份许可声明都在。
- 酷狗歌单服务对着真实接口实测：推荐歌单、947 首的大歌单各页、用户自己的 4 个歌单都正常。

**没验证的**

- **应用里走一遍和桌面端扫码登录。** 用户的应用当时在运行，正式打包会清空它所在的 `build/`，所以改在临时克隆里打包、用空白配置启动；空白配置第一次启动要先接受许可协议，这一步没有做，验收停在这里。
- 私人 FM、FM 不感兴趣、通过新代码"喜欢 / 取消喜欢"和从歌单移除：都没有在真实账号上发过（后两项和 FM 不感兴趣会改动账号数据，需要用户同意）。
- 用户日常用的应用还是旧构建：要等关掉应用后在主检出里重新打包。

**执行中改掉或新定的事**（"定下来的事"之外）

1. "推荐功能已加载 / 使用中"一开始定成任何网易云请求都算，任务 1 的审阅指出这会让关掉推荐功能的用户看到"需要重启"，改回只算原来那八个推荐接口对应的请求。
2. 酷狗歌单服务里我一度加了"带登录信息失败就匿名重试一次"，复审指出它可能把私密歌单读成空的并让同步清空本地副本；用户的歌单都是公开的，验证不了，于是去掉重试，并规定空的第一页必须带歌单信息才算成功。
3. 桌面端原来唯一失败的那条单元测试，是第一阶段加的副本校验测试用了系统临时目录造成的，不是无关的旧问题（我在第二、三阶段的汇报里说错了）；已改用仓库自己的临时目录工具。
4. 许可声明由我直接加进共享库（文档类改动），没有走 Codex。
5. 整体审阅留下、按原样接受的四条小问题见工作目录的进度记录；另有一条提醒：主检出里未入库的 `platform-live-check.local.cjs` 依赖那个已移除的包，重装依赖后它会失效。

**补充：应用内验收（2026-12-13 凌晨，临时克隆里打包的新版本，空白的临时配置）**

- 用户在测试实例里接受了首次启动的许可协议，之后由我通过调试端口操作。
- **未登录**：网易云推荐页正常（雷达歌单、推荐歌曲）。
- **扫码登录**（用户用网易云音乐 App 扫码）：二维码地址不带 `chainId`，登录成功，头像和昵称正确；设置文件里出现了 32 位的安装标识。
- **登录后**：首页的每日推荐、私人 FM 卡片（取到了 FM 歌曲）、个性化雷达歌单、风格日推都出来了；每日推荐详情能打开；42 个网易云歌单导入到侧栏，"喜欢的音乐"本地副本共 1761 首。42 个里有 1 个同步失败，提示是网易云自己的文字"该歌单已被创建者设置为隐私"，旧版本对同一个歌单也是失败。
- **酷狗**（未登录）：推荐歌单能打开并显示歌曲，原来是"加载失败"。
- **退出登录**：正常，回到未登录。
- 日志里没有和这次改动有关的错误。测试实例已关闭，临时配置和临时克隆都已删除。

仍然没做的：

- **用户真实配置上的检查**（原有的网易云、QQ、酷狗登录在新版本下是否都还在）和**把日常用的应用换成新构建**：用户的应用一直在运行，没法在主检出里打包。关掉应用后在主检出运行 `npm run pack:dir` 即可。
- 私人 FM 的场景模式、FM 不感兴趣、通过新代码"喜欢 / 取消喜欢"和从歌单移除。
- 验收时我点错过一次，打开了 QQ 音乐的登录框，并把那张二维码解码出的地址打印进了会话输出；那次登录会话没人扫过，对话框随即关掉。

**补充：换成新构建，真实配置上的检查（2026-12-13）**

- 用户关掉应用后，在主检出里打包（`848c9d12` 加上用户未提交的 `ModernBar.vue`）：安装包里没有那个 npm 包，三份许可声明都在。
- 用真实配置启动新版本（只读地看）：网易云、QQ、酷狗三个登录都还在；设置文件里写入了安装标识；网易云、QQ、酷狗三个推荐页都正常；酷狗推荐歌单能打开。日志里唯一的错误是那个被创建者设成私密的网易云歌单。
- 本地库里的平台歌单：网易云 42 个共 7327 首（1 个为空，就是那个私密歌单），QQ 18 个共 3033 首，酷狗 4 个共 184 首（修复前酷狗的同步不出歌）。
- 私人 FM 用新模块实测：默认模式和场景模式各取到 3 首。
- 共享库新增的许可声明已同步进手机端副本（手机端 `2c8729c`），两端副本都对应共享库的最新提交。

仍然没做的：通过桌面端新代码"喜欢 / 取消喜欢"和从歌单移除、FM 不感兴趣——都是写入账号的操作。
