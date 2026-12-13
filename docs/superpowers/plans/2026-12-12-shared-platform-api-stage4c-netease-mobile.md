# 共享平台接口库 · 第四阶段 4c（手机端改用共享库的网易云代码）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 手机端的网易云模块只剩编排和账号处理，请求和解析全部来自 `src/shared/platform-api/netease/`；用户看到的内容、提示文字、发给网易云的请求都不变。

**Architecture:** `src/core/netease/client.ts` 建共享库的请求客户端（设备值来自现有的安装标识，定时器用后台也能走的那个）。`index.ts` 的每个功能函数改成"接口函数 → 检查 → 解析函数 → 自己的编排"。模块边界上把共享库的错误换回普通错误，文字和现在相同。`helpers.js` 保持普通 JS，只留界面和应用自己的函数。

**Tech Stack:** TypeScript、React Native 0.73（Hermes）；测试是 `node --test` 加仓库自己的 TS 加载器。

**Spec:** `docs/superpowers/specs/2026-12-12-shared-platform-api-stage4-netease-design.md` §6（这一步的设计和会变的 5 条），§5.4（库里每个开关的默认值）。共享库的 README：`src/shared/platform-api/README.md`（副本里那份），其中的接口表、解析约定和宿主适配表是接线的依据。

**清单（按需读）：** `.superpowers/sdd/stage4b-analysis/requests.md` §1（手机端每一处请求，带行号）、§9（手机端的错误文字）；`parsers.md` §3（配对表）、§9（`helpers.js` 逐函数归类：哪些是网易云知识、哪些是界面逻辑）。

## Global Constraints

- **用户看得到的不变。** 每个导出函数对同样的响应返回和现在一样的结果、抛文字一样的错误。计划外的差别，停下来报告，不要自己选。
- **发给网易云的请求不变。** 每个请求用宿主适配表里"手机端"那一栏的函数和选项；`getNeteaseDailySongCategorySongs` 在没有种子或种子的 `songId` 为空时传 `undefined`；`getNeteaseSongDetail` 的 id 先用 `/^\d+$/` 过滤、每次不超过 1000 个。
- **解析函数的选项都用默认值**（默认值就是手机端现在的行为），格式用 `neteaseFormatCompact`，播放次数用 `@/utils` 的 `formatPlayCount`；`parseNeteaseHomePlaylistBlock` 的 `requireImage` 按现在各处的做法写明（普通首页版块 `true`，PC 定制 `false`）。
- 副本目录 `src/shared/platform-api/` 只能由同步脚本写，不能手改；需要副本变化时停下来报告。
- 不动 `src/utils/musicSdk/`、`src/utils/request.js`、`src/core/platform/`（引用路径的必要修改除外）、QQ 和酷狗的代码。
- `src/core/netease/helpers.js` 必须仍然是能在 Node 里直接 `require` 的普通 JS（`src/core/backup/fullHelpers.js` 和不少测试这样用它）。
- 模块对外抛出的仍然是普通 `Error`（或现有的 `TransientLoginStatusError`），`message` 和现在逐字相同。共享库的 `PlatformRequestError` 不出模块。
- 账号的保存、代数（generation）检查、登录失效的处理逻辑一行不改，只换它们调用的请求和解析。
- 不打印 cookie、token、带凭据的 URL、账号 id。不新增 npm 依赖。不提交、不推送。不运行任何 `pack`、`release`、`android` 构建脚本。

## 谁在哪干活

工作目录：`/home/zh/projects/lx-music-mobile-codex`（分支 `feat/shared-platform-api-netease`，由 Claude 从 `master` 建好并同步好副本）。实现：Codex（`gpt-6.3-astra`，xhigh）。审阅：Opus 5.5（xhigh）。提交和验收：Claude。验证命令：`npm run test:logic`、`npm run typecheck`、`npm run lint`。

## Review Focus

