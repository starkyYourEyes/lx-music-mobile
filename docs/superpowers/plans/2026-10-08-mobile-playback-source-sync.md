# 手机端预加载与音源配置同步实施计划

> **For agentic workers:** 执行时使用 `superpowers:executing-plans` 按任务推进；若用户选择子 agent 执行，再使用 `superpowers:subagent-driven-development`。以下勾选项用于记录实际完成情况。

**Goal:** 在原手机项目中完成下一首缓冲增强、按平台指定音源、GD 音乐台接入和独立音源设置页的功能对齐。

**Architecture:** 延续手机端播放会话、QuickJS 运行池和 Media3 播放器，增加内置源与脚本源共用的注册及解析接口。播放、预加载和现有下载 URL 解析调用同一选择规则；界面只保存配置、展示能力与状态。

**Tech Stack:** React Native 0.73.11、TypeScript、Android Java／Media3、现有 SQLite／Keystore、Node 原生逻辑测试工具；默认不增加依赖。

日期：2026-10-08。状态：功能实现及自动化验收已执行；真实 GD 接口超时，部分真实账号/设备场景未覆盖。详见[交付记录](./2026-10-08-mobile-playback-source-sync-delivery.md)。原有无关界面改动继续保留。

## 1. 基线、范围与路线

| 项目 | 本次核对基线 | 当前工作区情况 |
| --- | --- | --- |
| 手机 | `8b6d2f5`，`D:/projects/lx-music-mobile` | 包含未提交的界面优化、预加载调度、原生共享缓存和相关测试，实施必须保留 |
| 桌面参考 | `83f64d07`，`D:/projects/lx-music-desktop` | 平台指定音源、GD 音乐台、音源设置调整包含未提交内容，不能只读取 HEAD |

已核实的手机现状：

- `src/core/player/nextPreload.ts`、`preloadScheduler.ts`、`preloadState.ts`、`preloadResource.ts` 和对应测试已有工作区实现，应先验证再补齐。
- `settings/Source/index.tsx` 和 `Setting/Main.tsx` 已有独立音源页入口。当前仍复用 `Basic/Source.tsx`，本任务是完善已有页面。
- `src/core/music/orderedSource.ts` 只从自定义脚本列表选择源；内置源列表目前为空。GD 不能仅靠增加一个下拉选项接入。
- 手机已有 `192k` 音质类型，但有序音源尝试和音质设置没有完整纳入该档位。
- 完整备份会排除设备音源偏好；恢复时当前仅按脚本 ID 清理主源／备用源，需要识别内置源和新增平台配置。

推荐采用“扩展手机端现有解析接口”的路线：复用已完成的会话、原生播放器与预加载，实现统一音源注册和选择。仅复制桌面设置页面会漏掉手机内置源解析；整体搬迁 Electron 播放框架则需要重写原生播放、缓存和后台生命周期，超出本次范围。

### 全局约束

- 实施位置为 `D:/projects/lx-music-mobile`；桌面仅作为参考。
- 不混入本轮之外的界面改动；不得使用 `reset --hard`、清空工作区或按旧 HEAD 覆盖现有文件。若使用隔离工作树，必须包含经确认的当前工作区代码，不能只从旧提交开始。
- 升级保留现有主源、备用源顺序、禁用状态、脚本内容、GitHub 来源和账号凭据。GD 默认不自动成为主源或备用源。
- 不改变平台登录协议、凭据存储、GitHub 固定快照校验或歌单同步权限。
- 继续区分目标音质、请求音质和接口返回音质；未知返回音质保持未知。
- 下一首缓冲不产生播放次数、历史、音频焦点或第二条播放通知，不承诺无缝播放／交叉淡化。
- 本轮覆盖现有下载 URL 解析的一致性，完整下载任务管理、WebDAV 上传、性能设置和音效继续留在第四阶段待办。
- 由开发侧完成逻辑测试、构建和可自动化设备验证；不要求用户下载 APK 后代测。没有实际执行的环境或外部接口不记为通过。

