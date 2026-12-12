# 手机端自动更新：设计说明

日期：2026-12-11
涉及：手机端（本仓库，分支 `feat/desktop-sync-spotify-ui`）。桌面端这次不做。

## 1. 目的

用户在这台电脑上改完代码、打好包后，要手机端自己发现新版本并完成更新，不用再手动拷 APK。
新版本发布到 GitHub 仓库 `starkyYourEyes/lx-music-mobile` 的 Releases。

## 2. 目标、不做、失败标准

**目标**
- 手机端启动后自动检查一次新版本；App 回到前台且离上次检查超过 6 小时，再检查一次。
- 发现新版本时弹出提示框，显示当前版本、最新版本和更新说明。用户可以选：
  - **忽略此版本**：这个版本以后不再自动弹出；出了更新的版本还会弹。
  - **稍后**：关掉提示框，下次自动检查时再提示。
  - **立即更新**：下载与本机 CPU 架构对应的 APK，提示框里显示进度，下载完自动调起系统安装界面。
- 设置里的「版本」一行随时能打开这个提示框，手动检查更新、取消忽略。
- 更新提示框按这个分支的新界面风格重做（见 §6.5）。
- 这台电脑上一条命令 `npm run release <新版本号>` 完成发布：改版本号、打包签名、在 GitHub 上建 Release 并上传 APK 和 `version.json`。不推任何代码。

**不做**
- 桌面端更新。
- 静默安装。安卓（无 root）要求用户在系统安装界面手点一下，这是系统限制。
- 用 GitHub Actions 在云端打包（用户选了本机发布，签名文件不上传）。
- 在 GitHub 之外另设下载镜像。
- 把本地代码推到 GitHub，或让 GitHub 上的代码和发布的安装包对应。
- 下载前在后台预先下载（用户要先看到提示再决定）。
- 增量更新、热更新 JS bundle。

**失败标准**（即使功能能跑也算失败）
- 手机连不上 GitHub 时，自动弹「检查更新失败」打扰用户。自动检查失败必须静默，下次检查再试；只有手动检查时才显示失败。
- 发布到一半失败，GitHub 上留下一个"最新版"但缺 APK 或 `version.json`，导致手机检查或下载失败。
- 发布出去的 APK 签名和手机上已装的不一样，手机装不上。发布脚本必须在上传前拦住。
- 用户点了「忽略此版本」后，同一版本还在自动弹。
- App 在后台挂了几天，期间发了新版本，手机一直不提示。
- 仍然去上游（lyswhut）的地址检查或下载更新。
- 发版时把本地的提交、分支或文件推到 GitHub。发版只上传安装包和 `version.json`。
- 手机端改发布过程触发了 GitHub 上上游留下的 Actions（失败邮件、向 lyswhut 仓库发通知）。

## 3. 用户已经确认的决定

- 只做手机端，新版本放 GitHub Releases。
- 发布方式选 A：本机一条命令发布，签名文件不离开这台电脑（不选 GitHub Actions）。
- 自动检查；有新版本弹提示框；用户选「忽略此版本」或「立即更新」。
- 更新提示框的界面要按新风格重做。
- 发版只传安装包，不推代码（用户在三种做法里选了 a）。Release 的标签挂在 GitHub 上现有的 master 提交上；Release 页面自带的「Source code」压缩包因此是旧代码，和 APK 对不上，用户接受。
- App 回到前台且离上次检查超过 6 小时也检查一次；「稍后」= 下次自动检查时再提示（用户同意 Claude 的提议）。

## 4. 方案比较

| 方案 | 做法 | 优点 | 代价 |
|---|---|---|---|
| **A. 本机发布（选定）** | `npm run release`：本机打包签名，用 `gh` 建 Release 上传 | 签名文件不出本机；和现在本机打包、模拟器验收的流程一致 | 只能在这台电脑上发版 |
| B. GitHub Actions | 推标签后云端打包发布 | 任何电脑都能发版 | 要把 keystore 存进仓库 secret；本仓库 Actions 从没跑通过，依赖安装、补丁、原生模块都要先在 CI 调通 |

