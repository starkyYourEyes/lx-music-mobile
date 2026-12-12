# 手机端自动更新：实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal：** 手机端自动检查 GitHub Releases 上的新版本，用新风格的提示框让用户忽略或更新，下载后调起系统安装；这台电脑上 `npm run release <版本号>` 一条命令只上传安装包和 `version.json` 完成发版。

**Architecture：**
- `src/utils/version.ts`：地址、ABI 选择、解析 `version.json`、下载与安装（替换 `version.js`）。
- `src/core/versionPolicy.ts`：纯函数，决定什么时候弹、什么时候再查、提示框和设置行显示什么。
- `src/core/version.ts`：把上面两者串成流程，管理状态、启动检查和回到前台检查。
- 提示框改为 `DialogHost` 里的一种对话框（和 `FeedbackDialog` 同一套），删掉旧的 overlay `VersionModal`。
- `publish/release.js` + `publish/releaseLib.js`：本机发版脚本，纯逻辑放在 lib 里测试。

**Tech Stack：** React Native（TypeScript）、Node（CommonJS 脚本）、`gh` CLI、Gradle、`apksigner`；测试用 `node --test`，TS 通过 `test/helpers/load-ts-module.cjs` 加载（按 import 字符串整体 mock，`@/` 别名不会被解析，必须 mock）。

**Spec：** `docs/superpowers/specs/2026-12-11-mobile-auto-update-design.md`。每个任务开始前先读 spec，计划里的 § 编号都指 spec。

**执行方式（用户指定）：** Claude 亲自逐个任务实现，不派实现子代理。分支 `feat/desktop-sync-spotify-ui`。提交作者用 `git -c user.name="Github staryYourEyes" -c user.email="Github 2389372927@qq.com"`，末尾加 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`。**不 push。** Task 7 里停用 GitHub workflow 是 spec §6.6 已批准的一次性远端设置；Task 8 的真实发版必须等用户点头。

## Global Constraints

- 仓库：`starkyYourEyes/lx-music-mobile`。版本信息地址 `https://github.com/starkyYourEyes/lx-music-mobile/releases/latest/download/version.json`；APK 地址 `https://github.com/starkyYourEyes/lx-music-mobile/releases/download/v<版本号>/lx-music-mobile-v<版本号>-<abi>.apk`（spec §6.3）。不再出现任何 lyswhut、npm、gitee、jsdelivr、stsky 地址。
- ABI 优先级：`arm64-v8a`、`armeabi-v7a`、`x86_64`、`x86`，都不支持才用 `universal`（spec §6.3）。
- 自动检查失败静默；只有手动检查才显示失败（spec §2 失败标准）。
- 回到前台再查的间隔：6 小时（`6 * 60 * 60 * 1000`），下载中/已下载/检查中不查（spec §6.4）。
- 版本号格式：`^\d+\.\d+\.\d+$`。
- 发版签名证书 SHA-256：`7eb490da17106734701587f44631e5ccbbc37dd2d9ced02614d002d69850d020`（从基线 APK 和当前 release 构建实测，两者一致）。
- 发版不推任何提交、分支或标签；本地标签 `local/v<版本号>`；GitHub 上的 `v<版本号>` 由 `gh release create --target <远端 master sha>` 在正式发布时创建（spec §6.2）。
- 文案三种语言都要有：`src/lang/zh-cn.json`、`zh-tw.json`、`en-us.json`，占位符用 `{name}`。标题和提示不带 emoji。`version_btn_failed`（「重试」）被 `Recommend` 页面复用，不能删。
- 界面只用 `components/ui/tokens` 的 `font`/`space`/`radius`/`size` 和主题键 `c-text`、`c-text-sub`、`c-accent`、`c-on-accent`、`c-surface-1`、`c-surface-2`、`c-divider`（spec §6.5）。
- 验证命令：`npm run test:logic`、`npm run lint`、`node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json`。基线（2026-12-11）：565 个测试全过，tsc 0 错误。每个任务结束时不能多出失败。
- 不在输出、日志、提交里打印 `android/keystore.properties` 的内容。

## Review Focus

1. **GitHub 返回的不是 JSON**（404 页、门户网页、空响应）：当作检查失败，自动检查时静默；不能崩，也不能把垃圾当新版本弹出来。→ Task 1 测试 `parseVersionInfo rejects html, empty and malformed versions`。
2. **APK 下载返回 404 或中断**（某个 ABI 的包没传上去）：`react-native-fs` 对 404 也会 resolve，必须看 `statusCode`，显示「下载失败 / 重试」，不能调起安装去装一个 HTML 文件。→ Task 1 测试 `downloadNewVersion rejects a non-200 response`。
3. **启动检查还没回来，用户就打开了设置里的更新窗口**：只发一次请求，两边拿到同一个结果，不弹两个窗口。→ Task 3 测试 `overlapping checks share one request and one dialog`。
4. **忽略了某版本后，6 小时后回到前台**：不再弹这个版本；但发了更新的版本要弹。→ Task 2 测试 `shouldAutoPrompt respects ignore only for the same version`。
5. **发版命令写错版本号**（`2.1`、`v2.1.0`、比当前小、和上次相同）：脚本在改任何文件之前停下。→ Task 5 测试 `parseReleaseArgs rejects malformed versions` 和 `isNewerVersion`。

---

### Task 1: 更新源（地址、ABI、解析、下载、安装）

