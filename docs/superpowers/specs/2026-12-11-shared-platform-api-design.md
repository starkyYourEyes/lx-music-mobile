# 两端共用的平台接口库：设计说明

日期：2026-12-11
涉及：新建的共享仓库 `~/projects/lx-platform-api`、手机端（本仓库）、桌面端（`~/projects/lx-music-desktop`）。

## 1. 目的

网易云、QQ 音乐、酷狗的账号类接口（登录后的推荐、歌单、"我喜欢"等）现在在两端各有一份，来源也不一样。
同一个接口坏了要修两次，而且经常只修了一边。

这次把这些接口代码收拢到一个地方：改一次，两端都用上；接口失效能尽早发现。

接口失效本身挡不住（那是平台改的）。能做到的是三件事：尽早发现、只改一处、尽快发版。

## 2. 目标、不做、失败标准

**目标**
- 三家平台的接口代码只有一份原件，放在独立仓库 `lx-platform-api`。
- 两端各用一份由脚本同步进来的副本。副本被手改、或同步了一半，测试会报错。
- 每个阶段把两端现有的分歧逐条列出来，逐条定下以哪边为准。
- 每家平台有一个实测脚本，用真实账号把只读接口跑一遍，检查返回结构。
- 分阶段做：QQ →"我喜欢"同步 → 酷狗 → 网易云。每个阶段做完都能单独发版。

**不做**
- 旧的 `musicSdk`（搜索、排行榜、歌词、评论，以及 kw、mg 等音源）。保持原样。
- 登录界面和登录流程（桌面端的浏览器登录窗口、两端的二维码界面）、账号凭据的存储、账号会话管理、桌面端的 IPC、缓存、界面。这些留在各端。
- 把共享仓库发布到 npm 或推到 GitHub。以后要不要推由用户决定。
- 定时自动实测和失效告警。先做成手动运行的脚本。
- 把两个项目合并成一个仓库。
- 新功能、新接口。

**失败标准**（出现任何一条就算没做好）
- 共享库里出现对 Electron、React Native、Node 内置模块或两端全局类型 `LX.*` 的依赖。
- 有人在两端的副本里直接改代码而测试没拦住。
- 搬迁过程中悄悄改了行为。每一处行为变化都必须出现在本文档或对应阶段文档的分歧表里。
- 日志或实测脚本打印了 cookie、token，或带凭据的 URL。
- 任何一端在没有共享仓库的机器上，从干净的克隆无法构建或无法跑测试。

## 3. 现状

| | 桌面端 | 手机端 |
|---|---|---|
| 网易云 | npm 包 `@neteasecloudmusicapienhanced/api` 4.33.0，按接口逐个加载（`src/main/modules/netease/api.ts`） | 自己写的 weapi/eapi，`src/core/netease/index.ts`（1145 行） |
| 酷狗 | npm 包 `kugoumusicapi`，固定在一个 commit（`src/main/modules/kugouMusic/api.ts`） | 照着这个包手抄的 12 个接口，`src/core/platform/kugou/api.ts` |
| QQ | 自己写的，`src/main/modules/qqMusic/` | 从桌面端抄过来的，`src/core/platform/qq/` |
| "我喜欢"同步 | `src/main/modules/platformLiked/` | `src/core/platform/liked/` |

两个 npm 包依赖 Node 的 `crypto`、`fs` 以及 axios、express，在手机端（React Native + Hermes）跑不了。所以"两端都用下载的包"走不通，只能是两端都用自己的代码。

QQ 的 10 个接口文件两端对照：`credential`、`feedback`、`dailyRecommend` 完全相同；`request`、`auth`、`song`、`homeRecommend`、`likedSongs`、`playlistDetail`、`userPlaylists` 有 4 到 30 行差异。（`userPlaylists` 写这份文档时还相同，2026-12-11 晚手机端的 `0e152ed` 改了它，见分歧表第 9 条。）差异是双向的，见 §7.1 的分歧表。

