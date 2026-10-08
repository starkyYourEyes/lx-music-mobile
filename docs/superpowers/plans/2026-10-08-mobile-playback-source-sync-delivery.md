# 手机端播放与音源同步交付记录

日期：2026-10-08。实施仓库：`D:/projects/lx-music-mobile`，分支：`codex/mobile-playback-source-sync`。

## 交付范围

- 增加五个平台的独立音源选择；平台指定源替代全局主源，随后只使用显式启用的备用源，并保持顺序和去重。
- 内置 GD 音乐台，只声明网易云音频地址能力，支持 128k、192k、320k、FLAC、Hi-Res。默认不会自动选中。
- 播放、下一首预加载和现有下载 URL 解析共用注册表及选择规则；本地文件、WebDAV、封面和歌词保留现有入口。
- 接入已有下一首缓冲实现，稳定播放 5 秒后准备下一首，最多记录 5 首歌曲失败；源限流、配置问题、断网和取消不作为歌曲失败累计。使用 TrackPlayer 缓存，关闭缓存时只能复用解析结果。
- 完善独立音源页：主源、五个平台、备用源增删/启停/排序、自定义脚本管理、GitHub 分组和原有同步入口；新增文案覆盖简体、繁体和英文。
- 修复两处验证发现的问题：无关设置更新不再误使播放会话失效；较慢的全局主源初始化完成不会取消已在使用的平台源。修复原生冷校验绑定停止服务时一直等待的问题。

GD 提供方及接口说明：<https://music-api.gdstudio.xyz/>。请求端点为 `https://music-api.gdstudio.xyz/api.php`；请求只包含类型、平台、数字歌曲 ID 和音质，不携带账号 Cookie 或授权头。整个应用共享滚动 5 分钟 50 次额度，最后 5 次仅供前台播放，429 后暂停该源 5 分钟。完整请求和响应体读取限时 8 秒，JSON 上限 1 MiB；React Native 的非流式 fetch 在读取后检查体积。返回音质未知时保持 `null`，GD URL 不写入账号持久缓存。

## 代码与原工作区

起点为手机 `8b6d2f5`、桌面 `83f64d07`。桌面仅作为只读参考。完整差异、未跟踪文件、SHA-256 和恢复副本保存在证据目录的 `baseline/`。

| 提交 | 内容 |
| --- | --- |
| `7684d29` | 平台设置归一化、内置源身份及备份恢复规则 |
| `bca70cd` | GD 请求、共享额度、注册适配及独立测试 |
| `f73b5a5` | 播放/下载路由、初始化和源生命周期 |
| `136c5b6` | 独立音源设置页、原有管理入口和三语文案 |
| `f102cfa` | 预加载预留、共享原生缓存、冷校验修复及原生验收 |

原工作区已有的预加载调度、播放器队列及共享缓存代码按本次范围整合，未重写第二套状态机。与本任务无关的界面改动继续保留为未提交修改；混合文件仅提交音源和预加载补丁，播放栏样式默认值及其他 `ui_*` 文案未混入提交。桌面基线的 41 个文件 SHA-256 均保持一致，手机基线发生变化的文件仅属于本任务范围，见 `preservation.json`。没有推送或合并。

## 验证证据

证据目录：`D:/projects/lx-music-mobile/android/app/build/outputs/source-sync-20261008/`（Git 忽略目录，包含测试设备原数据，请只在本机保留）。