**Files:**
- Modify: `src/config/constant.ts`（在 `APP_PROVIDER_NAME` 附近加常量）
- Delete: `src/utils/version.js`
- Create: `src/utils/version.ts`
- Test: `test/core/version.test.cjs`（新建）

**Interfaces:**
- Produces（`src/config/constant.ts`）：`export const UPDATE_REPO = 'starkyYourEyes/lx-music-mobile'`
- Produces（`src/utils/version.ts`）：
  - `export type Abi = 'arm64-v8a' | 'armeabi-v7a' | 'x86_64' | 'x86' | 'universal'`
  - `export interface RemoteVersionInfo { version: string, desc: string, history: Array<{ version: string, desc: string }>, sizes?: Partial<Record<Abi, number>> }`
  - `export const RELEASES_BASE: string` = `` `https://github.com/${UPDATE_REPO}/releases` ``
  - `export const VERSION_INFO_URL: string` = `` `${RELEASES_BASE}/latest/download/version.json` ``
  - `export const getApkFileName(version: string, abi: Abi): string` → `lx-music-mobile-v${version}-${abi}.apk`
  - `export const getApkUrl(version: string, abi: Abi): string` → `` `${RELEASES_BASE}/download/v${version}/${getApkFileName(version, abi)}` ``
  - `export const pickAbi(supported: string[]): Abi`
  - `export const parseVersionInfo(body: unknown): RemoteVersionInfo` —— 接受对象或 JSON 字符串；`version` 不符合 `^\d+\.\d+\.\d+$` 或 `desc` 不是字符串就抛错；`history` 缺省为 `[]`，丢掉不合格的条目；`sizes` 只保留数字值。
  - `export const getVersionInfo(): Promise<RemoteVersionInfo>` —— 用 `@/utils/request` 的 `httpGet`，`timeout: 10000`，最多试 2 次，`statusCode` 必须是 200。
  - `export const getTargetAbi(): Promise<Abi>` = `pickAbi(await getSupportedAbis())`
  - `export const downloadNewVersion(version: string, abi: Abi, onProgress: (total: number, current: number) => void): Promise<void>` —— 存到 `` `${temporaryDirectoryPath}/lx-music-mobile.apk` ``；新下载前停掉上一个任务；`statusCode !== 200` 时 reject；成功后记住路径。
  - `export const updateApp(): Promise<void>` —— `installApk(路径, APP_PROVIDER_NAME)`；没有下载好的包就抛错。

- [ ] **Step 1: 写失败的测试** `test/core/version.test.cjs`，用 `load('src/utils/version.ts', mocks)`，mock `'@/utils/request'`、`'@/utils/fs'`、`'@/utils/nativeModules/utils'`、`'@/config/constant'`（`{ UPDATE_REPO: 'starkyYourEyes/lx-music-mobile', APP_PROVIDER_NAME: 'p' }`）：

```js
test('update urls point at the fork releases', () => {
  assert.equal(v.VERSION_INFO_URL, 'https://github.com/starkyYourEyes/lx-music-mobile/releases/latest/download/version.json')
  assert.equal(v.getApkUrl('2.1.0', 'arm64-v8a'), 'https://github.com/starkyYourEyes/lx-music-mobile/releases/download/v2.1.0/lx-music-mobile-v2.1.0-arm64-v8a.apk')
})
test('pickAbi prefers specific abis and falls back to universal', () => {
  assert.equal(v.pickAbi(['x86_64', 'arm64-v8a', 'armeabi-v7a']), 'arm64-v8a')
  assert.equal(v.pickAbi(['armeabi-v7a', 'armeabi']), 'armeabi-v7a')
  assert.equal(v.pickAbi(['x86_64', 'x86']), 'x86_64')
  assert.equal(v.pickAbi(['riscv64']), 'universal')
})
test('parseVersionInfo rejects html, empty and malformed versions', () => {
  for (const bad of ['<html>404</html>', '', null, { version: '2.1', desc: '' }, { version: 'v2.1.0', desc: '' }, { version: '2.1.0' }]) {
    assert.throws(() => v.parseVersionInfo(bad))
  }
  assert.deepEqual(v.parseVersionInfo('{"version":"2.1.0","desc":"d","history":[{"version":"2.0.1","desc":"x"},{"bad":1}],"sizes":{"x86_64":5,"x86":"7"}}'),
    { version: '2.1.0', desc: 'd', history: [{ version: '2.0.1', desc: 'x' }], sizes: { x86_64: 5 } })
})
test('getVersionInfo retries once and rejects non-200', async() => { /* httpGet mock: 第一次 err，第二次 200 → 成功；两次 404 → reject */ })
test('downloadNewVersion rejects a non-200 response', async() => {
  // downloadFile mock 返回 { jobId: 1, promise: Promise.resolve({ statusCode: 404, bytesWritten: 9 }) }
  await assert.rejects(v.downloadNewVersion('2.1.0', 'x86_64', () => {}))
  await assert.rejects(v.updateApp()) // 失败的下载不能被安装
})
test('a finished download is installed with the app provider', async() => { /* statusCode 200 → updateApp 调 installApk(<CacheDir>/lx-music-mobile.apk, 'p') */ })
```