## 2. 统一行为约定

### 音源选择

新增 `common.apiSourceByPlatform: Partial<Record<LX.OnlineSource, string>>`，默认 `{}`。支持 `kw / kg / tx / wy / mg` 五个平台。

每次解析按歌曲原始平台生成固定顺序：

1. 已有效配置的平台指定源；未指定或配置已失效时使用全局主源。
2. 已启用的全局备用源，按用户顺序。
3. 去重并跳过不存在或能力明确不支持的源。备用源的禁用状态仅约束其备用角色，不禁用用户另行选作主源或平台指定源的同一个源。

平台指定源替代此次解析的全局主源，不把全局主源额外插入备用顺序。用户若需要它作为备用，须显式配置。能力不支持时转入后续候选；不能在每次候选平台变化时重新递归选择主源。

本地文件和 WebDAV 可直接播放时继续走原路径；本地音乐已有的在线匹配回退在取得在线候选后才应用平台规则。选定平台源不改变歌曲所属平台、搜索来源和远端歌单身份。

设置变更取消旧解析及预加载、使旧 URL 结果失效；已被播放器接受且正在输出的歌曲继续播放。源列表尚未读取完成时不清除保存的选择；仅在列表完整加载、明确删除或替换之后协调配置。

### GD 音乐台

- 内置 ID 固定为 `gdstudio`；首期能力仅声明网易云 `wy` 的 `musicUrl`。
- 公共端点：`https://music-api.gdstudio.xyz/api.php`，参数 `types=url`、`source=netease`、数字歌曲 ID 和 `br`。
- 请求音质映射：`128k→128`、`192k→192`、`320k→320`、`flac→740`、`flac24bit→999`。
- 空地址才按低于或等于目标音质的顺序继续；HTTP 错误、限流、无效 JSON、超时不触发连续降级请求。保留现有歌曲匹配流程，但不给 GD 声明其他平台能力。
- 使用整个应用共享的 5 分钟／50 次请求额度，包含每次降级及预加载请求；多个组件不能各建一套计数。429／服务端限流让该源暂停新请求，不靠重建实例绕过。剩余 5 次额度仅供前台播放使用；预加载和下载均不得消耗这部分保留额度。前台也必须遵守总上限；不需要额外重试定时器。
- 每次请求及读取响应体合计最长 8 秒，JSON 响应体上限 1 MiB。取消必须及时拒绝等待，即使底层请求没有及时中断，也不能提交迟到结果。
- 不发送网易云／QQ Cookie、授权头或账号信息；不要求登录。展示 GD 提供方链接、支持范围和限流说明，保留接口使用声明。
- 返回地址须为有效 HTTP(S) URL，不能含用户名／密码。经过现有 Media3 媒体验证后才播放或短时复用；不进入平台账号 URL 持久缓存。缺少可信 `br` 时 `quality=null`，不把请求档位当作真实返回值。

### 下一首缓冲

- 保留“提前缓冲下一首”和“播放失败自动切歌”两个开关，默认延续当前工作区的开启设置。
- 当前歌曲稳定播放 5 秒后才准备下一首；暂停、等待、跳转及切歌重新判断稳定状态，断网暂停预加载，恢复网络后允许重试。
- 同时只保留一个下一首资源，验证与缓冲总体遵守原生模块最多两个任务的限制。复用 TrackPlayer 的缓存，不增加独立无限缓存。
- 顺序、随机、单曲循环、稍后播放、连续推荐和一起听沿用原队列规则；预加载只预留，不提前消费队列或改变随机结果。
- 自动切歌开启时，歌曲本身不可播放才计入当前轮次的失败集合；同一歌曲只计一次。连续 5 首失败后停止查找，当前歌曲正常播完。
- 断网、取消、源整体限流和源配置失效不等于 5 首歌曲不可用，不将其批量记入歌曲失败集合。自动切歌关闭时，选到该歌仍允许前台重新解析。
- 手动选择歌曲可重新尝试；新歌曲稳定播放后清理上一轮失败状态。切换平台配置、源更新或账号世代变化不能让旧预加载重新进入播放器。
- 当用户关闭播放缓存时，只能复用解析结果；界面和交付记录明确说明无法保证字节缓冲复用。