## 4. 约束

- 共享库的代码要同时跑在 Electron 主进程（Node）和 React Native 0.73（Hermes）上。只能用两边都有的东西：ES2020 语法、`fetch`、`URL`、`AbortController`、`setTimeout`。不能用 `Buffer`、`process`、`node:*`、`crypto.subtle`。
- 共享库的代码要能在四套配置下通过：共享仓库自己的严格 `tsc`、桌面端的 ts-loader（会做类型检查）、手机端的 `npx tsc --noEmit`（目前是通过的）、手机端的 Babel（只去掉类型）。
- 第一阶段不给任何一端新增运行时 npm 依赖。
- Claude 不推代码。两端仓库必须各自完整，不依赖共享仓库是否在线、是否已推送。
- 执行者（Codex 或子代理）在各自的 worktree 里干活，只能写自己的工作区。所以"改共享仓库"和"改某一端"是分开的任务。
- 实测脚本用真实账号：不打印 cookie 和 token，账号 id 只显示后 4 位；默认只调用只读接口；要写入用户账号（加减"我喜欢"）前先得到用户同意。
- 桌面端工作区里有用户未提交的改动（`src/renderer/components/layout/PlayBar/ModernBar.vue`），不要碰。

## 5. 考虑过的做法

**范围**（用户已选"两端共用一套"）
- 只整理手机端：改动小，但两端仍是两份代码，接口失效还是要修两次。没选。
- 两端共用一套：工作量大，要动桌面端，但修一次两边生效。**选这个。**

**共享代码怎么进到两个项目里**（用户已选 C）
- A. 独立仓库，两端当 npm 依赖按 commit 引用。版本清楚，回退只改一行。但每次改动都要先推到 GitHub 两端才能装上，而 Claude 不推代码；桌面端打包配置也要改（ts-loader 不编译 `node_modules` 里的 TS）。
- B. git submodule。代码直接在两端目录里。但 worktree 不会自动带上 submodule，这里的执行者都在 worktree 里干活，容易踩坑。
- C. 独立仓库为准，脚本把副本同步进两端，加校验。两端仓库各自完整，打包、worktree、发版流程都不用动。代价是代码在 git 里仍有两份，一致性靠校验保证。**选这个。** 以后想换成 A 很便宜：共享仓库是同一个，只是换一种送达方式。
- 合并成一个仓库：两个项目是各自上游的分叉，历史和发版流程都独立。没考虑。

## 6. 设计

### 6.1 目录

```
~/projects/lx-platform-api/            原件（独立的本地 git 仓库）
  src/
    runtime.ts      两端注入的加密和随机数（§6.3）
    types.ts        共享库对外的类型（§6.4）
    utils.ts        formatPlayTime、sizeFormate
    qq/             第一阶段
    liked/          第二阶段
    kugou/          第三阶段
    netease/        第四阶段
  test/             共享库自己的测试
  probe/            实测脚本（§6.7）
  scripts/sync.mjs  同步脚本（§6.5）

lx-music-mobile/src/shared/platform-api/     副本 + manifest.json，提交进手机端仓库
lx-music-desktop/src/common/platform-api/    副本 + manifest.json，提交进桌面端仓库
```

共享仓库用和两端相同的提交身份，本地提交，不推送。

### 6.2 什么进共享库

进：某个平台接口的"怎么请求、怎么签名、怎么解析返回"。也就是请求地址和参数、签名算法、请求头、把返回整理成两端用的数据结构、对风控和残缺返回的处理。

不进：凭据从哪来、存在哪；登录窗口；账号切换；缓存；界面；桌面端 IPC。共享库通过参数拿到 cookie（现有写法 `getCookie: () => string` 保持不变）。

判断标准：换一个平台账号实现不需要改的、但平台改了接口就得改的，进共享库。

### 6.3 两端注入的东西

**加密和随机数**：共享库不自带实现，由两端在启动时注入一次。