1. **悄悄改了输出或文字。** 每一步之后由 Claude 用改前录好的基准回放整个模块（28 个调用），必须逐字节相同；实现者自己靠固定文字的测试和现有测试。
2. **请求变了。** 接线时用错了函数或选项（比如把 `DEFAULT` 模式的私人 FM 发成带 `mode` 的、忘了种子为空时传 `undefined`）。
3. **账号逻辑被碰了。** 登录状态刷新、二维码登录、退出登录的先后顺序和代数检查。
4. **错误在边界上漏出去。** `PlatformRequestError` 被界面当成别的东西显示（比如 `String(error)` 多了前缀）。
5. **`helpers.js` 被别处依赖的名字删掉了。** 删之前查全仓库的引用（`src/` 和 `test/`）。

---

### Task 1: 固定现在的错误文字和关键行为

**Files:** Create `test/core/netease/errorTexts.test.cjs`；Modify `test/helpers/netease-module.cjs`（只加能力，不改现有行为）

在**现在的代码**上写测试并通过（这一步不改 `src/`）。用 `test/helpers/netease-module.cjs` 加载模块，`respond(url, options)` 返回假响应或抛错。

- [ ] **Step 1: 写测试**，每条断言抛出的 `message` 逐字等于现在的文字（名字照用）：
  - `请求超时：httpFetch 报 Aborted 时提示"请求超时"`、`连不上：报 Network request failed 时提示"无法连接到服务器"`（这两条现在的文字来自 `src/utils/request.js` 对错误的改写；测试里让假的 `httpFetch` 抛出改写后的错误，并在注释里写明来源行，Task 2 之后改成让假客户端抛对应种类的错误）。
  - `网易云返回错误码时显示它的文字`：对 `requests.md` §9 手机端清单里每个带 `assertOk` 的导出函数各一条：响应 `{ code: 500, message: '平台的文字' }` 时抛 `平台的文字`；响应 `{ code: 500 }` 时抛该处自己的那句（逐字照 §9：`Failed to load daily recommendations`、`Failed to load private FM`、`Failed to load daily song categories`、`Failed to load new songs`、`Failed to load charts`、`Failed to load song details`、`Failed to load playlist detail`、`Failed to sync like`、`Failed to remove songs from playlist`、`Failed to trash private FM song` 等，以源码为准）。
  - `文字依次取 message、msg、data.message、data.msg`（选一个函数验证四级）。
  - `没有 code 的响应不算错`（选两个读接口）；`从歌单移除：没有 code 的响应算失败`；`从歌单移除：512 时用重复两遍的 id 再发一次`。
  - `用户歌单的四句中文提示`：`网易云歌单读取失败`、`网易云歌单响应无效`、`网易云歌单缺少标识`、`账号已改变` 各自的触发条件（读 `index.ts` 第 346–374 行）。
  - `未登录时`：需要登录的函数抛 `Not logged in`（或源码里那句中文），逐个核对。
  - `登录状态确认失败的提示` 和 `登录已取消`（`loginStatus.test.cjs` 已有的不重复）。
  - `每日分类：被降级时退回保存标签再取`、`每日分类歌曲报 Daily song category returned demoted songs 的条件`。
- [ ] **Step 2: 跑 `npm run test:logic`，新测试全部通过**（它们描述的是现状；有不通过的说明测试写错了，改测试，不改 `src/`）

---

### Task 2: 请求改用共享库

**Files:**
- Create: `src/core/netease/client.ts`
- Modify: `src/core/netease/index.ts`、`src/core/netease/helpers.js`（删掉只有请求内核用的函数）、`test/helpers/netease-module.cjs`、`test/core/netease/*.test.cjs`、其他引用到被删名字的测试
- 解析这一步**不动**：`index.ts` 里读响应字段的代码、`helpers.js` 里的解析函数原样保留。

**Interfaces:**

```ts
// src/core/netease/client.ts
export const neteaseClient: NeteaseClient        // createNeteaseClient({ getDevice, timeoutMs: 15000, setTimeoutImpl, clearTimeoutImpl })
//   getDevice：deriveNeteaseDevice((await getDeviceProfile()).KUGOU_API_GUID)（与现在第 147–154、203–209 行的派生相同）
//   定时器：react-native-background-timer 的 setTimeout / clearTimeout（现在 src/utils/request.js 就用它）
export const callNetease: <T>(call: () => Promise<T>) => Promise<T>
//   把共享库的传输错误换回现在的文字：timeout → requestMsg.timeout，network → requestMsg.notConnectNetwork（src/utils/message.ts），抛普通 Error；其余原样抛
```