## 3. 任务 0：保留基线并验证已有预加载

**文件：** 本任务首先只读两端工作区；证据写入手机端忽略目录 `android/app/build/outputs/source-sync-20261008/`。

- [x] 记录两端提交号、tracked diff 和未跟踪文件清单及 SHA-256；将实施会触及的已有未提交文件保存恢复副本。记录桌面 GD／平台选择文件的实际内容哈希。
- [x] 确认没有其他执行任务同时写上述播放和设置文件，采用一个写入负责人；预加载已有文件按现状保留。
- [x] 运行以下基线检查，区分已有失败与本轮回归，保存命令、退出码与日志：

```powershell
node --test test/core/player/preload.test.cjs test/core/player/preloadPlayback.test.cjs
npm run test:logic
npx tsc --noEmit
npm run lint
```

- [x] 在不改变功能代码的前提下确定后续工作分支 `codex/mobile-playback-source-sync`，保留所有已有改动；只提交明确归属于本轮的文件或补丁。

**完成条件：** 已有预加载实现、界面修改和桌面参考均可恢复；基线检查状态明确。

## 4. 任务 1：平台音源设置模型与统一注册

**新增文件：**

- `src/core/music/sourceSettings.ts`：纯配置选择、归一化与删除后的协调逻辑。
- `src/core/music/sourceRegistry.ts`：统一提供内置源与脚本源的 ID、能力和解析适配。
- `test/core/music/sourceSettings.test.cjs`。

**修改文件：** `src/config/defaultSetting.ts`、`src/types/app_setting.d.ts`、`src/config/setting.ts`、`src/core/userApi.ts`、`src/core/backup/fullHelpers.js`。

**接口：**

```ts
export interface SourceSettings {
  'common.apiSource': string
  'common.apiSourceByPlatform': Partial<Record<LX.OnlineSource, string>>
  'player.fallbackSources': string[]
  'player.disabledFallbackSources': string[]
}
export function getOrderedSourceIds(
  setting: SourceSettings, platform: LX.OnlineSource,
  availableIds: ReadonlySet<string>,
): string[]
export function normalizeSourceSettings(
  setting: SourceSettings, availableIds?: ReadonlySet<string>,
): SourceSettings
```

`availableIds` 未提供表示注册列表尚未权威加载，只清理字段格式和重复项，不清除脚本引用。归一化返回新对象，不修改调用方输入。

- [x] 先添加平台覆盖、默认继承、去重、备用禁用不影响主源、空注册加载状态、源删除和旧设置升级的失败用例。
- [x] 用以下代表性断言固定“平台主源 + 显式备用”的含义：

```js
const assert = require('node:assert/strict')
const test = require('node:test')
const load = require('../../helpers/load-ts-module.cjs')
const { getOrderedSourceIds } = load('src/core/music/sourceSettings.ts')
test('platform source overrides global source without inserting it again', () => {
  const setting = {
    'common.apiSource': 'user_api_A',
    'common.apiSourceByPlatform': { wy: 'gdstudio' },
    'player.fallbackSources': ['gdstudio', 'user_api_B', 'user_api_B'],
    'player.disabledFallbackSources': [],
  }
  const ids = new Set(['gdstudio', 'user_api_A', 'user_api_B'])
  assert.deepEqual(getOrderedSourceIds(setting, 'wy', ids), ['gdstudio', 'user_api_B'])
  assert.deepEqual(getOrderedSourceIds(setting, 'tx', ids), ['user_api_A', 'gdstudio', 'user_api_B'])
})
```