App 怎么知道有新版本，可选的来源：

| 来源 | 结论 |
|---|---|
| **Release 附件 `releases/latest/download/version.json`（选定，Claude 的决定）** | 不占 GitHub API 次数；`latest` 只指向已正式发布（非草稿、非预发布）的 Release；能带历史更新说明 |
| GitHub API `releases/latest` | 匿名每小时 60 次，够个人用，但解析麻烦、没有历史 |
| 仓库里的 `publish/version.json`（raw.githubusercontent.com / jsDelivr） | raw 域名国内常打不开；要求把代码推到 GitHub，和「不推代码」冲突 |

## 5. 现状

- `src/utils/version.js`：上游的「取版本信息 → 按 ABI 下载 APK → 调起安装」代码还在。但地址用 `package.json` 的 `author.name`（仍是 `lyswhut`），并且有 npm、gitee、stsky 等多个上游镜像。
- `src/core/version.ts`：提交 312e2ea 把检查、下载、弹窗全换成了「直接标记为已是最新」（`markUpdateCheckDisabled`）。原实现可以从 `git show 312e2ea^:src/core/version.ts` 找回。
- `src/core/init/index.ts`：312e2ea 删掉了首次进入主页时的 `void checkUpdate()`（原来在 `handlePushedHomeScreen` 里，同意协议之后才调用）。
- `src/navigation/components/VersionModal.tsx`：上游提示框完整保留，已有「忽略 / 关闭 / 更新」三个按钮、下载进度、「后台下载」、下载完「安装」。
- `src/screens/Home/Views/Setting/settings/Version.tsx`：设置里的版本行还在，点击调 `showModal`（现在被改成什么都不做）。
- 忽略版本的存取（`saveIgnoreVersion` / `getIgnoreVersion`）、原生 `installApk`、`REQUEST_INSTALL_PACKAGES` 权限、FileProvider 都在。
- 打包：`android/app/build.gradle` 按 ABI 拆包，每个 ABI 的 versionCode 是 `versionCode * 1000 + ABI 编号`，universal 包是 `versionCode` 本身。现在 `package.json` 是 `2.0.0` / `200`。每个 ABI 包约 14MB，universal 约 29MB。签名用 `android/keystore.properties` 和 `android/app/release.keystore`。
- `publish/`：上游留下的 `version.json`（上游 1.8.0 及历史）、`changeLog.md`、`utils/updateChangeLog.js`（改版本号、versionCode +1、写 CHANGELOG）。`publish/index.js` 只做更新日志这一步，其余发布步骤都注释掉了。
- `.github/workflows/`：上游的 `release.yml`（推 master 时云端打包并发布）、`beta-pack.yml`、`publish-version-info.yml`（Release 发布时向 lyswhut 的仓库发通知）。本仓库 Actions 处于开启状态，但从没运行过，也没有任何 secret。
- GitHub 上的仓库是公开的，没有任何 Release；远端只有 `master`，比本地分支落后 94 个提交。
- 手机上现在装的 2.0.0 没有更新功能，所以**第一个带更新功能的版本要手动装一次**，之后的版本才能自动更新。

## 6. 设计

### 6.1 发布产物（每个 Release）

标签 `v<版本号>`（GitHub 上，指向发布时远端 master 的提交，见 §6.2 第 6 步），标题 `v<版本号>`，正文为本次更新说明。附件：
- `lx-music-mobile-v<版本号>-arm64-v8a.apk`
- `lx-music-mobile-v<版本号>-armeabi-v7a.apk`
- `lx-music-mobile-v<版本号>-x86_64.apk`（模拟器验收要用）
- `lx-music-mobile-v<版本号>-x86.apk`
- `lx-music-mobile-v<版本号>-universal.apk`
- `version.json`

`version.json` 沿用上游格式，App 已经能读：