- [ ] **Step 2: 运行确认失败** `node --test test/core/version.test.cjs` → FAIL（`src/utils/version.ts` 不存在）。
- [ ] **Step 3: 实现** 删除 `src/utils/version.js`，按 Interfaces 写 `src/utils/version.ts`；在 `src/config/constant.ts` 加 `UPDATE_REPO`。
- [ ] **Step 4: 运行确认通过** `node --test test/core/version.test.cjs` → PASS；`tsc` 0 错误（目前只有 `VersionModal.tsx` 从 `@/utils/version` 导入 `updateApp`，名字不变）。
- [ ] **Step 5: 提交** `feat(update): fetch version info and apks from the fork's GitHub releases`

---

### Task 2: 判断规则和显示模型（纯函数）

**Files:**
- Modify: `src/store/version/state.ts`（`VersionInfo` 加 `sizes?: Partial<Record<string, number>>`；`versionInfo` 加 `apkSize: number | null`，初值 `null`）
- Create: `src/core/versionPolicy.ts`
- Test: `test/core/versionPolicy.test.cjs`（新建）

**Interfaces:**
- Consumes：`compareVer`（`@/utils`），`InitState`（`@/store/version/state`），`Message` 键类型（`@/lang` 导出的 `Message`，用 `keyof Message`）。
- Produces（`src/core/versionPolicy.ts`）：
  - `export const RECHECK_INTERVAL_MS = 6 * 60 * 60 * 1000`
  - `export function shouldAutoPrompt(p: { currentVersion: string, newVersion: string | null, ignoreVersion: string | null, dialogVisible: boolean }): boolean`
  - `export function shouldRecheckOnForeground(p: { lastAutoCheckAt: number | null, now: number, status: LX.UpdateStatus }): boolean` —— `lastAutoCheckAt == null`（启动检查还没做）返回 false。
  - `export function getChangelogSections(currentVersion: string, info: { version: string, desc: string, history?: Array<{ version: string, desc: string }> }): Array<{ version: string, desc: string }>` —— 第一段是 `info` 本身，其后是 `history` 里比当前版本新、且不等于 `info.version` 的条目，按版本从新到旧。
  - `export type VersionActionId = 'ignore' | 'unignore' | 'later' | 'update' | 'background' | 'downloading' | 'install' | 'retry_download' | 'retry_check' | 'close'`
  - `export interface VersionDialogView { title: keyof Message, tip: keyof Message | null, showChangelog: boolean, showProgress: boolean, actions: Array<{ id: VersionActionId, label: keyof Message, primary?: boolean, disabled?: boolean }> }`
  - `export function getVersionDialogView(info: InitState['versionInfo'], ignoreVersion: string | null): VersionDialogView`
  - `export function getVersionRowText(info: InitState['versionInfo'], progress: { total: number, current: number }): { key: keyof Message, values?: Record<string, string | number> }`

提示框状态表（顺序即判断顺序；按钮从左到右，最后一个为主按钮）：

| 条件 | title | tip | changelog | progress | actions |
|---|---|---|---|---|---|
| `status == 'checking'` | `version_title_checking` | null | 否 | 否 | close |
| `isUnknown`（检查失败） | `version_title_unknown` | `version_tip_unknown` | 否 | 否 | close, retry_check★ |
| `isLatest` | `version_title_latest` | null | 否 | 否 | close |
| `status == 'downloading'` | `version_title_downloading` | null | 是 | 是 | background, downloading★(disabled) |
| `status == 'downloaded'` | `version_title_downloaded` | null | 是 | 否 | later, install★ |
| `status == 'error'`（下载失败） | `version_title_failed` | `version_tip_failed` | 是 | 否 | later, retry_download★ |
| 其他（有新版本） | `version_title_new` | null | 是 | 否 | ignore 或 unignore（`ignoreVersion == newVersion.version` 时）, later, update★ |

action → 文案键：`ignore`→`version_btn_ignore`、`unignore`→`version_btn_ignore_cancel`、`later`→`version_btn_later`、`update`→`version_btn_new`、`background`→`version_btn_min`、`downloading`→`version_btn_downloading`、`install`→`version_btn_update`、`retry_download`/`retry_check`→`version_btn_failed`、`close`→`version_btn_close`。

设置行文字：检查中 `version_row_checking`；检查失败 `version_row_check_failed`；最新 `version_row_latest`；下载中 `version_row_downloading`（`{progress}` 为整数百分比，total 为 0 时 0）；已下载 `version_row_downloaded`；下载失败 `version_row_download_failed`；有新版本 `version_row_new`（`{version}`）。

- [ ] **Step 1: 写失败的测试** `test/core/versionPolicy.test.cjs`，mock `'@/utils'` 为 `{ compareVer }`，`compareVer` 取自 `load('src/utils/index.ts', { './common': {}, he: {}, '@/utils/simplify-chinese-main': {} })`（不复制实现；若该加载因其他依赖失败，就把需要的模块继续加进 mocks）：