| 检查 | 结果 | 证据 |
| --- | --- | --- |
| 基线预加载 | 24 项通过，退出码 0 | `baseline-preload.log` |
| 基线全量逻辑/类型/检查 | 150 项通过，tsc/lint 退出码 0 | `baseline-{logic,tsc,lint}.log` |
| 最终 `npm run test:logic` | 173 项通过、0 失败，退出码 0 | `final-logic.log` |
| 最终 `npx tsc --noEmit` | 退出码 0 | `final-tsc.log` |
| 最终 `npm run lint` | 退出码 0；仅旧浏览器映射数据库提示 | `final-lint.log` |
| Android instrumentation | 8 Keystore、10 SQLite、3 QuickJS、3 Media3 检查通过；共享缓存/关闭缓存验收通过，退出码 0 | `native-checks-accepted-final.log` |
| 真实 Android 平台路由 | QQ 当前歌与网易云下一首分别请求指定脚本；预加载时播放次数仍为 1，切歌后为 2 | `playback-routing-delivery.log`、`controlled-requests.jsonl` |
| 关闭缓存 | 播放、下一首、暂停、恢复、熄屏、快速切歌均通过；不宣称字节缓存命中 | `playback-uncached.log` |
| 主源返回 HTML，备用源接续 | 媒体验证拒绝主源，备用脚本播放成功；暂停期间统计不变，后台恢复无重复计数 | `playback-fallback.log` |
| 源 UI | 指定网易云为 GD；备用源添加/禁用/排序/移除；重启保留平台配置和禁用状态 | `wy-saved.png`、`fallback-*.png`、`ui-saved.db`、`restarted-settings.png` |
| 现有管理可达性 | 脚本管理弹窗、导入按钮、GitHub 分组、拉取/推送及合并/覆盖入口均可达 | `management{2,3}.png`、`management-modal.png` |
| 布局 | 英文/繁体浅色、简体深色、横屏及系统字体 1.3 倍检查 | `final-settings.png`、`zh-dark-large.png`、`zh-landscape.png`、`tw-source.png` |

纯逻辑覆盖：旧配置升级、权威注册列表/尚未加载的区别、删除/替换/恢复、GD 质量降级和未知质量、HTTP 403/429/504、响应上限、取消迟到结果、共享限流和前台保留额度、下载用途及音质、会话世代、预加载五秒和五首上限、随机/循环/稍后播放/FM/一起听队列预留。`task*-red.log` 和设置/初始化回归的 `*-red.log` 保存了修复前的失败。

受控媒体是本机 HTTP 服务提供的 WAV，不包含真实账号或付费音频。每轮使用唯一 URL，避免旧缓存使网络请求断言失真。实际播放统计取自设备 SQLite；快速切歌额外确认最终歌曲已被播放器接受。最终平台路由流程共 9 次媒体请求（QQ 路径 5 次、网易云路径 4 次，包含验证和 Range 加载），首次网易云请求晚于首次当前歌曲请求 6.024 秒；关闭缓存流程 9 次，错误主源回退流程 14 次（其中错误媒体 5 次）。见 `request-summary.json`；这些网络计数不等于播放次数。原生缓存验收结果和最终安装信息见下文。

设备删除测试使用仅含 3 个合成脚本的临时目录，删除当前主源后，全局主源为空、QQ 平台覆盖清除、备用源只保留 GD，网易云 GD 覆盖不变，见 `ui-deletion-result.json`。在线导入输入弹窗可正常打开，见 `online-import-input.png`。

## GD 真实联网结果

本机生产适配器请求歌曲 `265282`、128k，在 8 秒后以 `kind=timeout` 结束；第二次 curl 连接检查同样超时（HTTP 000，约 8.01 秒）。模拟器使用实际 Release 应用、空全局主源、网易云指定内置 GD，在未登录状态下也显示 `GD request timed out`，日志保留 `scope=source`。没有记录账号凭据。

证据：`gd-live.json`、`gd-device.log`、`gd-device-result.png`。**真实 GD 音频加载和进度推进尚未通过**，不能用单元测试或合成媒体代替该结论。接口恢复可用后才可补记。

## 构建与设备

环境：JDK 21，Android SDK `D:/env/android`，AVD `LX_Phase1_API30`，设备 `emulator-5556`（API 30，x86_64）。构建使用现有项目签名配置，不增加依赖。

