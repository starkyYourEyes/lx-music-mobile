# 共享平台接口库 · 第四阶段 4a（网易云的加密和请求内核）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 共享库里有一套纯 TypeScript 的网易云请求内核（weapi、eapi、直连三种模式），用手机端现在的那套"身份"，并用只读实测脚本在真实账号上验证可用。这一步不碰两端。

**Architecture:** `src/crypto/` 放通用的 AES、RSA 和编码；`src/errors.ts` 是带种类的错误；`src/http.ts` 是带超时的请求；`src/netease/` 下 `crypto`（weapi/eapi 的参数加密）、`cookie`（解析、合并、各模式要带的字段）、`device`（由安装标识推出设备值的公式）、`request`（三种模式的客户端）。接口和解析留到 4b。

**Tech Stack:** TypeScript（含 BigInt），无运行时依赖；测试里用 `node:crypto` 和桌面端装着的那个 npm 包做对照。

**Spec:** `docs/superpowers/specs/2026-12-12-shared-platform-api-stage4-netease-design.md`（§2 做法、§3 用户的决定、§4 审阅后补充的做法），上位设计 `docs/superpowers/specs/2026-12-11-shared-platform-api-design.md`。共享库的工作流程见 `/home/zh/projects/lx-platform-api/README.md`。

## Global Constraints

- `lx-platform-api/src/` 的规则不变：只用 ES2020（含 BigInt）、`fetch`、`URL`、`AbortController`、定时器；不能用 `Buffer`、`TextEncoder`/`TextDecoder`、`btoa`/`atob`、`crypto.`、`console.`、`process.`、`node:`；只有相对引用，类型引用写 `import type`；纯净检查必须通过。
- 不给 runtime 加方法（现有 `md5`、`sha256Hex`、`randomInt`）。不新增任何 npm 依赖。
- 这一步不改 `src/qq/`、`src/liked/` 的行为；`src/kugou/sign.ts` 只允许改成引用通用的 RSA，输出必须逐字节不变（现有的固定测试数据不许改）。
- 不动两个应用仓库。
- 不打印 cookie、token、带凭据的 URL、账号 id。
- 不提交、不推送。
- 网易云的常量逐字照用手机端现在的值（来源见各任务）。身份以手机端为准（用户的决定）。

## 谁在哪干活

全部任务的工作目录：`/home/zh/projects/lx-platform-api`（`master`）。实现：Codex（`gpt-6.3-astra`，xhigh）。审阅：Opus 5.5（xhigh）。提交和验收：Claude。

## Review Focus

1. **加密结果差一个字节，接口就静默失败。** AES、RSA、weapi、eapi 都要和独立实现逐字节对照：`node:crypto`，以及桌面端装着的 `@neteasecloudmusicapienhanced/api` 的 `util/crypto.js`。
2. **编码边界。** 中文、表情、代理对、空串、刚好一个分组长度的明文（PKCS7 要多补一整组）。
3. **随机密钥永远是 16 个字符。** 手机端原来那个 7.4% 的问题不能以任何形式回来。
4. **错误里不能带凭据。** 网络失败、超时的错误不带地址、cookie、请求体。
5. **cookie 合并。** Set-Cookie 可能是数组，也可能是一个逗号拼起来的字符串（React Native）；`Expires` 里本身有逗号；`Max-Age=0` 或空值表示删除。

---

### Task 1: 通用的加密和编码（`src/crypto/`）

**Files:**
- Create: `src/crypto/encoding.ts`、`src/crypto/aes.ts`、`src/crypto/rsa.ts`
- Modify: `src/kugou/sign.ts`（RSA 改用 `crypto/rsa.ts`）、`README.md`（目录结构）
- Test: `test/crypto/{encoding,aes,rsa}.test.ts`

**Interfaces:**

