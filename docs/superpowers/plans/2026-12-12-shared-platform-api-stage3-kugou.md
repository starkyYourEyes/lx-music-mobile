# 共享平台接口库 · 第三阶段（酷狗）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 酷狗的接口代码在共享库里只写一份，两端改用副本，桌面端退掉 `kugoumusicapi`。

**Architecture:** 共享库 `src/kugou/` 放签名、RSA、设备标识公式、请求内核、12 个接口、账号响应的解析、推荐和用户歌单的整理。请求内核以桌面端 `request.ts` 的行为为准，接口定义以手机端的手抄版为底。账号流程（登录、保存、设备标识存不存）留在两端不动。

**Tech Stack:** TypeScript（含 BigInt），`tsc` 编译后用 `node --test` 跑，无运行时依赖。

**Spec:** `docs/superpowers/specs/2026-12-12-shared-platform-api-stage3-kugou-design.md`（"分歧表第 N 条"指它的 §3），上位设计 `docs/superpowers/specs/2026-12-11-shared-platform-api-design.md`。共享库的工作流程见 `/home/zh/projects/lx-platform-api/README.md`。

## Global Constraints

- `lx-platform-api/src/` 的规则不变；纯净检查必须通过。不给 runtime 加方法。
- 行为变化只能是分歧表里列出的那些，以及设计 §3 末尾"保持两端现状"的三项不许动。发现表里没有的两端差异，停下来写进报告。
- 不打印 cookie、token、带凭据的 URL。
- 不提交、不推送；副本只能由同步脚本写。
- 不碰桌面端的 `src/renderer/components/layout/PlayBar/ModernBar.vue`；不运行任何 `pack` 开头的脚本。
- 酷狗的请求常量逐字照用：`appid` 1005、`clientver` 20489；安卓盐 `OIlwieks28dk2k092lksi2UIkp`、网页盐 `NVPh5oo715z5DIWAeQlhMDsWXXQV4hwt`；User-Agent `Android15-1070-11083-46-0-DiscoveryDRADProtocol-wifi`；`kg-rc: 1`、`kg-thash: 5d816a0`、`kg-rec: 1`、`kg-rf: B9EDA08A64250DEFFBCADDEE00F8F25F`。

## 谁在哪干活

| 任务 | 工作目录 | 分支 |
|---|---|---|
| 1、2 | `/home/zh/projects/lx-platform-api` | `master` |
| 3 | `/home/zh/projects/lx-music-mobile-codex` | `feat/shared-platform-api-kugou`（接在第二阶段的分支之后） |
| 4 | `/home/zh/projects/lx-music-desktop-codex` | `feat/shared-platform-api-kugou`（同上） |
| 5 | Claude | — |

实现：Codex（`gpt-6.3-astra`，xhigh）。审阅：Opus 5.5（xhigh）。提交和验收：Claude。

## Review Focus

1. **签名和那个包不一致**：哪怕一个参数的类型或顺序不同，签名就不对，接口会静默失败。任务 1 的固定测试数据必须出自那个包本身。
2. **RSA 的字节细节**：明文在右边补零到 128 字节、无填充、输出 256 位十六进制。任务 1 和 Node 的无填充 RSA 对比。
3. **401/403 变成登录失效**（手机端的新行为）：不能把普通的请求失败也判成登录失效，否则用户会被反复要求登录。任务 1、3。
4. **超时**：15 秒到了要真的中止请求，定时器要清掉；响应体读取也在超时保护内。任务 1。
5. **桌面端退掉包之后能不能打包运行**：`package.json`、webpack、打包清单三处要一致，登录二维码的图片要有着落。任务 4。

---

### Task 1: 共享库的酷狗接口

**Files（在 `lx-platform-api` 下）:**
- Create: `src/kugou/{sign,device,api,account,recommend,userPlaylists}.ts`
- Create: `LICENSE-kugou.md`（仓库根）；Modify: `README.md`（目录结构、许可说明）
- Test: `test/kugou/{sign,device,api,account,recommend,userPlaylists}.test.ts`、`test/kugou/fixtures.ts`