```ts
// src/runtime.ts
export interface PlatformRuntime {
  md5: (text: string) => string        // UTF-8 文本的小写十六进制 md5
  sha256Hex: (text: string) => string
  randomInt: (max: number) => number   // [0, max) 的整数
}
export const configurePlatformRuntime: (runtime: PlatformRuntime) => void
```

共享库内部通过 `runtime.ts` 取这些函数；没注入就调用会抛出一条说明原因的错误。
桌面端用 `node:crypto` 实现，手机端用现有的 `src/core/platform/crypto.ts`。
两端各自在创建平台服务的那个模块里先注入（桌面端 `src/main/modules/qqMusic/index.ts` 之前，手机端 `src/core/platform/index.ts` 之前）。签名只在发请求时才调用，所以模块加载时注入足够早。

第一阶段只有 `qq/request.ts` 用到它们。后面的阶段需要随机 UUID、AES、RSA 时，在这个接口上加方法。

**网络请求**：保持现有写法，每个服务创建时可以传 `fetchImpl`，不传就用全局的 `fetch`。桌面端现在不传，保持不变；手机端传 `platformFetch`。

**定时器**：保持桌面端现有写法，`setTimeoutImpl`、`clearTimeoutImpl` 是可选参数，默认用全局的。测试靠它们控制超时。

### 6.4 类型

共享库在 `src/types.ts` 里定义并导出自己用到的类型，代码里不出现 `LX.`。

两端的处理：
- `LX.QQMusic.*`、`LX.PlatformPlaylistSummary`、`LX.PlatformPlaylistKind` 这些只为平台接口存在的类型，两端的声明改成指向共享库的类型，只留一处定义。
- `LX.Music.MusicInfo` 一族是两端各自的核心类型，不动。共享库声明一个结构相容的版本。相容性由桌面端构建时的类型检查和手机端的 `npx tsc --noEmit` 保证（手机端的 lint 不做类型检查，而且会忽略副本目录）。

### 6.5 同步和校验

`scripts/sync.mjs <目标目录>` 做这些事：
1. 共享仓库有未提交的改动就拒绝执行。加 `--allow-dirty` 可以强制执行，这时 manifest 里记 `"dirty": true`。
2. 清空目标目录，把 `src/` 下的文件复制过去。每个文件开头加一行注释：`// 由 lx-platform-api 同步生成，请勿手改。到 lx-platform-api 仓库修改后运行 npm run sync。`
3. 在目标目录写 `manifest.json`：共享仓库的 commit、`dirty` 标记、每个文件写入后内容的 sha256。

`scripts/sync.mjs --check <目标目录>`：不写文件，只比较目标目录和"现在同步会写出的内容"，有差异就列出来并以非零状态退出。用来发现"共享仓库改了但没同步"。

共享仓库的 `package.json` 提供 `sync:mobile`、`sync:desktop`、`sync`（两端都同步）、`status`（列出每端副本对应的 commit，以及是否落后于共享仓库当前提交）。默认按相邻目录找两端仓库，可以用参数指定别的路径（给 worktree 用）。

**两端各加一个校验测试**，放进各自平时会跑的测试里：读 `manifest.json`，重新计算目录下每个文件的 sha256。文件多了、少了、内容对不上，或 `dirty` 为 true，都失败，并在失败信息里写明该去哪改、怎么同步。这个测试不需要共享仓库在场。

两端的 ESLint 忽略副本目录。

### 6.6 共享仓库自己的检查

`npm test` 依次跑：
- 严格模式的 `tsc --noEmit`。
- 单元测试（`node --test`，用 `tsx` 加载 TS）。测试里注入 `node:crypto` 实现的 runtime 和假的 `fetchImpl`。
- 纯净检查：扫描 `src/`，出现 `node:`、`require(`、`Buffer`、`process.`、全局的 `crypto.`、`LX.`、`react-native`、`electron` 中任何一个就失败。（Hermes 上没有全局的 `crypto`，桌面端的 `auth.ts` 现在就在直接用它。）