```js
test('shouldAutoPrompt respects ignore only for the same version', () => {
  const base = { currentVersion: '2.0.0', newVersion: '2.1.0', ignoreVersion: null, dialogVisible: false }
  assert.equal(p.shouldAutoPrompt(base), true)
  assert.equal(p.shouldAutoPrompt({ ...base, ignoreVersion: '2.1.0' }), false)
  assert.equal(p.shouldAutoPrompt({ ...base, ignoreVersion: '2.0.5' }), true)
  assert.equal(p.shouldAutoPrompt({ ...base, dialogVisible: true }), false)
  assert.equal(p.shouldAutoPrompt({ ...base, newVersion: '2.0.0' }), false)
  assert.equal(p.shouldAutoPrompt({ ...base, newVersion: null }), false)
})
test('foreground recheck waits six hours and never interrupts a download', () => {
  const h = 3600000
  assert.equal(p.shouldRecheckOnForeground({ lastAutoCheckAt: null, now: 10 * h, status: 'idle' }), false)
  assert.equal(p.shouldRecheckOnForeground({ lastAutoCheckAt: 0, now: 6 * h - 1, status: 'idle' }), false)
  assert.equal(p.shouldRecheckOnForeground({ lastAutoCheckAt: 0, now: 6 * h, status: 'idle' }), true)
  assert.equal(p.shouldRecheckOnForeground({ lastAutoCheckAt: 0, now: 6 * h, status: 'error' }), true)
  for (const status of ['downloading', 'downloaded', 'checking']) assert.equal(p.shouldRecheckOnForeground({ lastAutoCheckAt: 0, now: 7 * h, status }), false)
})
test('changelog lists the new version first, then newer history only', () => { /* current 2.0.0；info 2.2.0 + history [2.1.0, 2.0.0, 1.9.0] → 版本序列 ['2.2.0','2.1.0'] */ })
test('dialog view follows the state table', () => { /* 表里每一行一个断言：title、tip、showChangelog、showProgress、actions 的 id 序列和主按钮 */ })
test('settings row text', () => { /* 每种状态一个断言；下载 total=0 时 progress 为 0，total=200,current=50 时为 25 */ })
test('every label key exists in all three languages', () => {
  // 收集所有状态下 view 的 title/tip/actions[].label 与 getVersionRowText 的 key，
  // 断言 src/lang/zh-cn.json、zh-tw.json、en-us.json 都有这些键
})
```

- [ ] **Step 2: 运行确认失败** `node --test test/core/versionPolicy.test.cjs` → FAIL（模块不存在）。
- [ ] **Step 3: 实现** `src/core/versionPolicy.ts`，修改 `state.ts`。**同时**更新三份语言文件（最后一个测试需要），键和文案：

| 键 | zh-cn | zh-tw | en-us |
|---|---|---|---|
| version_title_checking | 正在检查更新 | 正在檢查更新 | Checking for updates |
| version_title_unknown | 检查更新失败 | 檢查更新失敗 | Couldn't check for updates |
| version_title_latest | 已是最新版本 | 已是最新版本 | You're up to date |
| version_title_new | 发现新版本 | 發現新版本 | New version available |
| version_title_downloading（新） | 正在下载 | 正在下載 | Downloading |
| version_title_downloaded（新） | 下载完成 | 下載完成 | Download complete |
| version_title_failed | 下载失败 | 下載失敗 | Download failed |
| version_tip_unknown | 无法获取最新版本信息，请检查网络后重试。 | 無法取得最新版本資訊，請檢查網路後重試。 | Couldn't get the latest version info. Check your connection and try again. |
| version_tip_failed | 安装包下载失败，请重试。 | 安裝包下載失敗，請重試。 | The download failed. Please try again. |
| version_btn_ignore | 忽略此版本 | 忽略此版本 | Skip this version |
| version_btn_ignore_cancel | 取消忽略 | 取消忽略 | Don't skip |
| version_btn_later（新） | 稍后 | 稍後 | Later |
| version_btn_new | 立即更新 | 立即更新 | Update now |
| version_btn_min | 后台下载 | 背景下載 | Hide |
| version_btn_downloading | 下载中… | 下載中… | Downloading… |
| version_btn_update | 安装 | 安裝 | Install |
| version_btn_failed | 重试（不变） | 重試（不變） | Retry（不变） |
| version_btn_close | 关闭（不变） | 關閉（不變） | Close（不变） |
| version_label_size（新） | 安装包 {size} | 安裝包 {size} | Download size {size} |
| version_row_checking（新） | 正在检查… | 正在檢查… | Checking… |
| version_row_check_failed（新） | 检查失败，点按重试 | 檢查失敗，點按重試 | Check failed, tap to retry |
| version_row_latest（新） | 已是最新 | 已是最新 | Up to date |
| version_row_new（新） | 有新版本 {version} | 有新版本 {version} | Version {version} available |
| version_row_downloading（新） | 正在下载 {progress}% | 正在下載 {progress}% | Downloading {progress}% |
| version_row_downloaded（新） | 安装包已下载，点按安装 | 安裝包已下載，點按安裝 | Downloaded, tap to install |
| version_row_download_failed（新） | 下载失败，点按重试 | 下載失敗，點按重試 | Download failed, tap to retry |

  删除不再被引用的键（先 `grep -rn` 确认）：`version_btn_unknown`、`version_label_change_log`、`version_label_current_ver`、`version_label_latest_ver`、`version_label_history`、`version_tip_checking`、`version_tip_downloaded`、`version_tip_latest`、`version_tip_min`、`version_title_update`、`setting_version_show_ver_modal`。
- [ ] **Step 4: 运行确认通过** `node --test test/core/versionPolicy.test.cjs` → PASS。
- [ ] **Step 5: 提交** `feat(update): decide when to prompt and what the update dialog shows`

---

### Task 3: 更新流程（检查、弹窗、下载、安装、启动和前台检查）

