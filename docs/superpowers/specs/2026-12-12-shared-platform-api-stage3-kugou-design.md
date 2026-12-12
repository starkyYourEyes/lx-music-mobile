# 共享平台接口库 · 第三阶段（酷狗）：短设计

日期：2026-12-12
上位设计：`2026-12-11-shared-platform-api-design.md`。

## 1. 现状（逐个接口对比过）

- 桌面端 `src/main/modules/kugouMusic/`：`api.ts` 从固定版本的 npm 包 `kugoumusicapi`（v1.6.2，commit `2934a32`）里逐个加载 12 个接口定义；`request.ts` 是自己写的请求函数，只借用包里的签名函数和配置；另有 `recommend.ts`、`userPlaylists.ts`、`account.ts`、`index.ts`。
- 手机端 `src/core/platform/kugou/`：`api.ts` 是照着那个包手抄的 12 个接口加自己的签名，用户信息接口的 RSA 走原生模块；另有 `recommend.ts`、`userPlaylists.ts`。设备标识在 `credentials.ts`。

对比结论：
- 应用实际发出的请求，两端**只有一处不同**：手机端每个请求都带 `Content-Type: application/json`，桌面端只在有请求体时带。其余地址、参数、请求头、签名逐项相同。
- 安卓签名两端等价。网页签名（只用于两个登录接口）的排序和对象序列化写法不同，对现在的登录参数结果相同。
- RSA 可以用 BigInt 写成纯 TypeScript，输出和包里的逐字节相同。所以这一阶段不需要给 runtime 加方法。
- `userPlaylists.ts` 两端完全相同。`recommend.ts` 的差异都是手机端后加的修正。
- 没有任何一步需要 Node 的接口。

## 2. 搬什么

**进共享库 `src/kugou/`**：
- `sign.ts`：安卓签名、网页签名、`signParamsKey`、用户信息接口的 RSA（BigInt）。
- `device.ts`：设备标识的计算公式（guid → mid、dev）。随机数用 runtime 已有的 `randomInt` 生成。存不存、存在哪由两端决定。
- `api.ts`：请求内核加 12 个网络接口（`loginQrKey`、`loginQrCheck`、`userInfo`、`userPlaylist`、`topPlaylist`、`rankList`、`rankAudio`、`recommendSongs`、`everydayStyleRecommend`、`fmRecommend`、`fmSongs`、`playlistTracks`），以及拼登录二维码地址的函数。
- `account.ts`：只含解析：取响应里的数据段、解析用户资料、二维码状态码的含义、哪些状态码和错误码表示登录失效。
- `recommend.ts`、`userPlaylists.ts`。
- `LICENSE-kugou.md`（或写进 README）：接口定义来自 MakcRe/KuGouMusicApi（MIT）。同步脚本只收 `.ts`，所以许可说明放在 `src/` 之外。

**留在两端的**：
- 桌面端：`account.ts` 里的登录流程（二维码会话、保存和回滚、取消、退出）、`index.ts`、二维码图片。
- 手机端：`index.ts` 里的接线和登录流程、`session.ts`、`credentials.ts` 里的存储、二维码图片。

**桌面端退掉 `kugoumusicapi`**：`package.json` 和锁文件、webpack 的 external、打包清单里的那一项、延迟加载代码，以及只为这个包存在的测试（`kugou-package-files`、`performance/kugou-lazy-sdk`、`kugou-main-bundle` 删除；`kugou-packaged-app`、`kugou-api-adapter`、`kugou-user-playlists` 改写相关部分）。桌面端的登录二维码图片原来由这个包画，改成直接用 `qrcode`（它已经装着，是间接依赖），在 `package.json` 里声明为直接依赖。

## 3. 分歧表（"定为"是我定的）