`index.ts` 里：
- 每个请求改成 `callNetease(() => 接口函数(neteaseClient, …, cookie))`，得到 `{ status, body, setCookie }`。原来 `requestWeapi` 等返回的是"正文加 `cookie` 字段"；现在需要 cookie 的地方（登录状态刷新、二维码轮询）用 `mergeSetCookie(原 cookie 或 '', response.setCookie)`，其余地方只用 `body`。
- `assertOk(body, 文字)` 改成本地的一层：调用 `assertNeteaseOk(body, 文字)`，捕获后 `throw new Error(error.message)`。"从歌单移除"用 `{ requireCode: true }`。
- `getResponseMessage`、`getResponseCookie`、设备值的派生、`cookieToObject` 等只为请求服务的本地函数删掉；`normalizeNeteaseCookie` 的两处用法改成 `serializeCookie(parseCookie(cookie))`（结果相同）。
- 二维码：`createNeteaseLoginQrKey`、`checkNeteaseLoginQr`、`parseNeteaseQrKey`、`parseNeteaseQrCheck`、`createNeteaseLoginQrUrl`；登录用的 cookie 取 `mergeSetCookie('', response.setCookie)`，为空时走现在"803 但没有 cookie"的那条路。二维码图片的绘制（`createLoginQrImage`）不动。
- `getMusicUrl` 和只有它用的东西删掉（没有调用方；删之前确认）。
- `helpers.js` 里删掉：`NETEASE_PC_EAPI_USER_AGENT`、cookie 的四个函数、`createNeteaseRequestCookie`、`createNeteaseEapiHeader`、`createNeteaseEapiCookie`、`createNeteasePcDeviceId`、两个二维码请求体函数、`createLoginQrUrl`。删之前在 `src/` 和 `test/` 里查引用；测试里针对它们的用例删掉（共享库已有对应测试），在报告里列成搬迁表。

测试加载器（`test/helpers/netease-module.cjs`）：模块现在引用副本里的多个文件。让加载器把 `@/shared/platform-api/…` 解析到副本的 TS 文件（用同一个 `load-ts-module.cjs` 递归加载，相对引用照常解析），只替换 `./client`：给一个假的 `neteaseClient`，它把每次调用转成现有的 `respond(url, options)` 形状（`url` 照三种模式各自的地址拼，`options.form` 是接口函数传来的数据，`options.headers.Cookie` 是传入的 cookie），再把 `respond` 的结果（`{ statusCode, body, headers }`）转成 `{ status, body, setCookie }`；`callNetease` 用真的。这样现有测试和 Task 1 的测试基本不用改。针对"请求 cookie 里补了哪些设备字段、csrf 放在哪"的用例（`requestCookie.test.cjs` 里的）删掉，它们现在属于共享库。

- [ ] **Step 1: 改测试加载器和 Task 1 里两条传输错误的用例（改成假客户端抛 `PlatformRequestError('timeout' / 'network')`），跑测试确认因为实现没改而失败**
- [ ] **Step 2: 实现**
- [ ] **Step 3: `npm run test:logic`、`npm run typecheck`、`npm run lint` 全部通过**

---

### Task 3: 解析改用共享库，清理 helpers.js 和类型

**Files:** Modify `src/core/netease/index.ts`、`src/core/netease/helpers.js`、`src/core/netease/types.d.ts`、`src/types/platformApiTypes.ts`、引用了被挪走名字的界面和 store 文件、相关测试