- [x] 添加默认 `{}` 和格式校验；保留手机现有备用源字段名，避免迁移桌面字段导致旧设置丢失。
- [x] 在源删除、GitHub 替换、同步覆盖和完整恢复后统一协调配置。内置 ID 从注册表获取；不把 GD 当作未恢复的脚本删除。
- [x] 继续保持平台配置为设备本地偏好，普通跨设备备份／源同步不强制应用对端选择；恢复后过滤仅已不存在的本机脚本引用。
- [x] 执行 `node --test test/core/music/sourceSettings.test.cjs test/core/phase3/reliability.test.cjs`，检查行为和旧备份兼容后提交本任务。

**完成条件：** 配置升级、删除及恢复规则可独立测试，旧用户音源顺序保持。

## 5. 任务 2：GD 公共接口与内置源注册

**新增文件：** `src/utils/musicSdk/gdstudio.ts`、`test/core/music/gdstudio.test.cjs`。

**修改文件：** `src/utils/musicSdk/api-source-info.ts`、`src/utils/musicSdk/api-source.js`、任务 1 的 `sourceRegistry.ts`。

**接口：** 不导入桌面的 Electron／Node 请求实现，使用可注入的移动端请求函数和时钟：

```ts
export type GdErrorKind = 'unsupported' | 'rateLimit' | 'http' | 'network' |
  'timeout' | 'invalidResponse' | 'emptyUrl' | 'cancelled'
export interface GdResult {
  url: string
  quality: LX.Quality | null
  requestedQuality: LX.Quality
  persistentCache: false
}
export function createGdStudioClient(options: {
  fetchImpl: typeof fetch
  now: () => number
}): {
  resolve(songId: string, quality: LX.Quality, options: {
    purpose: 'play' | 'preload' | 'download'
    signal?: AbortSignal
  }): Promise<GdResult>
}
```

生产注册只创建一个实例，主源、备用源、平台指定源和预加载共用额度。分类错误使用 `kind: GdErrorKind`；取消单独传播，不能被包装成歌曲失败。

- [x] 使用注入响应先写请求参数、音质映射、只向下降级、取消和限流用例，确认预期失败。
- [x] 复用桌面已核对的接口字段，实现 8 秒完整请求超时、大小校验、HTTP 状态处理、URL 校验和共享限流。
- [x] 测试：`320k` 返回空后只尝试 `192k→128k`；HTTP 429／403／504 不逐级重试；第 46 次背景请求不发出，但前台可使用剩余 5 次额度，第 51 次任何请求都不发出；窗口到期释放相应额度；取消后不再降级。
- [x] 测试返回 `br=192` 显示 `192k`，无 `br` 为未知；不发送 Cookie；原生请求忽略 abort 时外层仍及时结束。
- [x] GD 只注册 `wy/musicUrl`，不加载 QuickJS、不替换自定义脚本；来源说明放入设置页及交付文档。
- [x] 执行 `node --test test/core/music/gdstudio.test.cjs`，通过后提交本任务。

**完成条件：** GD 请求、取消、额度和质量语义有独立行为测试，注册信息可供界面和解析器共用。

## 6. 任务 3：接通所有播放入口与平台配置失效处理

**修改文件：**

- `src/core/music/orderedSource.ts`、`playbackSession.ts`、`online.ts`、`local.ts`、`download.ts`、`utils.ts`。
- `src/core/apiSource.ts`、`src/core/userApi.ts`、`src/core/init/userApi/index.ts`。
- `src/core/player/player.ts`、`src/utils/musicSdk/api-source.js`。
- `src/screens/Home/Views/Setting/settings/Player/PlayHighQuality.tsx`。

**新增测试：** `test/core/music/sourceRouting.test.cjs`。

**统一适配接口：** 在 `sourceRegistry.ts` 定义，内置 GD 和现有脚本运行器分别实现：