**Files:**
- Rewrite: `src/core/version.ts`
- Modify: `src/navigation/dialogHost.ts`（`DialogRequest` 加 `| { type: 'version' }`）
- Modify: `src/core/init/index.ts`（`handlePushedHomeScreen` 里首次 push 且已同意协议时调 `initAutoUpdateCheck()`，和 `initDeeplink()` 并列）
- Test: `test/core/versionFlow.test.cjs`（新建）

**Interfaces:**
- Consumes：Task 1 的 `getVersionInfo`、`getTargetAbi`、`downloadNewVersion`、`updateApp`；Task 2 的 `shouldAutoPrompt`、`shouldRecheckOnForeground`；`presentDialog`（`@/navigation/dialogHost`）；`getIgnoreVersion`/`saveIgnoreVersion`（`@/utils/data`）；`AppState`（`react-native`）；`versionActions`/`versionState`。
- Produces（`src/core/version.ts`）：
  - `export const checkUpdate(manual?: boolean): Promise<void>` —— 同时只有一个检查在跑，重复调用返回同一个 promise；下载中/已下载时直接返回；结果写进 `versionInfo`（新版本、`isLatest`、`isUnknown`、`status`、`apkSize = sizes?.[abi] ?? null`），并把存储里的忽略版本载入 `versionActions.setIgnoreVersion`；自动检查（`manual` 为假）在 `shouldAutoPrompt` 为真时打开提示框，失败时什么都不弹。
  - `export const showModal(): void` —— 设置行调用：打开提示框（已开着则不重复），并在不是下载中/已下载时 `checkUpdate(true)`。
  - `export const hideModal(): void` —— 提示框关闭后调用，`setVisibleModal(false)`。
  - `export const downloadUpdate(): void` —— `status='downloading'`、进度清零、下载；成功后 `status='downloaded'` 并自动 `updateApp()`；失败 `status='error'`（`isUnknown` 保持 false）。
  - `export const installUpdate(): void` —— 再次调起安装；失败时 `status='error'`。
  - `export const setIgnoreVersion(version: string | null): void`（保留现有行为）
  - `export const initAutoUpdateCheck(): void` —— 只生效一次：记下 `lastAutoCheckAt = Date.now()` 后 `checkUpdate(false)`；注册 `AppState` 的 `change`，变成 `active` 且 `shouldRecheckOnForeground` 为真时，更新 `lastAutoCheckAt` 并 `checkUpdate(false)`。
  - 打开提示框 = `versionActions.setVisibleModal(true)` + `presentDialog({ type: 'version' })`；`presentDialog` 返回 `undefined`（Home 还没挂载）时回退 `setVisibleModal(false)`。

- [ ] **Step 1: 写失败的测试** `test/core/versionFlow.test.cjs`，`load('src/core/version.ts', mocks)`，真实加载 `src/store/version/action.ts` 和 `state.ts`（给 `global.state_event` 一个记录 emit 的假对象），mock `'@/utils/version'`、`'@/navigation/dialogHost'`、`'@/utils/data'`、`'react-native'`、`'@/core/versionPolicy'` 用真实模块（mock `'@/utils'` 同 Task 2）：

```js
test('auto check prompts once for a new version and stays silent on failure', async() => { /* 成功 2.1.0 → presentDialog 调用 1 次；另起一份模块，getVersionInfo reject → presentDialog 0 次，versionInfo.isUnknown true */ })
test('ignored version is not auto prompted but manual open still shows it', async() => { /* getIgnoreVersion → '2.1.0'：自动检查不弹；showModal() 弹并触发检查；ignoreVersion 已载入 store */ })
test('overlapping checks share one request and one dialog', async() => { /* initAutoUpdateCheck() 后立刻 showModal()：getVersionInfo 只调 1 次，presentDialog 只 1 次 */ })
test('foreground after six hours rechecks, earlier does not', async() => { /* 替换 Date.now；触发 AppState listener('active')：5h 不查，6h 查 */ })
test('download success installs, failure shows retry state', async() => { /* downloadNewVersion resolve → status downloaded 且 updateApp 被调；reject → status error、isUnknown false */ })
test('checks are skipped while downloading or downloaded', async() => { /* 下载中调用 checkUpdate(true)：getVersionInfo 不再调用 */ })
```

- [ ] **Step 2: 运行确认失败** `node --test test/core/versionFlow.test.cjs` → FAIL。
- [ ] **Step 3: 实现** 按 Interfaces 重写 `src/core/version.ts`（可参考 `git show 312e2ea^:src/core/version.ts`，去掉 7 天失败提示和 `getIgnoreVersionFailTipTime` 用法），改 `dialogHost.ts`、`init/index.ts`。
- [ ] **Step 4: 运行确认通过** 新测试 PASS；`npm run test:logic` 全过（旧的 `test/components/feedback.test.cjs` 等仍过）。
- [ ] **Step 5: 提交** `feat(update): check on launch and on return after six hours, prompt and install`

---

### Task 4: 新风格更新提示框和设置行

**Files:**
- Create: `src/navigation/components/VersionDialog.tsx`
- Modify: `src/navigation/components/DialogHost.tsx`（`request.type === 'version'` 时渲染 `<VersionDialog key dismiss />`）
- Delete: `src/navigation/components/VersionModal.tsx`；`src/navigation/screenNames.ts` 的 `VERSION_MODAL`；`src/navigation/registerScreens.tsx` 的注册；`src/navigation/utils.ts` 的 `showVersionModal`
- Modify: `src/screens/Home/Views/Setting/settings/Version.tsx`
- Test: `test/core/versionFlow.test.cjs` 加一条（见 Step 1）