```json
{ "version": "2.1.0", "desc": "本次更新说明（纯文本）", "history": [ { "version": "2.0.1", "desc": "..." } ],
  "sizes": { "arm64-v8a": 14434298, "armeabi-v7a": 13427378, "x86_64": 14758440, "x86": 14878275, "universal": 29432863 } }
```

`sizes`（字节）是新增的可选字段，由发布脚本写入，只用来在提示框里显示安装包大小。

`publish/version.json` 是它在仓库里的来源，**重置为只含本仓库自己的版本**，丢掉上游 1.x 的历史（Claude 的决定：上游历史对用户没有意义，提示框也不会显示比当前版本旧的条目）。

### 6.2 发布脚本 `npm run release <新版本号>`

用户先把本次更新说明写进 `publish/changeLog.md`，再运行脚本。脚本按顺序：

1. **检查前提**，任何一项不满足就停下，什么都不改：
   - 工作区干净；
   - `gh` 已登录，并且有权限往 `starkyYourEyes/lx-music-mobile` 发 Release；
   - `android/keystore.properties` 存在；
   - 新版本号比 `package.json` 的版本号大；GitHub 上没有这个版本的 Release（草稿除外，见 `--resume`），也没有 `v<版本号>` 标签；本地没有 `local/v<版本号>` 标签；
   - GitHub 上上游留下的 Actions 已停用（见 §6.6），否则停下并提示；
   - `publish/changeLog.md` 不为空，并且和上次发布的说明不同（防止忘了写）。
2. **改版本**：`package.json` 的 `version` 改为新版本号，`versionCode` 加 1；更新 `publish/version.json`（旧的当前版本移进 `history`）和 `CHANGELOG.md`。可复用 `publish/utils/updateChangeLog.js`，但 CHANGELOG 里的对比链接要指向本仓库。
3. **打包**：`android/` 下 `./gradlew assembleRelease`（全部 ABI 加 universal）。要保证 JS bundle 是新打的（见备忘里 `createBundleReleaseJsAndAssets` 可能停在 UP-TO-DATE 的问题），比如加 `:app:createBundleReleaseJsAndAssets --rerun`。
4. **校验签名**：用 `apksigner verify --print-certs` 检查每个 APK 的签名证书 SHA-256，必须等于脚本里写死的期望值（即手机上已装版本的签名，从基线 APK 算出）。不等就停下，不上传。
5. **本地提交**：提交版本号改动（`chore(release): v<版本号>`），打本地标签 `local/v<版本号>` 标记真正打包的提交。**不推送任何东西**（不推提交、分支或标签）。
   本地标签不用 `v<版本号>`（Claude 的决定，和之前说的「同名」不同）：GitHub 上会有一个指向旧 master 的同名标签，本地同名但指向另一个提交时，以后每次 `git fetch` 都会报「would clobber existing tag」。
6. **建 Release**：用 `gh release create v<版本号> --draft --target <远端 master 当前提交>` 建草稿并上传全部附件，全部成功后再 `gh release edit --draft=false` 正式发布。远端标签在正式发布时由 GitHub 在那个已公开的提交上创建，不会带上任何本地提交。草稿不会被 `latest` 指到，所以中途失败不会影响手机端。
7. **失败处理**：第 3、4 步失败时，撤销第 2 步的文件改动。第 5 步之后失败时，保留本地提交和标签，提示用户用同一个命令加 `--resume` 继续：跳过已完成的步骤，找到已有的草稿补传附件再正式发布。

脚本不需要交互。它会在 GitHub 上公开发布，所以由用户自己运行（或用户明确让 Claude 运行）。

### 6.3 App 检查更新