| # | 位置 | 两端的差别 | 定为 |
|---|---|---|---|
| 1 | 请求内核 | 手机端每个请求都带 `Content-Type: application/json`；桌面端（和那个包）只在有请求体时带 | 只在有请求体时带。手机端的变化：4 个 GET 接口（排行榜列表、歌单歌曲、两个登录接口）不再带这个头。用实测脚本验证前两个 |
| 2 | 网页签名 | 包里是把"键=值"字符串排序、对象值按模板字符串转；手机端是按键排序、对象值转 JSON。对现在的登录参数结果相同 | 照包里的写法。现在看不出变化 |
| 3 | 请求内核 | HTTP 状态不是 2xx 时：桌面端照常返回状态码，调用方把 401/403 判为登录失效；手机端直接抛"请求失败"，所以 401/403 永远不会被判为登录失效 | 用桌面端写法。手机端的变化：酷狗返回 401/403 时会按登录失效处理 |
| 4 | 请求内核 | 响应不是 JSON 时：桌面端把原文当作响应体返回；手机端抛错 | 用桌面端写法 |
| 5 | 请求内核 | 桌面端拒绝非 HTTPS 地址、不跟随重定向；手机端没有这两项（地址都是写死的 https） | 用桌面端写法 |
| 6 | 请求内核 | 桌面端没有超时，请求挂住就一直等；手机端靠网络层的 18 秒超时 | 共享库自己加 15 秒超时（定时器可注入，和 QQ 的做法一样）。桌面端的变化：酷狗请求最多等 15 秒 |
| 7 | 请求内核 | 桌面端把 Set-Cookie 解析出来一并返回（登录时合并进保存的 cookie）；手机端不返回 | 共享库解析并返回。怎么用由两端决定，两端现有的做法不变 |
| 8 | 接口参数 | 包里的接口定义允许调用方改很多参数；手机端写死。两端实际调用发出的请求相同 | 用手机端写死的形式，只保留两端实际会传的参数 |
| 9 | `recommend` | 手机端多出：从 `relate_goods` 读 320k 和无损的大小；被屏蔽歌曲的 id 和歌名；时长取 `timelen`；专辑名、专辑 id、封面；歌单 id 用 `id_<数字>` 或带 `global_collection_id` 的地址（桌面端用裸数字，会被当成分享码）；公共歌单和排行榜的两个函数 | 都用手机端写法，手机端是后修的一边。桌面端的变化：推荐歌单的 id 格式变了，被屏蔽歌曲的显示变了，歌曲多了专辑信息 |
| 10 | `recommend` | 一行歌曲取不到任何 id 时：手机端抛错，整张列表失败；桌面端生成一个空 id | 用手机端写法。如果以后发现整张列表因此失败，再改成跳过那一行 |
| 11 | 登录失效的错误信息 | 桌面端是固定字符串 `KUGOU_AUTH_REQUIRED`，渲染进程靠它识别；手机端是中文提示 | 错误类统一，错误信息由创建服务时的可选参数决定，默认 `KUGOU_AUTH_REQUIRED`；手机端传自己的中文提示。两端行为不变 |
| 12 | RSA | 桌面端用包里的（node-forge），手机端用原生模块 | 共享库用 BigInt 实现，测试里和 Node 的无填充 RSA 对比。手机端的原生方法不再被调用，先留着 |
| 13 | 登录二维码地址 | 桌面端拼地址时不对 key 做编码，手机端做 | 做编码 |

**这一阶段不统一、保持两端现状的**（都属于账号流程，而且这台机器上没有酷狗登录，没法实测）：
- 登录是否成功的判断：桌面端较宽（资料里没有用户 id 时退回用二维码返回的 id，不检查状态码）；手机端较严（状态码必须是 1，id 必须一致）。
- 保存的 cookie：桌面端合并 Set-Cookie；手机端只存 `userid` 和 `token`。
- 设备标识：手机端加密保存，桌面端每次启动重新生成（所以桌面端重启后发出的 `mid`、`dev` 和登录时用的不一样）。

## 4. 做的顺序

1. 共享库：`sign`、`device`、`api`、`account`、`recommend`、`userPlaylists` 和测试。签名和 RSA 的期望值用桌面端装着的那个包离线算出来，写成固定的测试数据。
2. 共享库：酷狗实测脚本。不登录也能调的接口（推荐歌单、排行榜列表、排行榜歌曲、歌单歌曲、电台）默认跑；需要登录的接口只在提供了 cookie 文件时跑。
3. 手机端改用副本。
4. 桌面端改用副本，退掉 `kugoumusicapi`。
5. 验收：自动检查；实测脚本（不登录的部分）；手机端模拟器和桌面端上酷狗不登录就能看的页面。登录、用户资料、我的歌单需要真实的酷狗账号扫码，问用户。

## 5. 不做

- 酷狗的"我喜欢"同步。
- 统一两端的登录判断、cookie 保存方式和设备标识的保存。
- 删除手机端原生的 `kugouRsa`。