```ts
export interface SourceResolution {
  url: string
  headers?: Record<string, string>
  quality: LX.Quality | null
  requestedQuality: LX.Quality
  persistentCache: boolean
}
export interface PlaybackSourceAdapter {
  id: string
  fingerprint: string
  capabilities(signal?: AbortSignal): Promise<Partial<Record<LX.OnlineSource, LX.Quality[]>>>
  resolve(song: LX.Music.MusicInfoOnline, quality: LX.Quality, options: {
    purpose: 'play' | 'preload' | 'download'
    signal?: AbortSignal
  }): Promise<SourceResolution>
}
export function getSourceAdapter(id: string): PlaybackSourceAdapter | null
```

- [x] 先写真实入口用例：网易云走 GD、QQ 走其指定脚本、未指定平台走全局主源；只装内置源也能开始播放；全局主源初始化失败不阻止有效的平台指定源。
- [x] 将 `orderedSource` 的“只查脚本列表”改为统一注册；选定源 ID 后保持串行能力判断和现有候选匹配。
- [x] 将调用用途从播放、预加载和下载入口透传到适配器。源整体限流／服务不可用时直接尝试下一个备用源，不再对该源遍历歌曲候选；保留错误分类供预加载判断，不能最终全部包装成“歌曲不可播放”。
- [x] 统一质量阶梯为 `flac24bit→flac→320k→192k→128k`；GD 不因旧搜索结果缺少 `_qualitys` 而被提前判为不支持，实际接口响应决定可用性。
- [x] 接入 `common.apiSourceByPlatform` 的设置变更监听，更新会话世代并取消旧解析和预加载。审查 `global.lx.apiInitPromise`、`global.lx.qualityList` 和 SDK 旧入口，不让全局主源成为平台指定源的前置门槛。
- [x] 给媒体校验传递解析结果需要的请求头；缓存键包含源 ID／版本、歌曲身份、目标音质和现有世代。GD URL 不写账号缓存，旧请求不可在配置变化后重新写入。
- [x] 本地／WebDAV 正常播放继续使用原路径。歌词和封面保留既有渠道；GD 缺少这两种能力时不能导致显示失败。
- [x] 下载 URL 解析使用下载项的歌曲平台和目标音质，避免误用当前正在播放的歌曲平台；不新增下载管理界面或后台服务。
- [x] 执行 `node --test test/core/music/sourceRouting.test.cjs test/core/music/sourceSettings.test.cjs test/core/phase3/reliability.test.cjs`，检查主源、备用源、删除和恢复后提交。

**完成条件：** GD 与脚本源可混合使用，所有相关解析入口采用同一选择规则，运行中配置变化不串播。

## 7. 任务 4：完成预加载增强与新音源联动

**复核／修改已有工作区文件：**

- `src/core/player/nextPreload.ts`、`preloadScheduler.ts`、`preloadState.ts`、`preloadResource.ts`、`player.ts`。
- `src/core/init/player/preloadNextMusic.ts`、`playerEvent.ts`。
- `android/app/src/main/java/cn/kuwo/player/platform/MediaProbe.java`、`android/app/src/main/AndroidManifest.xml`。
- `test/core/player/preload.test.cjs`、`preloadPlayback.test.cjs`；原生验收扩展现有 `android/app/src/androidTest/java/cn/kuwo/player/platform/Phase3Checks.java`。

**沿用接口：** `createNextPreload` 的 `start/take/cancel/retain`、`createPreloadScheduler` 的 `tick/playing/unstable/changed/dispose`；原生 `MediaProbe.warm/validate/cancel`。不并行创建第二套预加载状态机。