开发依赖只有 `typescript`、`tsx`、`@types/node`。没有运行时依赖。

### 6.7 实测脚本

`probe/` 下每家平台一个脚本，例如 `npm run probe:qq`。

- cookie 从环境变量指定的文件读取，文件放在仓库之外。脚本不打印 cookie、token、带凭据的 URL；账号 id 只显示后 4 位。
- 依次调用这家平台的只读接口，检查整理后的返回结构（比如列表非空、每首歌有 id 和名字）。
- 输出一张"接口 → 通过/失败 + 条数"的表。有失败就以非零状态退出。
- 默认不调用会写入账号的接口，也不调用会刷新凭据的接口（刷新可能让桌面端存着的凭据失效）。

怎么从桌面端的凭据库里取出 cookie 写成文件，是这台机器特有的步骤（Electron + kwallet），写成说明放在 `probe/` 里，不进自动测试。

## 7. 分阶段

### 7.1 第一阶段：QQ

**搬进共享库的文件**（10 个）：`request`、`auth`、`credential`、`song`、`dailyRecommend`、`homeRecommend`、`playlistDetail`、`userPlaylists`、`feedback`、`likedSongs`，放到 `src/qq/`。`song.ts` 用到的 `formatPlayTime`、`sizeFormate` 两端实现完全相同，复制进 `src/utils.ts`。

**留在两端的**：
- 桌面端：`qqMusic/index.ts`、`login.ts`、`browserAuth.ts`。
- 手机端：`core/platform/index.ts`、`credentials.ts`、`session.ts`、`http.ts`、`crypto.ts`、`catalog.ts`。

**分歧表**（"以谁为准"都是我定的，请用户过目）

| # | 文件 | 两端的差别 | 定为 |
|---|---|---|---|
| 1 | `request` | 桌面端用 `node:crypto`，手机端用 `../crypto` | 改用 §6.3 的注入 |
| 2 | `song` | 手机端对文件大小和时长多包了一层 `Number()` | 用手机端写法。对数字输入没有区别 |
| 3 | `song`、`homeRecommend` | 桌面端在超时保护范围内读完响应体（`await response.json()` 后再返回）；手机端直接返回未读完的 Promise，超时管不到读取阶段 | 用桌面端写法。手机端这两处是漏修 |
| 4 | `likedSongs` | 桌面端的定时器可注入，手机端写死 | 用桌面端写法 |
| 5 | `likedSongs` | 拉"我喜欢"遇到空页时两端各写了一版判断，见下 | 合并成一条规则，见下 |
| 6 | `playlistDetail` | 手机端按每页 200 首分页请求，总数取接口返回的歌单歌曲数；桌面端一次请求、不带分页参数，总数取返回的条数 | 分页大小做成创建服务时的可选参数：手机端传 200，桌面端不传，两端行为都不变 |
| 7 | 请求头 | 手机端在 `platformFetch` 里给所有 `*.y.qq.com` 的请求补上桌面版 QQ 音乐的 User-Agent、Referer、Origin（请求自己带了就不覆盖）。桌面端不带 User-Agent；Origin 只有 3 处带（`credential`、`likedSongs`、`feedback` 的 musicu 请求），另外 6 处不带 | 请求头是接口知识，进共享库。以手机端实际发出的为准：所有 `*.y.qq.com` 请求都带这三个头，请求自己带了就不覆盖。手机端发出的请求不变；桌面端会多出 User-Agent，并在那 6 处多出 Origin。所以**单独做、单独提交**，见下面的顺序 |
| 8 | `auth` | `getGuid` 和 `createQrSessionStore` 在两端的 `src/` 里都没人调用，只有桌面端的 `scripts/test-qq-music-auth.js` 在测 `createQrSessionStore`。两端的差别也只在这两个函数里（随机 UUID 的来源） | 不搬。随旧文件删掉，桌面端那个测试脚本里对应的用例一并删掉。`auth` 的其余部分两端相同，原样搬 |
| 9 | `userPlaylists` | 手机端只认 `http://`、`https://` 开头的歌单封面，其余当作没有封面（QQ 给"我喜欢"的封面是 `?n=1`，加载不出来，界面上是黑块）；桌面端原样保留。执行中发现，2026-12-12 补入 | 用手机端写法。手机端这是刚修的问题，桌面端是漏修。桌面端的变化：不是网络地址的封面从原样字符串变成空字符串 |