**来源：**
- 手机端 `/home/zh/projects/lx-music-mobile/src/core/platform/kugou/{api,recommend,userPlaylists}.ts`、`credentials.ts`（设备标识公式）、`index.ts`（账号响应的解析）。
- 桌面端 `/home/zh/projects/lx-music-desktop/src/main/modules/kugouMusic/{request,api,recommend,userPlaylists,account}.ts`。
- 那个包（只读，用来核对和生成测试数据）：`/home/zh/projects/lx-music-desktop/node_modules/kugoumusicapi/`，`module/<接口>.js`、`util/helper.js`、`util/crypto.js`、`util/config.json`。

**Interfaces（任务 2–4 依赖这些名字）:**

```ts
// src/kugou/sign.ts
export const signKugouAndroid: (params: Record<string, unknown>, body: string) => string
export const signKugouWeb: (params: Record<string, unknown>, body?: string) => string   // 分歧表第 2 条：照包里的写法
export const signKugouParamsKey: (time: number | string) => string
export const kugouRsaEncrypt: (text: string) => string   // 分歧表第 12 条：BigInt，返回小写十六进制 256 位
// src/kugou/device.ts
export interface KugouDevice { guid: string, mid: string, dev: string }
export const createKugouDevice: () => KugouDevice        // guid 32 位十六进制；mid = md5(guid) 当作十六进制大整数的十进制串；dev 10 位大写十六进制
// src/kugou/api.ts
export interface KugouResponse { status: number, body: any, cookie: string[] }
export interface KugouApiOptions {
  fetchImpl?: typeof fetch
  getDevice: () => KugouDevice | Promise<KugouDevice>
  timeoutMs?: number            // 默认 15000，分歧表第 6 条
  setTimeoutImpl?: typeof setTimeout
  clearTimeoutImpl?: typeof clearTimeout
}
export const createKugouApiClient: (options: KugouApiOptions) => KugouApi
export type KugouApi = { loginQrKey, loginQrCheck, userInfo, userPlaylist, topPlaylist, rankList, playlistTracks, rankAudio, recommendSongs, everydayStyleRecommend, fmRecommend, fmSongs }
//   每个方法的参数同手机端现有的（含 cookie：字符串或对象），返回 Promise<KugouResponse>
export const kugouLoginQrUrl: (key: string) => string     // 分歧表第 13 条
// src/kugou/account.ts —— 纯解析，名字由你定，在报告里列出每个导出的名字、签名、来自两端哪几行
// src/kugou/recommend.ts、userPlaylists.ts —— 导出名同手机端现有的；登录失效的错误类 KugouAuthError 和判断函数 isKugouAuthError（按错误名判断）；
//   创建服务的参数里加可选的 authErrorMessage，默认 'KUGOU_AUTH_REQUIRED'（分歧表第 11 条）
```

**请求内核的行为（分歧表第 1、3–7 条）:**
- 默认查询参数和顺序、请求头、请求体序列化：同两端现状（见设计 §1 和两端代码）。`Content-Type: application/json` 只在有请求体时带。
- 地址不是 https 就抛 `KuGou API requests require HTTPS`，不发请求；`fetch` 带 `redirect: 'error'`。
- 不因为状态码抛错：返回真实的 `status`；响应体能解析成 JSON 就是对象，否则是原文。
- `cookie` 是从 Set-Cookie 解析出来的 `名=值` 数组（拿不到就是空数组）。
- 超时到了中止请求；网络失败、超时、被中止一律抛 `KuGou HTTPS request failed`，不带上游原文和地址。