```powershell
$env:JAVA_HOME='D:/env/java/jdk21'
$env:NODE_OPTIONS='--max-old-space-size=1024'
./gradlew.bat assembleRelease assembleReleaseAndroidTest '-PreactNativeArchitectures=arm64-v8a,x86_64' --console=plain --max-workers=2 --no-daemon '-Dorg.gradle.jvmargs=-Xmx1536m -XX:MaxMetaspaceSize=512m' -I app/build/outputs/source-sync-20261008/limit-workers.gradle
```

忽略目录内的 init script 仅把 Metro worker 限制为 2，并检查当前 Gradle 项目存在 `:app` 后才应用。此前 Windows 虚拟内存不足导致一次构建中断，已改用受限 worker/堆并关闭模拟器后构建；失败不计为通过。


### 最终产物

最终完整构建退出码 0，耗时 1 分 58 秒，见 `build-accepted.log`。原生测试使用 TrackPlayer 实际使用的 `setPlayWhenReady`，并在释放数据源后读取缓存计数。Release 混淆规则保留缓存事件接口及注册方法，避免仅由测试实现的回调被整段优化移除；最终验收以 `build-accepted.log` 的双架构重建和对应安装为准。

产物目录：`D:/projects/lx-music-mobile/android/app/build/outputs/apk/release/`。

| 文件 | 字节 | SHA-256 |
| --- | ---: | --- |
| `lx-music-mobile-v2.0.0-arm64-v8a.apk` | 14335221 | `d6514af07a7a537b75c9447c3fd5c65b7e215f935ce092f536af2068c5355750` |
| `lx-music-mobile-v2.0.0-universal.apk` | 29305758 | `e1d1ab56e9ff86ec741139123e6b176fd88749544a3fd0cef4480e61411220f6` |
| `lx-music-mobile-v2.0.0-x86_64.apk` | 14659350 | `107744ebf4208f194ef51da09e2232813d4b8dc5912b880c37f2cc70a44ef463` |

从最终安装的设备拉取 `base.apk`，哈希与上表 x86_64 包完全一致。arm64 使用 `apksigner verify --verbose --print-certs` 验证通过（退出码 0，v1/v2 签名），证书 SHA-256 为 `7eb490da17106734701587f44631e5ccbbc37dd2d9ced02614d002d69850d020`，见 `signature-arm64.log`、`apk-hashes.json`。

### 原生共享缓存与数据恢复

原生验收连接实际 TrackPlayer 服务及 `LocalPlayback.enableCaching` 工厂：预加载实际请求 1 次，后续播放器完整播放 2 秒 WAV，读取 **176,444 缓存字节**、新增网络请求 **0 次**。关闭缓存后暖缓存操作没有网络请求，但前台媒体验证仍成功。原生测试不申请播放音频焦点；未通过解析 URL 或 HEAD 请求推断缓冲成功。日志见 `native-checks-accepted-final.log`。

最终安装确认后，强制停止应用并恢复测试前全部 9 个数据库文件；逐文件回读 SHA-256 均与备份相同。恢复 **21 个原音源、2 个用户歌单**，合成脚本已移除，字体比例恢复未设置状态、屏幕旋转恢复竖屏。结果保存在 `device-restoration.json`；测试 HTTP 服务已停止。APK 保留为最终版本，应用停在未运行状态，未要求用户代测。

## 验证边界

- arm64 包可构建和验签，但未在实体 arm64 手机运行；厂家后台限制、长时间 Doze、长时间稳定性未覆盖。
- 随机/循环/稍后播放/FM/一起听主要由逻辑队列回归覆盖，未宣称每一种模式都完成真实联网设备验证。真实账号、跨设备推送、GitHub 在线更新及 WebDAV 服务器没有新增端到端验证，保留原有行为测试和入口。
- 真实 GD 服务当前超时；未声明其实际音频可用。
- 完整下载管理、任务持久化、WebDAV 上传和音效仍属于第四阶段待办。本次仅统一已有下载 URL 解析。