```ts
// src/crypto/encoding.ts —— 字节一律用 number[]（0–255），不用 Uint8Array 之外的宿主类型也可以，但全库统一
export const utf8Encode: (text: string) => number[]          // 孤立代理按 U+FFFD 编码
export const utf8Decode: (bytes: readonly number[]) => string
export const base64Encode: (bytes: readonly number[]) => string   // 标准字母表，带 = 补位
export const base64Decode: (text: string) => number[]
export const hexEncode: (bytes: readonly number[]) => string      // 小写
export const hexDecode: (hex: string) => number[]
// src/crypto/aes.ts —— AES-128，PKCS7 补位
export const aes128CbcEncrypt: (data: readonly number[], key: readonly number[], iv: readonly number[]) => number[]
export const aes128EcbEncrypt: (data: readonly number[], key: readonly number[]) => number[]
//   key、iv 不是 16 字节时抛 Error('AES key must be 16 bytes') / Error('AES iv must be 16 bytes')
// src/crypto/rsa.ts —— 无填充 RSA：把 data 当作大端整数做 modPow，结果左侧补零到模长
export const rsaEncryptNoPadding: (data: readonly number[], modulusHex: string, exponent: number) => number[]
//   data 比模长更长时抛 Error('Data length exceeds key size')
```

- [ ] **Step 1: 写测试**（`node:crypto` 做对照）
  - `encoding`：`utf8Encode` 与 `Buffer.from(text, 'utf8')` 对以下输入逐字节相同：空串、ASCII、中文、表情（代理对）、孤立的高代理、孤立的低代理、`\u0000`、5000 个字符的随机串；`utf8Decode` 往返；`base64Encode`/`Decode` 与 Buffer 对长度 0–64 的每一种随机字节串相同，`base64Decode` 能接受不带补位的输入；`hexEncode`/`Decode` 往返，`hexDecode` 对奇数长度或非十六进制字符抛错。
  - `aes`：`aes128CbcEncrypt` 与 `createCipheriv('aes-128-cbc')` 对长度 0–80 的每一种随机明文、3 组随机 key/iv 逐字节相同；`aes128EcbEncrypt` 与 `createCipheriv('aes-128-ecb')` 同样；`明文长度是 16 的倍数时多补一整组`；`key 或 iv 长度不对时抛错`；FIPS-197 附录里的那组标准向量（单组、无补位的核心加密，如果内部函数不导出就用 ECB 加一组全 0x10 补位的期望值）。
  - `rsa`：用测试里生成的 1024 位和 2048 位密钥，与 `publicEncrypt({ padding: RSA_NO_PADDING })` 对随机明文（左侧自己补零到模长后传给 Node）逐字节相同；`明文比模长更长时抛错`；`明文数值大于模时结果与 Node 一致或同样报错`（写明选了哪种并说明原因）。
  - `kugou`：现有 `test/kugou/sign.test.ts` 和固定数据不改就通过。
- [ ] **Step 2: 跑 `npm test`，确认新测试失败**
- [ ] **Step 3: 实现。** AES 用查表实现（S 盒、轮常量写成常量表），不依赖任何宿主加密。`src/kugou/sign.ts` 的 `kugouRsaEncrypt` 改成：`utf8Encode` → 右侧补零到 128 字节 → `rsaEncryptNoPadding` → `hexEncode`，对外行为和错误信息不变。
- [ ] **Step 4: 跑 `npm test`，全部通过**

---

### Task 2: 错误、带超时的请求、cookie（`src/errors.ts`、`src/http.ts`、`src/netease/cookie.ts`、`src/netease/device.ts`）

**Files:**
- Create: `src/errors.ts`、`src/http.ts`、`src/netease/cookie.ts`、`src/netease/device.ts`
- Test: `test/{errors,http}.test.ts`、`test/netease/{cookie,device}.test.ts`

**来源：** cookie 和设备值的规则来自手机端 `/home/zh/projects/lx-music-mobile/src/core/netease/helpers.js`（`collectCookiePairs`、`mergeNeteaseCookies`、`normalizeNeteaseCookie`、`createNeteaseRequestCookie`、`createNeteaseEapiHeader`、`createNeteaseEapiCookie`、`cookieToObject` 等）和 `src/core/netease/index.ts` 第 147–154、203–209 行（设备值的派生）。桌面端合并 Set-Cookie 的规则在 `/home/zh/projects/lx-music-desktop/src/main/modules/netease/account.ts` 第 25–60 行（`mergeCookies`：跳过属性、`Max-Age<=0` 或空值表示删除）。

**Interfaces:**