- `index.ts` 里读响应字段的代码全部换成共享库的解析函数（宿主适配表和 `parsers.md` §3 的配对表是对照）：歌曲、歌单、歌单详情（`parseNeteasePlaylistDetail`）、用户歌单的一页（`parseNeteaseUserPlaylistPage`，没有 id 的行和不是数组的情形照现在的两句中文报错）、首页版块、每日推荐、私人 FM、每日分类和种子、排行榜（`parseNeteaseToplist`）、账号（`normalizeNeteaseProfile`；登录状态的判断逻辑保持现在的写法，只把"读资料"换成解析函数——或用 `parseNeteaseLoginStatus` 的四种结果一一对应到现在的四条路，二选一，在报告里写明并用 `loginStatus.test.cjs` 证明等价）。
- 常量来自副本：版块代码、私人雷达和兜底雷达的 id、特殊歌单的集合、二维码状态码、每日分类的编码函数。
- `helpers.js` 删掉所有归类为"NetEase knowledge"和"LX convention shared"的函数（`parsers.md` §9），只留界面和应用自己的；"选中哪些标签"那一块留下，它内部用的 `categoryId:tagId` 这个键在文件里留一个不导出的一行函数。
- 界面和 store 文件里从 `@/core/netease/helpers` 引的被挪走的名字（`PRIVATE_RADAR_PLAYLIST_ID`、`shouldContinueLoginQrPolling`、`parseDailySongCategoryPlaylistId`、`getDailySongCategoryTagKey` 等）改成从副本引，名字按副本里的（`NETEASE_PRIVATE_RADAR_PLAYLIST_ID`、`shouldContinueNeteaseQrPolling` 等）。
- `types.d.ts`：`LX.Netease.*` 里和副本相同的类型改成引用副本的类型（各端独有的字段在这里扩展）；`src/types/platformApiTypes.ts` 里照 QQ 的写法加上防止别名退化成 `any` 的检查。
- 测试：`helpers.test.cjs` 里针对被挪走函数的用例删掉（共享库已有），列成搬迁表；留下的用例保持通过。

- [ ] **Step 1: 实现**（这一步是等价替换，靠现有测试、Task 1 的测试和类型检查把关）
- [ ] **Step 2: `npm run test:logic`、`npm run typecheck`、`npm run lint` 全部通过**
- [ ] **Step 3: 报告里给出：`index.ts` 里还剩哪些直接读响应字段的地方（预期：没有）；`helpers.js` 最终的导出清单；删掉的测试和它们在共享库里对应的测试**

---

### Task 4: 验收（Claude）

- [ ] 每个任务提交后：`npm run test:logic`、`npm run typecheck`、`npm run lint`；副本校验；**基准回放**（改前录的 28 个调用，输出逐字节相同）。
- [ ] 模拟器：构建并安装；未登录时网易云首页能加载（公开的推荐歌单、排行榜），日志里没有和这次改动有关的错误；给一次大请求的加密计时。
- [ ] 需要用户扫码的：登录后的首页推荐、每日推荐、歌单详情、"喜欢的音乐"；二维码登录本身（设计 §6.3 第 2 条）。

---

## 执行记录（2026-12-12，已合并到 master：`2527f05`）

手机端分支 `feat/shared-platform-api-netease`，`0758202..0fe5099`，12 个提交；期间共享库 `1e0c687..57dfa3a`（3 个提交）。实现：Codex（`gpt-6.3-astra`，xhigh）；审阅：Opus 5.5（xhigh）；提交和验收：Claude。

**结果**
- `npm run test:logic` 731 项全部通过，`typecheck`、`lint` 通过；副本与共享库 `57dfa3a` 一致（共享库 724 项测试全过，实测脚本 21 项在两种运行环境下通过）。
- **基准回放**：改之前先用未改动的源码在真实响应上跑了 28 个功能调用并存下输出；之后每个任务提交后都用同一份响应回放，输出每次都逐字节相同，发出的请求（模式、路径、数据）也相同。
- 审阅者自己做的新旧对比：62 个请求场景一致；约 1600 个构造的解析场景加约 1.4 万个随机场景里，只有下面"接受的差别"里的两种；19 个类型和原来的声明互相可赋值。
- 模拟器（Android 14，Hermes），未登录：首页约 2 秒现取现出（雷达歌单、风格推荐、相似歌曲、推荐歌单、榜单），歌单详情能打开，登录对话框能画出二维码并显示"等待扫码"；日志里没有报错。
- 加密耗时（模拟器）：1000 首歌的歌曲详情请求加密一次 23–26 毫秒，普通的 30 首一页约 1.5 毫秒。
- 手机端的网易云模块 1145 行 → 约 790 行，`helpers.js` 706 行 → 约 300 行，不再有直接读网易云响应字段的代码。