- [x] 扩展已有用例，先暴露平台配置变更后沿用旧预加载、GD 限流计为歌曲失败等可能缺口，再按失败证据修正。
- [x] 将平台音源配置加入失效监听；预加载以“下一首歌曲的平台”解析，不沿用当前歌曲的指定源。
- [x] 正式播放接管已预留的请求或资源；取消暖缓存工作不能取消已经被前台接管的播放。
- [x] 按第 2 节语义分类断网、取消、限流和媒体不可播放；共同使用 GD 单例额度，限流期间停止该源背景请求并保留其他可用备用源。
- [x] 核查当前原生共享缓存路径与 TrackPlayer 版本是否一致；禁止仅发 HEAD 或解析 URL 就宣称完成音频缓冲。
- [x] 在受控 HTTP 音频服务上记录请求和缓存读取，证明切歌使用已缓冲的音频字节；关闭缓存时验证仍可播放且不声称缓冲命中。
- [ ] 验证暂停／恢复、快速切歌、跳转、后台、顺序／随机／循环、稍后播放、连续推荐及一起听，不额外增加播放历史或次数。
- [x] 执行 `node --test test/core/player/preload.test.cjs test/core/player/preloadPlayback.test.cjs test/core/phase3/nativeQueue.test.cjs`；设备验证后提交本任务。

**完成条件：** 真实播放器复用缓冲有证据，5 秒启动和 5 首失败上限成立，配置变更与额度限制不会扰乱当前播放。

## 8. 任务 5：完善独立音源设置页

**调整文件：** `src/screens/Home/Views/Setting/settings/Source/index.tsx`、`settings/Basic/Source.tsx`、`settings/Basic/SourceName.tsx`、`Setting/Main.tsx`、`Vertical/NavList.tsx`、`Horizontal/NavList.tsx`、`src/lang/{zh-cn,zh-tw,en-us}.json`。

**按职责拆分：** 将选择 UI 放入 `settings/Source/PrimarySource.tsx`、`FallbackSources.tsx`、`PlatformSources.tsx`、`SourceManagement.tsx`。脚本编辑弹窗和 GitHub／同步业务继续调用现有实现，避免拷贝两份。

页面从上到下：

1. 主播放源：GD 与已安装脚本；显示名称、支持平台、必要状态。
2. 按平台指定音源：五个平台各一项，默认“沿用主播放源”；明确不支持的平台不能选择 GD。
3. 备用源：添加、启用／禁用、上移／下移、移除；内置源和脚本源使用相同顺序规则。
4. 自定义源管理：本地／在线导入、删除、脚本更新、GitHub 来源分组。
5. 音源同步：保留拉取／推送、合并／覆盖、结果提示和原确认流程；对桌面拒绝推送提示需先允许接收。
6. 来源名称显示及 GD 接口说明。

- [x] 通过现有设置路由进入页面；竖屏与横屏共同使用已有 `source` ID，不创建重复分类。
- [x] 复用既有视觉规范和当前工作区控件改动，整理内容布局；不新增与行为无关的样式断言测试。
- [x] 只在用户明确选择时更改主源／平台覆盖／备用顺序。异步能力读取完成不能覆盖用户之后的选择；页面渲染不初始化全部脚本。
- [x] “提前缓冲下一首”和“失败自动切歌”仍在播放设置，音源页说明其共用规则，避免重复开关值。
- [x] 检查保存、重启恢复、源删除后的页面显示、中英文／繁体、深浅主题、横屏和大字体。
- [ ] 以模拟器实际操作验证四类源操作与既有导入／同步按钮；行为及可达性通过后提交本任务。

**完成条件：** 用户可完整配置四项功能；旧音源导入、GitHub 更新和同步能力仍可找到并正常使用。

## 9. 任务 6：联合验收、构建与交付

运行全量检查：

```powershell
npm run test:logic
npx tsc --noEmit
npm run lint
```

从 `D:/projects/lx-music-mobile/android` 构建：

```powershell
$env:JAVA_HOME='D:/env/java/jdk21'
./gradlew.bat assembleRelease assembleReleaseAndroidTest '-PreactNativeArchitectures=arm64-v8a,x86_64' --console=plain
```