- [ ] **Step 1: 生成固定测试数据。** 在 `/tmp` 下写一个一次性脚本，用那个包的 `util/helper.js`、`util/crypto.js` 算出期望值，写进 `test/kugou/fixtures.ts`（文件头注明出自 `kugoumusicapi` commit `2934a32` 的哪个函数）：
  - 安卓签名：至少 4 组（空请求体、有请求体、参数值是对象、参数值是 null）。
  - 网页签名：两个登录接口的真实参数形状各一组，再加一组"一个键是另一个键的前缀"（如 `a` 和 `a1`）和一组"值是对象"的。
  - `signParamsKey`：秒的字符串和毫秒的数字各一组。
  - RSA：两组明文的输出。
- [ ] **Step 2: 写测试**（直接 import 真实模块；runtime 用 `test/helpers/runtime.ts`；网络用假的 `fetchImpl`）。除了对固定数据的断言，必须有这些用例（名字照用）：
  - `sign`：`RSA 与 Node 的无填充 RSA 结果相同`（用 `node:crypto` 的 `publicEncrypt` 加 `RSA_NO_PADDING`，同一把公钥，明文右边补零到 128 字节）；`超过 128 字节的明文抛错`
  - `device`：`mid 是 md5(guid) 的十进制`；`每次生成的标识不同`
  - `api`：`GET 请求不带 Content-Type，有请求体的请求带`；`默认查询参数的顺序和取值`；`非 https 地址不发请求`；`HTTP 401 不抛错，返回 status 401`；`响应不是 JSON 时 body 是原文`；`Set-Cookie 解析成 名=值`；`超时后中止请求并清掉定时器`；`网络失败的错误信息里没有地址和 cookie`；12 个接口各一条 `<接口名> 发出的请求`，断言地址、方法、查询参数、请求体、`x-router`/`kg-tid` 等请求头，期望值按设计 §1"两端相同"的那份
  - `recommend`：`401 和 403 判为登录失效，500 不是`；`authErrorMessage 决定登录失效的错误信息，默认 KUGOU_AUTH_REQUIRED`；手机端和桌面端现有测试里只测这两个文件的用例取并集，期望按分歧表第 9、10 条
- [ ] **Step 3: 跑 `npm test`，确认失败**
- [ ] **Step 4: 实现**；写 `LICENSE-kugou.md`（接口定义和签名常量来自 MakcRe/KuGouMusicApi，MIT，附它的许可全文，取自手机端 `src/core/platform/kugou/LICENSE`）；更新 `README.md`
- [ ] **Step 5: 跑 `npm test`，全部通过**

---

### Task 2: 酷狗实测脚本

**Files:** Create `lx-platform-api/probe/kugou.ts`；Modify `probe/README.md`、`package.json`（只加一条 `probe:kugou` 脚本，写法同 `probe:qq`）；Test `test/probe-kugou.test.ts`

**Interfaces:** `runKugouProbe({ cookie?, fetchImpl?, log? }): Promise<ProbeLine[]>`，`ProbeLine` 同 `probe/qq.ts`。把两个脚本共用的部分（`ProbeLine`、`maskId`、逐项执行并收集结果、"cookie 文件不能放在仓库里"的检查）提到 `probe/common.ts`，`probe/qq.ts` 改用它，行为不变。

- [ ] **Step 1: 写测试**：`不带 cookie 时只跑不需要登录的接口，其余记为跳过`；`输出里不出现 cookie、token、用户 id 和地址`；`一个接口失败不影响其余接口`；`全部成功时没有失败项`。
- [ ] **Step 2: 实现。** 每次运行用 `createKugouDevice()` 生成新的设备标识。
  - 不需要登录（默认跑）：`topPlaylist`、`rankList`、`rankAudio`（用排行榜列表里的第一个）、`playlistTracks`（用推荐歌单里的第一个）、`fmRecommend`、`fmSongs`（用上一项的第一个电台）、`everydayStyleRecommend`、`recommendSongs`。每项检查状态码是 200、响应体是对象、整理后的列表非空。哪一项不登录确实调不通，就如实显示失败，不要为了全绿去掉它。
  - 需要登录（只在环境变量 `LX_PROBE_KUGOU_COOKIE_FILE` 给了文件时跑，否则记为跳过）：`userInfo`、`userPlaylist`。
  - 不调用：`loginQrKey`、`loginQrCheck`（会在服务器上创建登录会话），记为跳过并说明。