第 5 条，合并后的规则：
- 记下本次拉取中接口报过的歌曲总数（`total_song_num`，取最近一次大于 0 的值）。
- 拿到空页时：
  - 是第一页，本页 `hasmore` 不为 1，且没报过大于 0 的总数：这是真的空列表，正常结束。
  - 已报过总数，已取到的数量不少于总数，且本页 `hasmore` 不为 1：已经取全，正常结束。
  - 其余情况：重试这一页一次。重试后仍是空页就报"列表不完整"的错；重试拿到了歌就继续。
- 两端现有的测试用例都要搬进共享库。两端规则矛盾的两种情形按上面的规则重写用例：
  - 非第一页的空页，已取数量等于总数：正常结束（桌面端原来的行为）。
  - 非第一页的空页，从没报过总数：重试后报错（手机端原来的行为）。

宁可报错也不返回残缺列表：残缺列表会让同步把平台上还在的歌当成没了。

第 6 条附带一项检查：用实测脚本在一个超过 200 首的歌单上比较"歌单歌曲数"和桌面端那种不分页请求返回的条数。如果不分页会截断，把它作为桌面端的一个独立问题报给用户，不在这次搬迁里顺手改。

检查结果（2026-12-12）：不分页没有丢歌。1053 首的歌单逐页取和一次取得到的是同样的 1045 首；平台报的总数里有 8 项取不回可用的歌。

**做的顺序**
1. 建共享仓库，搬入 10 个文件和工具函数，按分歧表第 1–6 条和第 8 条整理，搬入并合并两端的测试，写同步脚本和纯净检查。（第 9 条也在这一步。）
2. 同步进手机端：删掉 `src/core/platform/qq/` 下这 10 个文件，把引用改到 `@/shared/platform-api/qq/…`，注入 runtime，加校验测试，改测试里的路径。
3. 同步进桌面端：删掉 `src/main/modules/qqMusic/` 下这 10 个文件，把引用改到 `@common/platform-api/qq/…`（`qqMusic/index.ts`、`browserAuth.ts`、`src/main/services/musicUrlAuthorization.ts`），注入 runtime，加校验测试，改测试里加载这些文件的路径（`scripts/test-qq-music-*.js`，以及 `build-config/` 下通过 `scripts/test-utils/load-ts-module.js` 加载它们的测试，包括 `platform-liked-services.test.js`）。
4. 写 QQ 的实测脚本并跑通。
5. 两端验收（见 §9）。
6. 做分歧表第 7 条（请求头进共享库，手机端 `platformFetch` 去掉 QQ 的那段），同步两端，再跑一遍实测和两端验收。这一步在三个仓库里都是单独的提交，出问题可以单独回退。

**测试怎么搬**
- 只测这 10 个文件本身的用例，搬进共享库，两端的用例合并取并集。原处删除。
  - 手机端：`test/core/platform/phase2.test.cjs`、`likedQQ.test.cjs` 里针对这些文件的部分。
  - 桌面端：`scripts/test-qq-music-{auth,credential,daily-30,feedback,home-recommend,playlist-detail,song}.js`、`build-config/qq-user-playlists.test.js`、`build-config/qq-music-request-timeout.test.js` 里针对这些文件的部分。
- 测两端自己接线的用例（账号、IPC、登录、界面、"我喜欢"同步）留在原处，只把加载路径改到副本目录。