| 场景 | 必须观察到的结果 |
| --- | --- |
| 网易云指定 GD，QQ 指定脚本 | 请求分别进入对应源；未指定的平台继承主源 |
| 主源失败，备用源成功 | 按序尝试、同源不重复、媒体有效后才进入播放器 |
| GD 返回空 URL／429／504 | 空 URL 才降档；其他错误有对应提示且无请求风暴 |
| 当前为 QQ，下一首网易云 | 预加载走网易云的指定源，正式切歌接管其结果 |
| 已预加载后更改平台源或更新脚本 | 丢弃旧资源，下一次按新配置解析；当前歌曲继续播放 |
| 连续 5 首不可播放 | 停止背景查找；当前歌曲正常播完；手动选择可重试 |
| 断网／GD 配额耗尽 | 停止相应背景请求，不把整队列记成坏歌 |
| 关闭预加载／播放缓存 | 不再暖缓存；前台播放正常；无虚假缓存命中宣称 |
| 冷启动时主源无效但平台源有效 | 能用平台指定源解析，不被全局初始化锁住 |
| 删除、GitHub 替换、源同步覆盖、完整恢复 | 无悬空脚本引用；内置 GD 保留；不自动更改有效选择 |
| 默认无账号状态 | GD 可独立请求；平台账号凭据不被发送或写入日志 |
| 本地文件、WebDAV、随机／FM／一起听 | 原有播放行为和统计语义保持 |

- [x] 用受控 HTTP 音频及故障响应覆盖重复请求、延迟取消、错误媒体、缓存接管和限流；模拟器运行实际 Android 播放流程。
- [ ] 在请求额度内执行 GD 真实联网验证，核对数字歌曲 ID、响应质量、音频加载和进度推进。模拟数据通过不代替 GD 实际可用性；外部服务不可用时保留该项未通过及可复现错误。
- [x] 安装构建结束后的最终 x86_64 APK，核对设备 `base.apk` SHA-256；输出 arm64-v8a 包并校验签名。设备沿用隔离 AVD `LX_Phase1_API30 / emulator-5556`，先确认可用状态。
- [x] 保存前后台、快速切歌、设置操作和旧数据保留的截图／日志；记录请求数量及预加载缓存复用证据，测试后恢复设备测试前数据。
- [x] 新增 `docs/superpowers/plans/2026-10-08-mobile-playback-source-sync-delivery.md`，逐项写入代码提交、验证命令和退出码、真实接口结果、APK 路径／哈希、未覆盖环境。
- [x] 更新第四阶段待办的关联说明，仅标记本轮实际交付内容；完整下载、WebDAV 上传、音效不改变状态。功能分支合并／推送按实施时用户指令执行。

**完成标准：** 四项功能全部有代码、入口和对应验证证据；旧数据与既有未提交界面改动得到保留；真实 GD、受控缓存测试和未覆盖设备的结论分别如实记录。

## 10. 实施顺序与检查点

顺序为：基线保全 → 配置模型／统一注册 → GD 适配 → 播放入口接通 → 预加载联动 → 音源页完善 → 全量及 Android 验收。

这一顺序让界面只展示已接通的行为。已有手机预加载不重复开发，先在任务 0 验证，再在任务 4 补齐平台和 GD 联动。每个任务用独立提交记录，任务 3、4、6 各设置一次审查检查点。完整执行时再确认工期，不以增加设置项的数量估算原生播放和外部接口验证成本。

## 执行补充

未勾选项包含部分完成的联合验收，不表示相应代码未实现。暂停/恢复、后台、快速切歌已在合成媒体设备流程验证；队列模式主要由逻辑测试覆盖。导入/同步入口已检查可达性，未新增真实跨设备传输和账号验证。GD 本机及模拟器实际请求均超时，保持未通过。各证据、提交和覆盖边界以交付记录为准。