**Interfaces:**
- Consumes：Task 2 `getVersionDialogView`、`getChangelogSections`、`getVersionRowText`；Task 3 `showModal`、`hideModal`、`downloadUpdate`、`installUpdate`、`checkUpdate`、`setIgnoreVersion`；`useVersionInfo`、`useVersionDownloadProgressUpdated`、`useVersionInfoIgnoreVersionUpdated`；`Dialog`、`DialogActions`、`components/ui/Text`、tokens；`sizeFormate`（`@/utils`）。
- Produces：`export default function VersionDialog({ dismiss }: { dismiss: () => boolean })`

界面（spec §6.5 草图）：
- `Dialog`：`title` 为 view.title 的文案，`closeBtn={false}`，背景/返回键可关；挂载后 `setVisible(true)`（同 `FeedbackDialog`）；`onHide` 里 `dismiss()` 后调 `hideModal()`。
- 版本行：`{当前} → {新版本}`，新版本号用 `c-accent`，`font.title` 加粗；`apkSize` 有值时下一行 `c-text-sub`、`font.secondary` 显示 `version_label_size`。
- 更新说明：`ScrollView`（`flexGrow: 0`），每段一个 `font.secondary` 加粗的版本号小标题加 `font.title` 正文（可选中），段间距 `space.medium`。
- tip：有时显示在版本行下，`c-text-sub`。
- 进度条：高 4、`radius.pill`、底槽 `c-surface-2`、填充 `c-accent`，右侧 `sizeFormate(current) / sizeFormate(total)`。
- 按钮：`DialogActions`，按 view.actions 生成，`primary`/`disabled` 照搬。行为：`ignore` → `setIgnoreVersion(新版本)` 并关闭；`unignore` → `setIgnoreVersion(null)`，不关闭；`later`/`close`/`background` → 关闭；`update`/`retry_download` → `downloadUpdate()`；`install` → `installUpdate()`；`retry_check` → `checkUpdate(true)`。
- 设置行：`SettingRow` 的 description 用 `getVersionRowText` 的文案，`control` 照旧（`detail` 当前版本、`onPress: showModal`）。

- [ ] **Step 1: 加测试** 在 `versionFlow.test.cjs` 加 `showModal presents a version dialog through the host`：断言 `presentDialog` 收到 `{ type: 'version' }`，提示框开着时再 `showModal()` 不重复 present。
- [ ] **Step 2: 运行确认通过或失败符合预期**（Task 3 已实现时应直接通过，这条用来锁住行为）。
- [ ] **Step 3: 实现** 上述文件改动。
- [ ] **Step 4: 验证** `npm run test:logic`、`npm run lint`、`tsc` 全过；`grep -rn "VersionModal\|VERSION_MODAL\|showVersionModal" src` 无结果。
- [ ] **Step 5: 提交** `feat(update): redesign the update dialog with the new dialog components`

---

### Task 5: 发版脚本和发布文件清理

**Files:**
- Create: `publish/releaseLib.js`（纯逻辑）、`publish/release.js`（执行）
- Delete: `publish/index.js`、`publish/utils/`（`index.js`、`updateChangeLog.js`、`parseChangelog.js`）
- Reset: `publish/version.json` → `{"version":"2.0.0","desc":"","history":[]}`；`publish/changeLog.md` → 空文件
- Modify: `package.json` scripts：删 `"publish"`，加 `"release": "node publish/release.js"`
- Delete: `.github/workflows/release.yml`、`beta-pack.yml`、`publish-version-info.yml`
- Test: `test/publish/release.test.cjs`（新建）

**Interfaces（`publish/releaseLib.js`，CommonJS）：**
- `REPO = 'starkyYourEyes/lx-music-mobile'`
- `EXPECTED_CERT_SHA256 = '7eb490da17106734701587f44631e5ccbbc37dd2d9ced02614d002d69850d020'`
- `ABIS = ['arm64-v8a', 'armeabi-v7a', 'x86_64', 'x86', 'universal']`
- `UPSTREAM_WORKFLOW_PATHS = ['.github/workflows/release.yml', '.github/workflows/beta-pack.yml', '.github/workflows/publish-version-info.yml']`
- `ALLOWED_DIRTY = ['publish/changeLog.md']`
- `parseReleaseArgs(argv: string[]): { version: string, resume: boolean, dryRun: boolean }` —— 版本必须 `^\d+\.\d+\.\d+$`，未知参数报错。
- `isNewerVersion(next: string, current: string): boolean`
- `normalizeNotes(markdown: string): string` —— 去掉 `#` 标题标记（同上游正则 `/(?:^|(\n))#{1,6} (.+)\n/g → '$1$2'`），trim。
- `bumpFiles({ pkg, versionJson, changelog, notesMarkdown, version, date }): { pkg, versionJson, changelog }` —— `pkg.version = version`、`pkg.versionCode += 1`；`versionJson.desc` 非空时把旧的 `{version, desc}` 放到 `history` 开头，再设新 `version`/`desc = normalizeNotes(notesMarkdown)`；`changelog` 在第一个 `\n## ` 之前插入 `## ${version} - ${date}\n\n${notesMarkdown.trim()}\n\n`（没有 `## ` 就追加到末尾）。不修改入参。
- `buildVersionAsset(versionJson, sizes: Record<string, number>): object` → `{ ...versionJson, sizes }`
- `apkNames(version: string): string[]` → 按 `ABIS` 顺序的 `lx-music-mobile-v${version}-${abi}.apk`
- `parseCertDigests(apksignerOutput: string): string[]` —— 取所有 `certificate SHA-256 digest: <hex>` 的小写 hex。
- `dirtyFilesBlockingRelease(porcelain: string): string[]` —— `git status --porcelain` 输出里不在 `ALLOWED_DIRTY` 的路径。