```ts
// src/errors.ts
export type PlatformErrorKind = 'network' | 'timeout' | 'http' | 'auth' | 'response'
export class PlatformRequestError extends Error {
  readonly kind: PlatformErrorKind
  readonly status?: number     // HTTP 状态
  readonly code?: number       // 平台正文里的错误码
  constructor(kind: PlatformErrorKind, message: string, detail?: { status?: number, code?: number })
}
export const isPlatformRequestError: (error: unknown, kind?: PlatformErrorKind) => boolean   // 按 name 和 kind 判断，不用 instanceof
// src/http.ts
export interface HttpResponse { status: number, text: string, setCookie: string[] }
export const requestText: (options: {
  fetchImpl?: typeof fetch
  url: string
  method?: string
  headers?: Record<string, string>
  body?: string
  timeoutMs?: number                       // 默认 15000
  setTimeoutImpl?: typeof setTimeout
  clearTimeoutImpl?: typeof clearTimeout
}) => Promise<HttpResponse>
//   超时（含读取响应体）抛 PlatformRequestError('timeout', 'Request timed out')；
//   其余传输失败抛 PlatformRequestError('network', 'Network request failed')；都不带地址、请求头、请求体和上游原文。
//   不因为 HTTP 状态抛错。setCookie：有 getSetCookie 就用它，否则把合并的 set-cookie 头拆开（见 cookie.ts 的拆分函数）。
// src/netease/cookie.ts
export const parseCookie: (cookie: string) => Map<string, string>            // 同手机端 collectCookiePairs 对请求 cookie 串的处理
export const serializeCookie: (cookies: Map<string, string>) => string        // 'a=1; b=2'
export const splitSetCookie: (header: string | readonly string[]) => string[] // 逗号拼接的字符串按 cookie 拆开，Expires 里的逗号不拆
export const mergeSetCookie: (cookie: string, setCookie: string | readonly string[]) => string
//   只取 名=值，跳过属性；Max-Age<=0 或值为空表示删除该 cookie（桌面端的规则）；其余同手机端 mergeNeteaseCookies
export const createNeteaseRequestCookie: (cookie: string, options: { uri: string, nuid: string, nmtid: string, now?: number }) => string
//   逐字段同手机端现有实现：只补缺的，不改已有的；地址里含 'login' 时不带 NMTID
export const createNeteaseEapiHeader: (options: { deviceId: string, cookie: Map<string, string>, now?: number, requestId?: string }) => Record<string, string>
export const createNeteaseEapiCookie: (header: Record<string, string>) => string
// src/netease/device.ts
export interface NeteaseDevice { nuid: string, nmtid: string, deviceId: string }
export const deriveNeteaseDevice: (installId: string) => NeteaseDevice
//   nuid = sha256Hex(`${installId}:netease:_ntes_nuid`) 前 32 位；nmtid = sha256Hex(`${installId}:netease:NMTID`) 前 16 位；
//   deviceId = sha256Hex(`${installId}:netease`) 前 52 位转大写。与手机端现在的派生逐字相同。
```

`createNeteaseEapiHeader` 里依赖随机数或时间的字段（如 `requestId`）：手机端现在怎么生成就怎么生成，随机部分改用 runtime 的 `randomInt`；测试里通过参数固定。手机端实现里读到的每个常量（`osver`、`appver`、`versioncode` 等）逐字照抄，在报告里列出每个字段的来源行。

- [ ] **Step 1: 写测试。** 手机端 `test/core/netease/helpers.test.cjs`、`requestCookie.test.cjs` 里针对上述 cookie 函数的用例搬过来（期望值不变）。另加（名字照用）：
  - `cookie`：`Set-Cookie 是逗号拼接的字符串且 Expires 里有逗号：按 cookie 正确拆开`；`Max-Age=0 的 cookie 被删除`；`值为空的 cookie 被删除`；`只补缺的设备字段，不改已有的值`；`地址里含 login 时不带 NMTID`；`createNeteaseRequestCookie 的输出与手机端现有实现逐字相同`（在测试里用 `require` 加载手机端的 `helpers.js` 不可行就把 3 组输入的期望输出离线算好写成固定数据，报告里给出生成办法）。
  - `device`：`三个设备值与手机端现在的派生相同`（固定一个 installId，期望值离线用 `node:crypto` 算出）。
  - `http`：`超时覆盖读取响应体`；`超时和网络失败的错误不含地址、cookie 和上游原文`；`非 2xx 不抛错`；`没有 getSetCookie 时拆开合并的 set-cookie 头`；`定时器在每条路径上都被清掉`。
  - `errors`：`isPlatformRequestError 按 name 和 kind 判断`（跨模块实例也成立）。
- [ ] **Step 2: 跑 `npm test`，确认失败** → **Step 3: 实现** → **Step 4: 跑 `npm test`，全部通过**

---