- [ ] **Step 3: 跑 `npm test`，全部通过**

---

### Task 3: 手机端改用副本

**工作目录：** `/home/zh/projects/lx-music-mobile-codex`（调度者已同步好副本）

**Files:**
- Delete: `src/core/platform/kugou/{api,recommend,userPlaylists}.ts`、`src/core/platform/kugou/LICENSE`
- Modify: `src/core/platform/index.ts`（酷狗的接线和登录流程里对这三个文件的使用）、`src/core/platform/credentials.ts`（设备标识的公式改用副本的 `createKugouDevice`，存储不变）、加载这三个文件的测试

- [ ] **Step 1: 跑基线**：`npm run test:logic`、`npm run typecheck`、`npm run lint`。
- [ ] **Step 2: 改接线。** 用副本的 `createKugouApiClient({ fetchImpl: platformFetch, getDevice })`；创建推荐和用户歌单服务时传 `authErrorMessage`（手机端现在用的那句中文）；登录二维码地址用 `kugouLoginQrUrl`。登录是否成功的判断、保存的 cookie、设备标识的存储方式**一律不变**（设计 §3 末尾）。已保存的设备标识要继续可用：`getDevice` 把现有存储里的值转成 `KugouDevice`，不要让已登录的用户换设备标识。
- [ ] **Step 3: 删掉三个文件和 LICENSE。** `NativeModules.PlatformCredentials.kugouRsa` 不再被 JS 调用；原生代码不动。
- [ ] **Step 4: 测试。** 只测这三个文件的用例已在共享库，从手机端删掉；测接线的留下并改路径。期望与分歧表第 1、3、4 条矛盾的按表改，在报告里逐条列出。加一条 `已保存的设备标识原样用于请求`。
- [ ] **Step 5: 验证。** 三条命令通过；`grep -rn "core/platform/kugou/" src test` 没有输出。

---

### Task 4: 桌面端改用副本，退掉 `kugoumusicapi`

**工作目录：** `/home/zh/projects/lx-music-desktop-codex`（调度者已同步好副本）

**Files:**
- Delete: `src/main/modules/kugouMusic/{api,request,recommend,userPlaylists}.ts`；`build-config/kugou-package-files.test.js`、`build-config/performance/kugou-lazy-sdk.test.js`、`build-config/kugou-main-bundle.test.js`
- Modify: `src/main/modules/kugouMusic/{account,index}.ts`、`package.json`、`package-lock.json`、`build-config/main/webpack.config.base.js`、`build-config/build-pack.js`、`build-config/kugou-{packaged-app,api-adapter,user-playlists}.test.js`、`scripts/run-unit-tests.js`、`build-config/TESTS.md`