**`publish/release.js` 流程**（spec §6.2，用 `child_process.execFileSync`，每步打印一行进度，出错打印原因并以非 0 退出）：
1. 前提：`dirtyFilesBlockingRelease` 为空；`gh api repos/<REPO> --jq .permissions.push` 为 `true`；`android/keystore.properties` 存在；`isNewerVersion(版本, package.json.version)`；`gh api repos/<REPO>/git/ref/tags/v<版本>` 为 404；`gh release view v<版本>` 不存在（`--resume` 时必须是草稿）；本地无 `local/v<版本>`（`--resume` 时必须有且等于 HEAD）；三个上游 workflow 的 `state` 都是 `disabled_manually`（`gh api repos/<REPO>/actions/workflows --jq ...`）；`normalizeNotes(changeLog.md)` 非空且不等于 `publish/version.json` 的 `desc`。
2. 用 `bumpFiles` 写 `package.json`、`publish/version.json`、`CHANGELOG.md`（日期 `YYYY-MM-DD` 本地时间）。
3. `cd android && ./gradlew :app:createBundleReleaseJsAndAssets --rerun assembleRelease`。
4. 找 `apksigner`（`$ANDROID_HOME` 或 `~/Android/Sdk/build-tools/` 下版本最高的），对 `apkNames` 每个文件 `verify --print-certs`，`parseCertDigests` 必须只含 `EXPECTED_CERT_SHA256`。
   - 第 3、4 步失败：`git checkout -- package.json publish/version.json CHANGELOG.md` 后退出。
   - `--dry-run`：第 4 步通过后同样还原这三个文件，打印「dry run ok」退出。
5. `git add package.json publish/version.json publish/changeLog.md CHANGELOG.md`，提交 `chore(release): v<版本>`，`git tag local/v<版本>`。这台电脑的全局 git 配置没有身份：`git config user.name` 为空时，用 `git log -1 --format=%an` / `%ae` 作为 `-c user.name=… -c user.email=…`。
6. 远端 master sha：`gh api repos/<REPO>/commits/master --jq .sha`；写 `buildVersionAsset` 到 `android/app/build/outputs/apk/release/version.json`（sizes 取各 APK 的字节数）；`gh release create v<版本> --repo <REPO> --draft --target <sha> --title v<版本> --notes-file publish/changeLog.md <5 个 APK> <version.json>`；`gh release edit v<版本> --repo <REPO> --draft=false`。
7. `--resume`：跳过 2、3、5（第 4 步签名校验照做），找到草稿后 `gh release upload --clobber` 全部附件，再 `--draft=false`。

- [ ] **Step 1: 写失败的测试** `test/publish/release.test.cjs`：

```js
test('parseReleaseArgs rejects malformed versions', () => {
  for (const bad of [[], ['2.1'], ['v2.1.0'], ['2.1.0', '--bogus']]) assert.throws(() => lib.parseReleaseArgs(bad))
  assert.deepEqual(lib.parseReleaseArgs(['2.1.0', '--dry-run']), { version: '2.1.0', resume: false, dryRun: true })
})
test('isNewerVersion', () => {
  assert.equal(lib.isNewerVersion('2.0.1', '2.0.0'), true)
  assert.equal(lib.isNewerVersion('2.0.10', '2.0.9'), true)
  assert.equal(lib.isNewerVersion('2.0.0', '2.0.0'), false)
  assert.equal(lib.isNewerVersion('1.9.9', '2.0.0'), false)
})
test('bumpFiles bumps version, versionCode, history and changelog without mutating input', () => {
  const input = { pkg: { version: '2.0.0', versionCode: 200 }, versionJson: { version: '2.0.0', desc: '', history: [] },
    changelog: '# log\n\nintro\n\n## [1.8.0](x) - 2025-11-29\n\nold\n', notesMarkdown: '### 新增\n\n- 自动更新\n', version: '2.0.1', date: '2026-12-11' }
  const out = lib.bumpFiles(input)
  assert.deepEqual(out.pkg, { version: '2.0.1', versionCode: 201 })
  assert.deepEqual(out.versionJson, { version: '2.0.1', desc: '新增\n\n- 自动更新', history: [] })
  assert.ok(out.changelog.indexOf('## 2.0.1 - 2026-12-11') < out.changelog.indexOf('## [1.8.0]'))
  assert.equal(input.pkg.version, '2.0.0')
  const next = lib.bumpFiles({ ...input, pkg: out.pkg, versionJson: out.versionJson, version: '2.0.2', notesMarkdown: '- fix' })
  assert.deepEqual(next.versionJson.history, [{ version: '2.0.1', desc: '新增\n\n- 自动更新' }])
})
test('apk names and cert parsing', () => {
  assert.deepEqual(lib.apkNames('2.0.1').at(-1), 'lx-music-mobile-v2.0.1-universal.apk')
  assert.deepEqual(lib.parseCertDigests('Signer #1 certificate SHA-256 digest: 7EB4\nSigner #1 certificate SHA-1 digest: aa\n'), ['7eb4'])
})
test('only the changelog may be dirty', () => {
  assert.deepEqual(lib.dirtyFilesBlockingRelease(' M publish/changeLog.md\n'), [])
  assert.deepEqual(lib.dirtyFilesBlockingRelease(' M publish/changeLog.md\n?? foo.txt\n M src/a.ts\n'), ['foo.txt', 'src/a.ts'])
})
```