- 版本信息地址：`https://github.com/starkyYourEyes/lx-music-mobile/releases/latest/download/version.json`（GitHub 会跳转到实际文件，`fetch` 会自动跟随跳转）。
- APK 地址：`https://github.com/starkyYourEyes/lx-music-mobile/releases/download/v<版本号>/lx-music-mobile-v<版本号>-<abi>.apk`，`abi` 取本机 `Build.SUPPORTED_ABIS`（按系统偏好排序）里第一个我们有拆分包的（arm64-v8a、armeabi-v7a、x86_64、x86），都没有才用 universal。（实现时修正：原写法按我们固定的顺序挑，x86_64 模拟器同时列出 arm64-v8a 用于转译，会被错挑成 ARM 包）。`react-native-fs` 的下载会跟随 301/302/307/308 跳转。
- 仓库所有者和仓库名放进一个常量（如 `src/config/constant.ts`），不再从 `package.json` 的 `author` 取。去掉所有上游镜像地址。
- 版本比较用现有的 `compareVer`。

### 6.4 App 行为

恢复 312e2ea 之前 `src/core/version.ts` 的逻辑，并做以下修改：

- **启动检查**：恢复 `handlePushedHomeScreen` 里首次进入主页、且已同意协议后的 `void checkUpdate()`。
- **回到前台再检查**：App 从后台回到前台时，如果离上次自动检查（不论成败）已超过 6 小时，再自动检查一次。上次检查时间只存在内存里即可，进程重启时本来就会检查。正在下载或已下载完时不检查。
- **自动检查失败**：静默，不弹窗。去掉上游「每 7 天弹一次检查失败」的逻辑。设置里的版本行显示失败状态即可。
- **发现新版本**：版本号等于已忽略的版本时不自动弹出；提示框已经开着时不重复弹；否则弹出提示框。「稍后」只是关掉提示框，下次自动检查（启动或 6 小时后回到前台）发现同一版本时再弹。
- **手动检查**：从设置的版本行打开提示框（恢复 `showModal`）。每次打开都重新检查一次（Claude 的决定：播放器进程常驻好几天，旧结果可能已过时），正在下载或已下载完时除外。手动检查失败时提示框显示失败和「重试」。
- **提示框按钮**：「忽略此版本 / 稍后 / 立即更新」。已忽略的版本按钮变成「取消忽略」。界面见 §6.5。
- **下载中**：显示进度，可「后台下载」关掉提示框，下载继续，设置的版本行显示进度。
- **下载完成**：自动调起系统安装界面，提示框保留「安装」按钮，用于用户取消了安装界面后再次调起。
- **下载失败**：提示框显示失败和「重试」。
- 文案（简中、繁中、英文）里提到上游或「项目地址」的，改为指向本仓库 Releases 页面或去掉。

### 6.5 更新提示框的界面（用户要求重做）

现在的 VersionModal 还是上游旧样式：旧的 `ModalContent` 外壳、标题带 emoji（「🌟 发现新版本 🌟」）、三个一样的强调色按钮、进度只是一行百分比文字。这个分支的其他界面已经按 2026-12-09 的重设计规范（`docs/superpowers/specs/2026-12-09-desktop-sync-spotify-redesign-design.md` U0、U11）改成了新风格，提示框要跟上。以下是 Claude 的提议：

- 外壳换成新风格的 `Dialog`（`src/components/common/Dialog.tsx`），按钮用 `DialogActions`（和 `FeedbackDialog` 一样）。文字用 `components/ui/Text`，尺寸、间距、圆角都用 `components/ui/tokens`。深色/浅色和强调色跟随主题。
- 标题去掉 emoji：「发现新版本」「正在下载」「下载完成」「已是最新版本」「检查更新失败」「下载失败」。
- 版本行：`2.0.0 → 2.1.0`，新版本号用强调色，下面一行次文字显示安装包大小（有的话）。
- 更新说明放在可滚动区域，用正文字号；跨了多个版本时，按版本分段显示（每段一个小标题加说明），最新的在上面。
- 按钮：「忽略此版本」「稍后」为次按钮，「立即更新」为主按钮（强调色底）。已忽略时左边按钮变「取消忽略」。
- 下载中：更新说明区域保留，按钮区上方加一条进度条（灰色底槽，强调色填充，圆角），旁边显示 `12.3 MB / 14.1 MB`。按钮变为「后台下载」（次）和灰掉的「下载中…」（主）。
- 下载完成：主按钮变「安装」。
- 失败：标题下一行用次文字说明原因，主按钮为「重试」。
- 设置里的「版本」行沿用现有 `SettingRow`，说明文字去掉 emoji：例如「有新版本 2.1.0」「正在下载 45%」「已是最新」「检查失败」。