- [ ] **Step 1: 跑基线**：`npm run typecheck`、`npm run test:platform-api`、`node --test build-config/kugou-*.test.js build-config/storage/kugou-account-repository.test.js`、`npm run build:main`。
- [ ] **Step 2: 改接线。** `index.ts` 和 `account.ts` 用副本的 `createKugouApiClient`。设备标识仍然在模块加载时生成一次、每次启动重新生成（现状），用副本的 `createKugouDevice()`。登录流程、保存和回滚、判断登录成功的规则**一律不变**；登录时合并响应里的 cookie 的做法不变（用 `KugouResponse.cookie`）。原来 `login_qr_check` 模块在状态为 4 时往 cookie 里追加 `token=`、`userid=` 的那一步，改在 `account.ts` 里做，结果相同。
- [ ] **Step 3: 登录二维码图片。** 原来由包里的 `login_qr_create` 画。改成 `account.ts` 里用 `kugouLoginQrUrl(key)` 加 `qrcode` 的 `toDataURL`。`qrcode` 已经装着（间接依赖），在 `package.json` 的 `dependencies` 里声明为直接依赖，版本用锁文件里现有的。
- [ ] **Step 4: 退掉包。** `package.json` 去掉 `kugoumusicapi`；`webpack.config.base.js` 去掉它的 external；`build-pack.js` 去掉 `getPackageFiles('kugoumusicapi')` 那一项（函数本身留着，网易云还在用）；删掉延迟加载和 `__non_webpack_require__` 相关的代码。锁文件用 `npm install --package-lock-only --ignore-scripts` 更新（这条命令不动 `node_modules`，是"不运行 npm install"的唯一例外）；更新后确认锁文件里没有 `kugoumusicapi`，且 `qrcode` 还在。
- [ ] **Step 5: 测试。** 按 Files 里的清单删除和改写。只测那四个文件本身的用例已在共享库。测账号服务、IPC、渲染进程的留下。期望与分歧表第 6、9、10、13 条矛盾的按表改，在报告里逐条列出。
- [ ] **Step 6: 验证。** Step 1 的命令通过（删掉的测试除外）；`grep -rn "kugoumusicapi" src build-config scripts package.json` 没有输出（`TESTS.md` 里的历史记录可以保留并注明已退掉）；`npm run build:main` 成功；`ModernBar.vue` 没被碰。

---

### Task 5: 验收（Claude）

- [ ] 共享库 `npm test`；两端副本的状态。
- [ ] 两端各自的检查。
- [ ] 酷狗实测脚本（不登录的部分）在系统 Node 和 Electron 的 Node 下各跑一遍。
- [ ] 手机端模拟器：酷狗不登录就能看的页面（推荐歌单、排行榜、歌单详情）。
- [ ] 桌面端应用的检查、酷狗登录（要扫码）：问用户。

---

## 执行记录（2026-12-12）

实现：Codex（gpt-6.3-astra，xhigh）。审阅：Opus 5.5（xhigh）。提交和验收：Claude。

**最终位置（合并前）**
- `lx-platform-api`：`master` @ `abbd67c`，只在本地。
- 手机端：分支 `feat/shared-platform-api-kugou`（在 worktree `lx-music-mobile-codex`），含第二、三阶段和 weapi 密钥修复。
- 桌面端：分支 `feat/shared-platform-api-kugou`（在 worktree `lx-music-desktop-codex`），含第二、三阶段，已退掉 `kugoumusicapi`。
- 两端副本：`commit=abbd67c4 dirty=false src/=一致 HEAD=相同 应用仓库=已提交`。

**执行中改定的事**
- 分歧表第 3 条在手机端的做法改了：原先定的是 401/403 也判为登录失效，审阅指出那样一次偶发的 401/403 就会删掉已保存的登录。改为手机端在接线处给客户端包一层（`withKugouApi`），非 2xx 一律是普通的请求失败。共享库和桌面端不变。
- 用户资料里昵称和头像的取值规则加进了"保持两端现状"的清单。
- 共享库的 `userPlaylist` 等接口按那个包补了"cookie 里没有就用调用方传的"参数回退（桌面端保存的 cookie 里有时没有用户 id）。
- 酷狗接口代码的 MIT 许可声明：同步脚本现在把仓库根的 `LICENSE-*.md` 写进每个副本；桌面端另在 `licenses/` 里放了一份随安装包发布。

**自动检查（最终提交上）**
- 共享库 `npm test`：395 通过。
- 手机端：`npm run test:logic` 585 通过，`npm run typecheck` 通过。
- 桌面端：`npm run typecheck` 通过；酷狗、"我喜欢"、QQ、凭据、副本校验的测试 188 通过，1 条失败是既有的（在 `master` 上同样失败，缺一个依赖桩），1 条因为需要安装包而跳过；14 个 QQ 脚本全过；`npm run build:main` 成功。
- 桌面端分支在一个临时的干净克隆里 `npm ci`、构建主进程和渲染进程都成功，`kugoumusicapi` 不再被安装。