**还没验证的（需要你扫码）**
- 扫码登录本身（设计 §6.3 第 2 条：登录 cookie 现在只从响应头取）。
- 登录后的页面：首页推荐、每日推荐、每日分类、私人 FM、"我喜欢的音乐"、用户歌单。
- 从旧版本升级后登录状态是否保留。

**我定的事（按时间顺序）**
1. 同步共享库后，手机端有一个测试要补酷狗签名模块新增的两个依赖，我随同步一起改了。
2. 任务 1 审阅提的三处测试补充，放到任务 2 做完后由同一个 Codex 会话补，预期值对照未改动的旧模块核对。原因：当时 Codex 已经在同一个工作区做任务 2，而且正要改这个测试文件。
3. 删掉没有调用方的 `getMusicUrl`（Codex 因为任务 1 有测试在调它而保留了）。
4. 任务 3 发现共享库有两处和手机端旧代码不等价，我改了共享库而不是让手机端迁就：用户歌单认桌面端的字段别名改成开关，默认关；首页歌曲加上"收够就停"。第一处是我在 4b 自己定错的。
5. 接受两处差别并记入设计 §6.3：用户歌单的响应里有一行是 `null` 时，从程序内部报错变成提示"网易云歌单缺少标识"；歌单详情的响应里歌单 id 是空字符串时不再显示播放次数。两种响应在真实数据里都不会出现。
6. 任务 2、3 审阅提的测试缺口合成一轮补：回放看不到的东西（每个请求是否带上了登录信息、几种请求的细节、三处解析选项）都加了测试，并逐一用"故意改坏"验证过。
7. 整体审阅要求给加密计时。实测原来的纯 TypeScript AES 在模拟器上加密 1000 首歌的请求要约 125 毫秒，于是把共享库的 AES 改成查表法，降到约 24 毫秒；输出逐字节不变。
8. 整体审阅后的两处小问题（共享库 UTF-8 编码在 V8 上的一个罕见错误、客户端测试少两条断言）趁等你扫码的时间修掉了，单独复审通过。那个编码错误只在桌面端用的 V8 引擎上、输入是"被截断且末尾是半个表情符号的字符串"时出现，现在没有调用会产生这种输入。

**对比时看到、这次没动的现有行为**：见设计 §5.5。

**验收和合并（2026-12-12 晚）**

- 用户扫码四次（网易云两次、酷狗两次），结果见设计 §6.5。网易云的各项全部通过；"喜欢 / 取消喜欢"在用户同意后做了，平台上的列表 1761 → 1762 → 1761。
- 验收时发现两个手机端原有的酷狗登录问题（二维码扫不出来；扫码后必报"账号校验失败"），由 Codex 在同一条分支上修掉，Opus 审阅通过；审阅提的一个测试缺口也补了。提交：`fix(kugou): QR login no longer rejects every real account`、`fix(login): the KuGou QR code can be scanned`、`test(login): the QR dialogs show the generated image, not the View grid`。
- 修复后在模拟器上确认：应用里显示的酷狗二维码能直接解码，用户扫码登录成功，登录后的歌单（3 个）、歌单详情、每日推荐正常；备用的小方块画法在强制启用的临时构建里也能解码。
- 分支变基到 `master` 后快进合并，合并结果上 739 个测试、类型检查、lint、副本校验全部通过。

**这一轮我定的事**
9. 酷狗登录的校验规则改成和桌面端一样（资料里没有用户 id 就用扫码结果里的）。原来的规则在真实账号上不可能通过。
10. 我给 Codex 的第一份说明有错：让它在对话框里再生成一次二维码图片，而登录函数本来就返回了这张图。第二轮改成直接用已有的。
11. 我的等待脚本把应用的"失败"提示当成二维码过期而自动刷新了两次，掩盖了真正的错误，用户因此多扫了一次。脚本已改成只在"过期"时刷新。
12. 没做的验收项：轮询二维码时断网。