- [ ] **Step 2: 运行确认失败** `node --test test/publish/release.test.cjs` → FAIL。
- [ ] **Step 3: 实现** `releaseLib.js`、`release.js`，重置/删除文件，改 `package.json`，删三个 workflow。
- [ ] **Step 4: 验证** 新测试 PASS；`npm run test:logic`、`npm run lint` 全过；`node publish/release.js 2.1` 立即报版本格式错误且 `git status` 无变化。
- [ ] **Step 5: 提交** `feat(release): one-command local release to GitHub that publishes only apks`

---

### Task 6: 模拟器验收（本地假服务器，不碰 GitHub）

不提交任何改动。按备忘 `lx-mobile-emulator-acceptance`：先 `ps -eo pid,lstart,args | grep "[q]emu-system"`，有用户自己的模拟器就先问。

- [ ] **Step 1: 临时构建两个包**（改动用完 `git checkout` 还原）：把 `RELEASES_BASE` 临时改为 `http://10.0.2.2:8765`。
  - 包 A：版本保持 `2.0.0`。
  - 包 B：`package.json` 临时改为 `2.0.1` / `201`。
  - 都用 `./gradlew :app:createBundleReleaseJsAndAssets --rerun assembleRelease -PreactNativeArchitectures=x86_64`，每次构建后把 APK 复制到 scratchpad（第二次构建会覆盖输出目录）。
- [ ] **Step 2: 起假服务器** 在 scratchpad 用 `python3 -m http.server 8765`，目录结构 `latest/download/version.json`（`version: 2.0.1`、两段说明、`sizes.x86_64`）、`download/v2.0.1/lx-music-mobile-v2.0.1-x86_64.apk`（包 B）。
- [ ] **Step 3: 装包 A，逐项截图**（深色、浅色各一遍）：启动自动弹「发现新版本」；忽略 → 重启不再弹；设置行打开 → 显示「取消忽略」→ 点了不关；稍后；立即更新 → 进度条 → 自动调起系统安装（首次会跳「允许安装未知应用」）→ 安装后版本号 2.0.1。
- [ ] **Step 4: 失败路径**：停掉服务器，冷启动不弹窗、设置行显示「检查失败」，打开窗口显示失败和重试；删掉服务器上的 APK，点更新显示「下载失败 / 重试」。
- [ ] **Step 5: 英文 + `font_scale 1.3`** 检查按钮文字不被截断，完事还原 1.0。
- [ ] **Step 6: 还原** `git status` 干净；截图放 `android/app/build/outputs/delivery-20261211-update/`。

---

### Task 7: 发版脚本空跑和远端准备

- [ ] **Step 1: 停用 GitHub 上游 workflow**（spec §6.6 已批准）：`gh workflow disable "Build" -R starkyYourEyes/lx-music-mobile`，同样处理 `"Build Beta"`、`"Publish NPM Version Info"`；`gh workflow list --all` 确认三者为 `disabled_manually`，`Run build test` 仍 active。
- [ ] **Step 2: 空跑** 在 `publish/changeLog.md` 写一段临时说明，`npm run release -- 2.0.1 --dry-run`：前提检查通过、构建、签名校验通过、文件还原；之后 `git checkout -- publish/changeLog.md`，`git status` 干净，GitHub 上无新 Release、无新标签。
- [ ] **Step 3: 签名不符必须拦住** 用 `node -e` 调 `releaseLib.parseCertDigests` 处理 `android/app/build/outputs/apk/debug/` 下 debug 包的 `apksigner` 输出（没有就 `./gradlew assembleDebug -PreactNativeArchitectures=x86_64`），确认和 `EXPECTED_CERT_SHA256` 不等，即 `release.js` 会停下。
- [ ] **Step 4: 前提检查各拦一次**：工作区有无关改动、版本号不大于当前、`changeLog.md` 为空，各跑一次 `npm run release -- 2.0.1 --dry-run`，都在改文件前停下。

---

### Task 8: 第一次真实发版（必须等用户同意）

- [ ] **Step 1:** 问用户：版本号（建议 `2.0.1`）、更新说明内容、是否现在发。
- [ ] **Step 2:** 用户同意后由用户本人或 Claude 运行 `npm run release -- <版本>`。
- [ ] **Step 3:** 验证（spec §8）：`gh release view v<版本>` 有 5 个 APK + `version.json`；`curl -sL .../releases/latest/download/version.json` 返回新版本；`git ls-remote origin` 只多了 `refs/tags/v<版本>` 且指向发布前的远端 master；`gh run list` 无新运行。
- [ ] **Step 4:** 用户在手机上手动装这个版本（第一个带更新功能的版本）。真机自动更新要等下一次发版才能验证，记录在交付说明里。