**实测**
- 签名和 RSA：审阅者用桌面端装着的那个包独立对了 7514 组，零差异；12 个接口的请求在 78 种情形下与手机端手抄版、与"包加桌面端请求函数"逐项相同（分歧表列的除外）。
- 酷狗实测脚本（不登录）：推荐歌单、排行榜列表、排行榜歌曲、歌单歌曲、电台列表、电台歌曲、每日风格推荐、每日推荐，8 个接口在系统 Node 26 和 Electron 的 Node 22 下全部通过。
- 手机端模拟器（最终提交）：酷狗页不登录显示推荐歌单和榜单，歌单详情和 TOP500 正常；QQ 首页和"喜欢的音乐"（1045 首）正常；断网时歌单页显示应用自己的"加载失败，点击尝试重新加载"。

**没验证的**
- 酷狗登录、用户资料、我的歌单：这台机器上没有酷狗的登录状态，需要用酷狗 App 扫码。手机端登录现在用 BigInt 算 RSA，桌面端登录二维码的图片换了画法，这两处都只有单元测试。
- 桌面端应用没有用这两个阶段的代码启动过（正确的打包会替换用户日常在用的应用）。
- 在应用里点"喜欢"（会写入账号）。

**留到后面的**
- 两端账号流程的差异（登录是否成功的判断、保存的 cookie、设备标识是否保存、昵称和头像）仍然各自一套。
- 整体审阅对第四阶段的建议：先定统一的错误模型（带种类和状态码的错误，提示文字由宿主给）；把"带超时的请求"提成共享库里的一个函数（现在 QQ 和酷狗里有约九份手写的）；cookie 的解析和合并提成一处；加密单独成目录；`types.ts` 按平台拆开；先写 README 里的宿主适配表；动网易云代码之前先用测试把手机端现在给用户看的错误文字固定下来。

### 合并与补做的验收（2026-12-12，用户决定：本地合并，检查都做）

- **合并。** 手机端分支挪到最新 `master` 之上后快进合并，`master` @ `91e2f34`（之后是文档提交）；桌面端快进合并，`master` @ `84872421`。合并后的结果上各自的检查都通过，功能分支已删除。桌面端未提交的 `ModernBar.vue` 没有动。
- **"我喜欢"写入测试：通过。** 完全走共享库的"我喜欢"服务（`add`、`remove` 自己构造请求），真实账号，Electron 的 Node：QQ 1045 → 加一首 → 1046 → 移除 → 1045，列表与之前完全相同；网易云 1761 → 1762 → 1761，同样完全相同。网易云的依赖按桌面端接线的方式接到那个 npm 包上。
- **桌面端应用：通过，另发现一个既有问题。** 在 `master` 上打包（包里没有 `kugoumusicapi`，有网易云的包，`licenses/` 里有酷狗的许可声明），启动无报错。通过本机调试端口检查：酷狗推荐页的精选歌单和 TOP500 正常；酷狗登录对话框里二维码正常生成；QQ 推荐页正常。检查完已关闭这个实例。`build/linux-unpacked` 现在是新代码的构建（含用户未提交的 `ModernBar.vue`）。
  - **既有问题，不是这次引入的：桌面端打开酷狗的推荐歌单，详情页显示"加载失败"。** 用备份的旧构建做同样的操作也是失败（旧的歌单 id 是裸数字，被当成分享码）。新构建里 id 换成了带 `global_collection_id` 的地址（分歧表第 9 条），渲染进程里旧的歌单加载代码认得这种地址，但它自己的请求仍然失败。手机端这个页面走的是共享库的 `playlistTracks`，是好的（实测脚本也证实这个接口可用）。要修就让桌面端的酷狗歌单详情也走共享库的 `playlistTracks`，这是桌面端的一处功能改动，等用户决定。
- **仍未验证：酷狗登录。** 二维码能生成，扫码之后的流程（手机端用 BigInt 算 RSA 取用户资料）没有真实账号走过。