### Task 3: weapi/eapi 的参数加密和请求客户端（`src/netease/crypto.ts`、`src/netease/request.ts`）

**Files:**
- Create: `src/netease/crypto.ts`、`src/netease/request.ts`
- Test: `test/netease/{crypto,request}.test.ts`、`test/netease/fixtures.ts`
- Modify: `README.md`（目录结构；宿主适配一节里加一段"网易云的身份"）

**来源：** 加密常量和算法：手机端 `/home/zh/projects/lx-music-mobile/src/utils/musicSdk/wy/utils/crypto.js`，以及桌面端装着的包 `/home/zh/projects/lx-music-desktop/node_modules/@neteasecloudmusicapienhanced/api/util/crypto.js`（两者的 weapi、eapi 应当等价，先核对；不等价就停下来报告）。请求的地址、请求头、表单：手机端 `src/core/netease/index.ts` 第 156–218 行的 `fetchWeapi`、`requestApi`、`requestEapi`。

**Interfaces:**

```ts
// src/netease/crypto.ts
export const createWeapiKey: () => string                         // 16 个字符，取自 62 个大小写字母和数字，用 runtime.randomInt
export const weapi: (data: unknown, secretKey?: string) => { params: string, encSecKey: string }
export const eapi: (path: string, data: unknown) => { params: string }   // path 是 /api/…
// src/netease/request.ts
export const NETEASE_USER_AGENT: string                           // 逐字取自手机端 helpers.js 第 3 行
export interface NeteaseResponse { status: number, body: any, setCookie: string[] }
export interface NeteaseClientOptions {
  fetchImpl?: typeof fetch
  getDevice: () => NeteaseDevice | Promise<NeteaseDevice>
  timeoutMs?: number
  setTimeoutImpl?: typeof setTimeout
  clearTimeoutImpl?: typeof clearTimeout
}
export const createNeteaseClient: (options: NeteaseClientOptions) => {
  weapi: (path: string, data: Record<string, unknown>, cookie?: string) => Promise<NeteaseResponse>
  eapi: (path: string, createData: (header: Record<string, string>) => Record<string, unknown>, cookie?: string) => Promise<NeteaseResponse>
  api: (path: string, data: Record<string, unknown>, cookie?: string) => Promise<NeteaseResponse>
}
```

客户端的行为：
- `weapi`：POST `https://music.163.com${path}`，表单是 `weapi({ csrf_token: cookie 里的 __csrf 或 '', ...data })`；请求头 `Cookie`（`createNeteaseRequestCookie`）、`Referer: https://music.163.com/`、`origin: https://music.163.com`、`User-Agent`、`Content-Type: application/x-www-form-urlencoded`。
- `eapi`：POST `https://interface.music.163.com/eapi/${path 去掉开头的 /api/}`，`header` 由 `createNeteaseEapiHeader` 生成并传给 `createData`，表单是 `eapi(path, data)`；请求头 `Cookie`（`createNeteaseEapiCookie(header)`）、`User-Agent`、`Content-Type`。
- `api`：POST `https://music.163.com${path}`，表单是 `data` 本身；请求头同手机端的 `requestApi`（原始 cookie）。
- 表单的 URL 编码与手机端 `httpFetch` 的 `form` 选项发出去的一致（读 `/home/zh/projects/lx-music-mobile/src/utils/request.js` 确认它怎么编码）。
- 返回 `{ status, body, setCookie }`：`body` 能解析成 JSON 就是对象，否则是原文。不因为状态码或正文里的 `code` 抛错（那是 4b 接口层的事）。传输失败按 `src/http.ts` 的错误抛出。