发现新版本时大致是这样：

```
┌──────────────────────────────────┐
│ 发现新版本                        │
├──────────────────────────────────┤
│ 2.0.0 → 2.1.0          (强调色)  │
│ 安装包 14.1 MB          (次文字)  │
│                                  │
│ 2.1.0                            │
│ · 新增：自动检查更新              │
│ · 修复：……                       │
│ 2.0.1                            │
│ · ……                (可滚动)     │
├──────────────────────────────────┤
│ [忽略此版本]  [稍后]  [■立即更新■] │
└──────────────────────────────────┘
```

下载中：

```
│ ████████████░░░░░░  12.3 / 14.1 MB │
│ [后台下载]            [下载中…]     │
```

安装包大小：`version.json` 里可以按 ABI 带上文件大小（发布脚本写入），App 显示所选 ABI 那个；没有就不显示这一行。

### 6.6 清理上游的云端发布配置

GitHub 上的 master 带着上游的 `release.yml`（Build，推 master 时云端打包并自动打标签）、`beta-pack.yml`（Build Beta）、`publish-version-info.yml`（Publish NPM Version Info，Release 发布时向 lyswhut 的仓库发通知），四个 workflow 在 GitHub 上都是 active。因为 Release 标签挂在远端 master 上，每次发版都会触发 Publish NPM Version Info，它缺 secret 会失败并给用户发失败邮件。

- **在 GitHub 上停用**（一次性，实现时做，用户批准本设计即同意这一步）：`gh workflow disable` 停用 Build、Build Beta、Publish NPM Version Info。这只改仓库设置，不推代码。Run build test（只在 PR 到 dev 时跑）保留。发布脚本的前提检查确认这三个仍是停用状态。
- **本地也删掉**这三个文件（Claude 的决定），免得用户哪天推 master 时又带回来。

## 7. 留给实现者决定的

- 发布脚本用 Node 还是 shell，放在 `publish/` 下怎么组织；`--resume` 怎么记住进度。
- 期望签名证书 SHA-256 的值从基线 APK（`/home/zh/BaiduNetDiskDownload/lx-music-mobile/android/app/build/outputs/apk/release/`）算出后写进脚本。
- `apksigner` 的路径从 `~/Android/Sdk/build-tools/` 里找。
- `src/utils/version.js` 是保留 JS 还是顺手改成 TS。
- 纯逻辑部分（地址拼接、版本比较、是否该弹窗、ABI 选择）加 `test/**/*.test.cjs` 单元测试，用现有的 `npm run test:logic` 跑。

## 8. 验收

- 提示框各状态（发现新版本、已忽略、下载中、下载完成、失败、已是最新）在深色和浅色下各截一张图，和 §6.5 的草图及其他新风格对话框对照；英文加 1.3 倍字号检查按钮文字不被截断。
- 单元测试覆盖：该弹/不该弹（新版本、已忽略、已是最新、检查失败、提示框已开着）、回到前台是否该再查（不到 6 小时、超过 6 小时、下载中）、地址拼接、ABI 选择。
- 发布后在 GitHub 上确认：没有新的分支或提交被推上去，`v<版本号>` 标签指向发布时的远端 master，Actions 里没有新运行。
- 发布脚本的前提检查和签名校验，在不推送的情况下验证（例如故意用 debug 签名，脚本必须停下）。
- 端到端：模拟器装上带更新功能的版本，再真实发布一个更高的版本到 GitHub，看模拟器启动后弹窗、忽略、取消忽略、下载、调起安装、装完版本号变化。真实发布要用户点头后才做。
- 手机首次手动装上带更新功能的版本后，用户在真机上确认一次。