### 7.2 后面的阶段

每个阶段开始前写一份自己的短设计（要搬的文件、分歧表、做的顺序），因为细节取决于前一阶段学到的东西。这里只定方向和顺序。

- **第二阶段："我喜欢"同步。** 搬 `liked/` 下的 `keys`、`types`、`qq`、`netease`、`sync`。这部分已经是依赖注入的写法，不依赖网易云接口先搬完。两端差异比 QQ 大（`sync` 差 83 行，`netease` 差 53 行）。
- **第三阶段：酷狗。** 12 个接口和签名在共享库里写一份，以手机端的手抄版为底。runtime 按需加 RSA、AES。桌面端退掉 `kugoumusicapi` 依赖，以及围绕它的延迟加载和打包测试。那个包固定的 commit 记在文档里，接口失效时拿上游的新版本对照。
- **第四阶段：网易云。** weapi/eapi 请求内核加上两端实际用到的二十来个接口。手机端的 `core/netease/index.ts` 拆成"接口和解析"（进共享库）与"账号和会话"（留在手机端）。桌面端退掉 `@neteasecloudmusicapienhanced/api`。这家风控最严（设备 cookie、csrf），所以放最后，并且先写实测脚本再动代码。

## 8. 谁定的

**用户定的**
- 两端共用一套实现。
- 从 QQ 开始，分阶段做。
- 用做法 C：独立仓库为准，脚本同步副本进两端，加校验。

**我定的**（没问过用户，有异议请指出）
- 共享仓库叫 `lx-platform-api`，放在 `~/projects/` 下，只在本地提交，不推送。
- 副本目录：手机端 `src/shared/platform-api/`，桌面端 `src/common/platform-api/`。
- 加密和随机数用一次性注入（§6.3），不给共享库加依赖。
- 共享库自己定义类型，不用 `LX.*`（§6.4）。
- 副本文件开头加"请勿手改"的注释，用 manifest 加测试做校验，ESLint 忽略副本目录。
- 分歧表里每一条"定为"。其中第 5 条（空页规则）会改变两端的行为，第 7 条会改变桌面端发出的请求头（多出 User-Agent，6 处多出 Origin），第 8 条删掉两个没人调用的函数，第 9 条让桌面端把不是网络地址的歌单封面当作没有封面。
- 实测脚本默认不调用写入接口和刷新凭据的接口。
- 后三个阶段的顺序，以及每个阶段开始前再写短设计。
- 旧 `musicSdk` 不在范围内。

## 9. 第一阶段验收

- 共享仓库 `npm test` 全过（类型检查、单元测试、纯净检查）。
- 两端的校验测试通过；`npm run status` 显示两端副本都对应共享仓库当前提交。
- 手机端 `npm run test:logic`、`npx tsc --noEmit` 和 lint 通过。桌面端与 QQ、"我喜欢"相关的测试脚本通过，主进程能构建。
- QQ 实测脚本用真实账号全部通过。
- 手机端在模拟器上：QQ 登录状态保持，首页推荐、每日推荐、歌单详情翻页、"我喜欢"页面都正常。
- 桌面端运行起来做同样的检查。
- 加减"我喜欢"会写入用户账号，验收前先问用户；同意后按"先确认测试歌曲不在列表里，加上，再移除，核对数量回到原值"的办法做。
- 第 7 条（请求头）做完后，以上各项再过一遍。

## 10. 留给实现者决定的

- 共享库内部怎么组织 `runtime.ts`（比如用 getter 还是函数），只要没注入时报错清楚。
- 同步脚本的参数细节和输出格式。
- 两端哪些旧测试整段搬走、哪些只改路径，按 §7.1 的原则逐个判断。
- 桌面端把校验测试挂进哪个现有的测试脚本。
- 实测脚本检查每个接口返回结构的具体断言。
- 两端 `LX.*` 类型改成指向共享库类型的具体写法。