- [ ] **Step 1: 固定测试数据。** 在 `/tmp` 下用那个包的 `util/crypto.js` 离线算：`eapi` 对 4 组（路径，数据）的输出；`weapi` 因为有随机密钥，包里的函数不能直接对照，改成对照它的内部步骤（用固定密钥调用包里的 `aesEncrypt`、`rsaEncrypt`，如果它们被导出；没导出就用 `node:crypto` 按算法独立实现一遍）。写进 `test/netease/fixtures.ts`，文件头注明包的版本和函数。
- [ ] **Step 2: 写测试**（名字照用）
  - `crypto`：`createWeapiKey 永远是 16 个字母数字`（把 `randomInt` 换成返回 0、61 和真实随机各若干次）；`weapi 用固定密钥时与独立实现逐字节相同`（4 组数据，含中文和嵌套对象）；`weapi 的 params 能用两把密钥依次解密回原 JSON`（`node:crypto` 解密）；`encSecKey 是密钥反序后无填充 RSA 的 256 位十六进制`（与 `publicEncrypt` 对照）；`eapi 与那个包的输出逐字节相同`；`eapi 的输出是大写十六进制`。
  - `request`：`weapi 发出的请求`、`eapi 发出的请求`、`api 发出的请求`（各断言地址、方法、全部请求头、解密后的表单内容、cookie 里的设备字段）；`csrf_token 取自 cookie 的 __csrf`；`登录地址的请求 cookie 里没有 NMTID`；`非 2xx 和正文里的错误码都不抛错`；`响应不是 JSON 时 body 是原文`；`传输失败抛 PlatformRequestError，不含地址和 cookie`；`Set-Cookie 原样放进 setCookie`。
- [ ] **Step 3: 跑 `npm test`，确认失败** → **Step 4: 实现** → **Step 5: 跑 `npm test`，全部通过**

---

### Task 4: 网易云实测脚本（只读）

**Files:** Create `probe/netease.ts`；Modify `probe/README.md`、`package.json`（只加 `probe:netease`）；Test `test/probe-netease.test.ts`

**Interfaces:** `runNeteaseProbe({ cookie, installId?, fetchImpl?, log? }): Promise<ProbeLine[]>`，用 `probe/common.ts`。cookie 文件由环境变量 `LX_PROBE_NETEASE_COOKIE_FILE` 给。设备值：`deriveNeteaseDevice(installId)`，`installId` 默认取账号 id 的 `sha256Hex`（同一个账号每次运行的设备值固定，不泄露账号 id）。

用共享库的客户端依次调用（每项独立，失败不影响后面的；检查 HTTP 状态 200、正文 `code` 为 200、指出的字段形状）：

| 项 | 模式 | 接口 | 数据 | 检查 |
|---|---|---|---|---|
| 账号 | weapi | `/weapi/w/nuser/account/get` | `{}` | `profile.userId` 存在；说明里只写 `maskId` 后的 id |
| 用户歌单 | weapi | `/weapi/user/playlist` | `{ uid, limit: 100, offset: 0, includeVideo: true }` | `playlist` 是数组 |
| 每日推荐 | weapi | `/weapi/v3/discovery/recommend/songs` | `{ total: true }` | `data.dailySongs` 非空 |
| 推荐歌单 | weapi | `/weapi/personalized/playlist` | `{ limit: 12, total: true }` | `result` 是数组 |
| 排行榜 | weapi | `/weapi/toplist/detail` | `{}` | `list` 非空 |
| 歌单详情 v3 | weapi | `/weapi/v3/playlist/detail` | `{ id: 第一个歌单, n: 1, s: 8 }` | `playlist.trackIds` 是数组 |
| 歌曲详情 | weapi | `/weapi/v3/song/detail` | 上一项前 3 个 id，`c` 和 `ids` 的写法同手机端 `getSongDetailList` | `songs` 长度等于请求的个数 |
| 每日分类 | weapi | `/weapi/homepage/daily/song/config/get` | `{ limit: 20 }` | `code` 为 200 |
| 首页版块 | weapi | `/weapi/homepage/block/page` | 同手机端 `getHomepageBlocks` 的首次请求 | `data.blocks` 是数组 |
| 批量接口 | eapi | `/api/batch` | 同手机端 `requestBatch` 的一个最小请求（读手机端代码取一个只读的子请求） | `code` 为 200 |
| 歌单详情 v6 | eapi | `/api/v6/playlist/detail` | `{ id: 第一个歌单, n: 1, s: 8 }` | `playlist.trackIds` 是数组（这是桌面端在用的那个接口，4b 要用） |

不调用（记为跳过并说明）：`radio/get`（取私人 FM 会让电台往后走）、`radio/like`、`radio/trash/add`、`playlist/manipulate/tracks`、`daily/song/tag/save`、`logout`、登录相关接口、取播放地址。

- [ ] **Step 1: 写测试**：`输出里不出现 cookie、账号 id 和地址`（含 fetch 抛出带地址和 cookie 的错误）；`一个接口失败不影响其余接口`；`依赖的接口失败时后面的项记为跳过`；`写入类和会改变状态的接口只出现在跳过里`；`全部成功时没有失败项`。
- [ ] **Step 2: 实现** → **Step 3: 跑 `npm test`，全部通过**

---

### Task 5: 验收（Claude）

- [ ] `npm test`。
- [ ] 用真实网易云账号（cookie 取自桌面端凭据库，用完即删）在系统 Node 和 Electron 的 Node 下各跑一遍 `probe:netease`。全部通过，说明"手机端这套身份"加纯 TypeScript 的加密在两种运行环境下都被网易云接受，可以进 4b；有失败就逐项分析是身份、加密还是接口本身的问题。

---

## 执行记录（2026-12-12）

共享库 `abbd67c..bd1d226`，6 个提交。实现：Codex（`gpt-6.3-astra`，xhigh）；审阅：Opus 5.5（xhigh）；提交和验收：Claude。

**结果**
- `npm test`：503 项全部通过。
- 网易云实测脚本（真实账号，只读）：系统 Node 26 和 Electron 的 Node 22 下，检查的 12 项全部通过，8 项会改动账号或状态的按设计跳过。三种请求模式（weapi、eapi、直连）都被接受。
- 审阅：四个任务各审一次，都通过；整体审阅一次（无严重问题，3 处要紧的）；一轮修复；修复的复审通过。
- 审阅者独立做的对照：964 组 weapi、896 组 eapi 的密文与那个 npm 包逐字节相同；重建的 309 个手机端请求与新客户端的地址、请求头、请求体相同。

**和计划不同的地方（我定的，按时间顺序）**
1. 通用的 cookie 函数放在 `src/cookie.ts`，`src/netease/cookie.ts` 只放网易云专用的。原因：`src/http.ts` 是通用的，不能引平台目录。定错的代价：挪一个文件。
2. `createNeteaseEapiHeader` 的参数是 `now`、`random`（同手机端），不是计划里写的 `requestId`。定错的代价：一个签名。
3. 实测脚本默认的安装标识由登录 cookie 的 `MUSIC_U` 推出。计划里写的"取账号 id"做不到：第一次请求之前还不知道账号 id。定错的代价：一行。
4. 无填充 RSA 在明文数值不小于模时不报错，按数学定义算。原因：酷狗现有的输出必须逐字节不变。定错的代价：一个判断。
5. 合并 Set-Cookie 用两端规则的并集：手机端的"逗号拼接也能拆开"加桌面端的"`Max-Age<=0` 或值为空表示删除"。两端接入时各自多了对方的那条规则。定错的代价：函数加一个选项。
6. 三种模式的请求都带 `Accept: application/json`（手机端一直在发，计划里漏了）。
7. 直连模式不向宿主要设备值。我在派工时写成了"每次请求取一次"，审阅指出这给直连请求多了一条手机端没有的失败路径，已改掉。
8. 实测脚本补了一项直连模式的检查（计划的表里漏了）。
9. 桌面端发每日分类种子版块的那个请求（发到另一个域名、带设备头、iPhone 的 User-Agent），现在的客户端发不出来。裁定：桌面端接入时改用手机端的发法。原因：接口和数据相同，差别只在"身份"，而身份已经定为以手机端为准；手机端的发法在真实账号上两种运行环境都返回成功。定错的代价：4d 给客户端加一种模式。
10. `src/http.ts` 把所有传输失败都记为 `network`，不再细分。原因：手机端今天也是这样报的，只影响排查。
11. `src/http.ts` 固定不带系统 cookie、没有重定向选项，没有为 QQ 和酷狗将来改用它预留。原因：那一步设计里明确往后放了。

**整体审阅后改的**：错误类型能带上平台自己返回的文字；类型判断函数带种类时不再把类型收窄错；客户端有了显式的类型、每次调用可以单独设超时、eapi 的设备头由客户端自己加；README 补了网易云客户端和实测脚本的说明。

**留给后面的**
- 4c（手机端接入）：定时器要传后台也能走的那个（手机端现在的请求层就是这样）；安装标识用现有的那个，保证老用户的设备值不变；把错误种类对应到现在的提示文字；在模拟器上给纯 TypeScript 的 AES 计时（Node 下不开 JIT 时，1000 首歌的歌曲详情加密一次 63 毫秒）；确认 Hermes 能跑 RSA 用到的 BigInt 写法。
- 4d（桌面端接入）：取大歌单详情的超时；Node 的 fetch 会多带 `accept-language` 和 `sec-fetch-mode` 两个头；二维码登录要你扫一次码。
