# 计划一：Linux 基线与音源同步（B0、B1）实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 手机端具备桌面端当前的三仓库 GitHub 音源导入、按仓库更新与分组、主源按仓库筛选、备用源搜索多选，以及桌面端最近的回退可靠性修复。

**Architecture:** 仓库登记表与解析规则集中在 `src/core/userApiSync/repos.js`，`github.js` / `githubClient.js` / `githubGit.js` 全部改为以 `repository` 为参数；Release 布局用 JS zip 读取器（`pako.inflateRaw`）解包。设置界面在现有 `settings/Source/*` 上扩展，B7 再统一视觉。

**Tech Stack:** React Native 0.73、TypeScript/CommonJS 混合、`node --test` + `test/helpers/load-ts-module.cjs`、`@noble/hashes`、`pako`。

**Spec:** `docs/superpowers/specs/2026-12-09-desktop-sync-spotify-redesign-design.md`（第 5.1 节 S1–S6）。桌面参考：`/home/zh/projects/lx-music-desktop` @ `027afb69`（只读）。

## Global Constraints

- 不新增 npm 依赖；不改桌面端；不改同步协议与备份格式。
- 新文案同时加入 `src/lang/zh-cn.json`、`zh-tw.json`、`en-us.json`，键名沿用手机端风格（单下划线，如 `user_api_github_repo_update`）。
- 文件 LF 换行。提交信息形如 `feat(source): ...`，结尾加 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`。
- 每个任务结束时 `npm run test:logic`、`npx tsc --noEmit`、`npm run lint` 全部通过（lint 仅允许基线已有的浏览器映射数据库提示）。
- 仓库登记表的值（必须逐字一致）：

| key | repository | label | branch | layout |
| --- | --- | --- | --- | --- |
| `pdone` | `pdone/lx-music-source` | `pdone` | `main` | `latest` |
| `ikun` | `Macrohard0001/lx-ikun-music-sources` | `ikun` | `main` | `versioned` |
| `guoyue` | `guoyue2010/lxmusic-` | `guoyue` | `main` | `release` |

- 限额：`maxScriptBytes 9_000_000`、`maxFiles 200`、`maxTotalBytes 50_000_000`、`maxConcurrency 4`、`maxArchiveBytes 50_000_000`、`maxArchiveEntries 500`。

## Review Focus

1. **更新 ikun 新版本后主源仍被选中**：旧版手机按路径哈希生成 ID，换版本即换 ID，用户的主源 / 平台源 / 备用源会被当作“已删除”。期望：同仓库、同 ID 键的脚本沿用原 ID。→ Task 2 测试 `keeps the selected primary source across an ikun version bump`。
2. **只更新一个仓库时误删其他仓库或本机导入的脚本**。→ Task 2 测试 `replaces only the target repository`。
3. **guoyue 在 GitHub API 限流时**：不能走无校验的下载，必须给出可理解的限流提示，且保留原有脚本。→ Task 2 测试 `release layout does not fall back when rate limited`。
4. **歌曲缺少 `_qualitys` 字段**：当前 `orderedSource.ts` 会因读取 `undefined[item]` 抛 TypeError，整个源失败。期望按 128k 请求。→ Task 5 测试 `missing _qualitys requests 128k`。
5. **zip 内含 `../` 路径或超大条目**：必须拒绝，不写入任何脚本。→ Task 1 测试 `rejects traversal and oversized entries`。

---

### Task 0: Linux 构建基线（验收方执行，非 Codex）

**Files:** 无代码改动；记录写入 `docs/superpowers/plans/2026-12-09-plan1-baseline-and-sources.md` 末尾“执行记录”。

- [ ] **Step 1:** `npm ci`。预期：退出码 0。
- [ ] **Step 2:** `npm run test:logic`、`npx tsc --noEmit`、`npm run lint`，记录通过数 / 退出码作为基线。
- [ ] **Step 3:** 在 `android/` 下执行 `ANDROID_HOME=~/Android/Sdk ./gradlew assembleRelease -PreactNativeArchitectures=x86_64 --no-daemon`。预期：`BUILD SUCCESSFUL`，产物位于 `android/app/build/outputs/apk/release/`。
- [ ] **Step 4:** 启动 `LX_API34`，`adb install -r` 安装 x86_64 包，冷启动后截图首页。预期：应用正常进入首页，无崩溃（`adb logcat` 中无 `FATAL EXCEPTION`）。

### Task 1: 仓库登记表、zip 读取与快照解析

**Files:**
- Create: `src/core/userApiSync/repos.js`、`src/core/userApiSync/repos.d.ts`
- Create: `src/core/userApiSync/zipReader.js`、`src/core/userApiSync/zipReader.d.ts`（移植桌面 `src/common/utils/zipReader.js`，把 `zlib.inflateRawSync` 换成 `pako.inflateRaw`）
- Modify: `src/core/userApiSync/github.js`、`github.d.ts`、`remote.js`、`remote.d.ts`
- Test: `test/core/userApiSync/repos.test.cjs`、`test/core/userApiSync/zipReader.test.cjs`；按需更新现有 `phase1.test.cjs`、`helpers.test.cjs`

**Interfaces:**
- Produces（`repos.js`）：
  - `GITHUB_USER_API_REPOS: ReadonlyArray<GitHubUserApiRepo>`，其中 `GitHubUserApiRepo = { key: 'pdone' | 'ikun' | 'guoyue', repository: string, label: string, branch: 'main', layout: 'latest' | 'versioned' | 'release' }`
  - `getGitHubUserApiRepo(repository: unknown): GitHubUserApiRepo | null`
  - `requireGitHubUserApiRepo(repository: unknown): GitHubUserApiRepo`：未登记时抛 `GITHUB_INVALID_RESPONSE`
  - `getGitHubUserApiSourceGroup(repository: string, version: string, filePath: string): string | null`：规则逐字移植桌面同名函数
  - `formatUserApiName(name: string): string`、`formatGitHubUserApiName(name: string, remote?: { repository?: string }): string`
  - `createGitHubUserApiIds(repository: string, version: string, paths: readonly string[]): string[]`：移植桌面 `src/main/modules/userApi/utils.ts` 的 `getGitHubUserApiIdKeys` + `createGitHubUserApiIds`（含 `GRADED_NAME_PREFIX_RXP`），sha256 用 `@noble/hashes`
- Produces（`zipReader.js`）：`readZipEntries(bytes: Uint8Array, limits: { maxEntries: number, maxEntryBytes: number, maxTotalBytes: number }): Array<{ path: string, data: Uint8Array }>`（参数形状与桌面一致）
- Produces（`github.js`，全部新增 `repository` 首参）：
  - `GITHUB_USER_API_LIMITS` 增加 `maxArchiveBytes`、`maxArchiveEntries`
  - `GitHubUserApiSnapshot` 增加 `repository: string`；`GitHubUserApiRemoteInfo.repository` 类型改为 `string`
  - `parseGitHubUserApiSnapshot(repository, branchData, treeData): GitHubUserApiSnapshot`（`latest` 与 `versioned` 布局；`release` 布局调用时抛错）
  - `parseGitHubUserApiRelease(repository, releaseData): { version: string, asset: { name: string, url: string, size: number, sha256: string | null } }`
  - `parseGitHubUserApiReleaseArchive(repository, release, commitSha, archive: Uint8Array): { snapshot: GitHubUserApiSnapshot, scripts: Map<string, Uint8Array> }`：`scripts` 以 blobSha 为键（与现有 `readGitHubGitSnapshot` 的返回形状一致），blobSha 按 Git blob 规则计算
  - `buildGitHubUserApiRawUrl(repository, commitSha, filePath)`、`buildGitHubUserApiCdnUrl(repository, commitSha, filePath)`
  - `downloadGitHubUserApiScripts(snapshot, fetchScript)`：`remote.repository = snapshot.repository`
- Produces（`remote.js`）：`canonicalizeRemote(value)` 接受任一登记仓库，分组 / 路径用 `getGitHubUserApiSourceGroup` 校验；删除 `REPOSITORY` 导出，所有引用改为登记表。

- [ ] **Step 1: 写失败测试**（`repos.test.cjs`）

```js
test('registry values match desktop', () => {
  assert.deepEqual(GITHUB_USER_API_REPOS.map(r => [r.key, r.repository, r.label, r.branch, r.layout]), [
    ['pdone', 'pdone/lx-music-source', 'pdone', 'main', 'latest'],
    ['ikun', 'Macrohard0001/lx-ikun-music-sources', 'ikun', 'main', 'versioned'],
    ['guoyue', 'guoyue2010/lxmusic-', 'guoyue', 'main', 'release'],
  ])
})
test('source group per layout', () => {
  assert.equal(getGitHubUserApiSourceGroup('pdone/lx-music-source', 'main', 'grp/latest.js'), 'grp')
  assert.equal(getGitHubUserApiSourceGroup('pdone/lx-music-source', 'main', 'grp/other.js'), null)
  assert.equal(getGitHubUserApiSourceGroup('pdone/lx-music-source', 'main', '.github/latest.js'), null)
  assert.equal(getGitHubUserApiSourceGroup('Macrohard0001/lx-ikun-music-sources', 'v250101', 'v250101/grp/x.js'), 'grp')
  assert.equal(getGitHubUserApiSourceGroup('Macrohard0001/lx-ikun-music-sources', 'v250101', 'v250101/x.js'), 'v250101')
  assert.equal(getGitHubUserApiSourceGroup('someone/else', 'main', 'grp/latest.js'), null)
})
test('display names', () => {
  assert.equal(formatUserApiName('aya `https://t.me/x`'), 'aya')
  assert.equal(formatGitHubUserApiName('aya', { repository: 'pdone/lx-music-source' }), 'aya · pdone')
  assert.equal(formatGitHubUserApiName('aya', undefined), 'aya')
})
test('ids are stable across versions', () => {
  const [a] = createGitHubUserApiIds('Macrohard0001/lx-ikun-music-sources', 'v250101', ['v250101/grp/ikun.js'])
  const [b] = createGitHubUserApiIds('Macrohard0001/lx-ikun-music-sources', 'v250201', ['v250201/grp/ikun.js'])
  assert.equal(a, b)
  assert.match(a, /^user_api_github_[0-9a-f]{16}$/)
})
test('remote canonicalization accepts registered repos and keeps old ikun remotes', () => { /* pdone {version:'main', path:'grp/latest.js', group:'grp'} 通过；未登记仓库抛错；现有 ikun fixture 通过 */ })
```

`zipReader.test.cjs`：测试内用 `pako.deflateRaw` 构造 zip（一个 deflate 条目、一个 stored 条目），断言读出内容一致；`rejects traversal and oversized entries`：`../x.js` 路径、超过 `maxEntryBytes`、条目数超过 `maxEntries` 均抛错。`github` 部分：`latest` 布局 tree（`a/latest.js`、`b/latest.js`、`.github/latest.js`、`c/other.js`）只解析出 a、b；`parseGitHubUserApiRelease` 优先取 `<tag>.zip`、仅一个 zip 时取该 zip、草稿版本抛错、资产地址不以 `https://github.com/guoyue2010/lxmusic-/releases/download/` 开头时抛错、解析 `sha256:<hex>` 摘要；`parseGitHubUserApiReleaseArchive` 对大小不符和 sha256 不符分别抛错。

- [ ] **Step 2:** `node --test test/core/userApiSync/repos.test.cjs test/core/userApiSync/zipReader.test.cjs`，预期 FAIL（模块不存在）。
- [ ] **Step 3:** 按 Interfaces 实现 `repos.js`、`zipReader.js`，改造 `github.js`、`remote.js` 及其 `.d.ts`，并更新所有调用方的参数。
- [ ] **Step 4:** `npm run test:logic && npx tsc --noEmit && npm run lint`，预期全部通过。
- [ ] **Step 5:** 提交 `feat(source): register pdone, ikun and guoyue repositories with release zip parsing`。

### Task 2: 按仓库获取快照与替换

**Files:**
- Modify: `src/core/userApiSync/githubClient.js`、`githubClient.d.ts`、`githubGit.js`
- Test: `test/core/userApiSync/githubClient.test.cjs`（新增）、`githubGit.test.cjs`（扩展）

**Interfaces:**
- Consumes：Task 1 的全部导出。
- Produces：
  - `createGitHubClient(request?)` 返回 `{ getSnapshot(repository: string): Promise<GitHubUserApiSnapshot>, downloadSnapshot(snapshot): Promise<GitHubUserApiDownload[]>, testRepository(repository: string): Promise<{ version: string, count: number }> }`
  - `readGitHubGitSnapshot(fetchContent, repository: string, knownCommit?: string)`：支持 `latest`、`versioned` 布局
  - `buildGitHubReplacement(existing: LX.UserApi.UserApiInfo[], items: GitHubUserApiDownload[], repository: string): { nextApis, scriptsToSave, skipped, idMap: Record<string, string> }`，其中 `idMap` 为旧 ID → 新 ID（供 Task 3 改写设置引用）

**行为：**
- `release` 布局：GET `api.github.com/repos/<repo>/releases/latest` → `parseGitHubUserApiRelease`；GET `/commits/<tag>` 取 sha；以二进制下载资产（上限 `maxArchiveBytes`），有 sha256 摘要时先校验，再 `parseGitHubUserApiReleaseArchive`。解出的脚本存入现有 `gitScripts` WeakMap，`downloadSnapshot` 不再联网。
- 限流回退：`latest`、`versioned` 沿用现有错误码集合，回退到 `readGitHubGitSnapshot`；`release` 直接抛出原错误（`GITHUB_RATE_LIMIT` 等）。
- `buildGitHubReplacement`：
  - 所有 `item.remote.repository` 必须等于 `repository`，否则抛错。
  - 保留不属于 `repository` 的全部脚本（包括其他仓库的和本机导入的）。
  - 新 ID 用 `createGitHubUserApiIds`；若原列表中同仓库、同 ID 键的脚本已存在，沿用其原 ID，并写入 `idMap`。
  - 原 ID 与新 ID 冲突时追加 `_1`，与现有行为一致。

- [ ] **Step 1: 写失败测试**：
  - `replaces only the target repository`：existing 含 pdone×1、ikun×2、本机×1；用 ikun 新批次替换后，pdone 和本机脚本原样保留，ikun 为新批次。
  - `keeps the selected primary source across an ikun version bump`：existing 中 ikun `v250101/grp/ikun.js` 的 ID 为旧路径哈希；导入 `v250201/grp/ikun.js` 后，新条目 ID 等于旧 ID，或 `idMap[旧ID] === 新ID`。
  - `rejects items from another repository`。
  - `release layout does not fall back when rate limited`：fake request 对 `releases/latest` 返回 403 + `x-ratelimit-remaining: 0`，断言抛出 `code === 'GITHUB_RATE_LIMIT'`，且没有请求 `github.com/.../git-upload-pack`。
  - `release snapshot downloads without further requests`。
  - `latest layout git fallback`：在 `githubGit.test.cjs` 中，用构造的 pack 包含 `grp/latest.js`，断言解析出该文件。
- [ ] **Step 2:** 运行上述测试，预期 FAIL。
- [ ] **Step 3:** 实现。
- [ ] **Step 4:** `npm run test:logic && npx tsc --noEmit && npm run lint` 全部通过。
- [ ] **Step 5:** 提交 `feat(source): fetch and replace GitHub sources per repository`。

### Task 3: 更新动作、设置引用改写与同步覆盖刷新（S2、S6）

**Files:**
- Modify: `src/core/userApi.ts`（`updateGitHubUserApis`）、`src/core/music/sourceSettings.ts`、同步客户端中拉取自定义源的模块（`src/plugins/sync/client/modules/` 下处理 `user_api` 拉取 / 覆盖的位置）
- Test: `test/core/userApiSync/updateActions.test.cjs`（新增）

**Interfaces:**
- Consumes：Task 2 的 `createGitHubClient`、`buildGitHubReplacement`（含 `idMap`）。
- Produces：
  - `prepareGitHubUserApiUpdate(repository: string): Promise<{ repository: string, version: string, localCount: number, remoteCount: number, commit: () => Promise<{ imported: number, skipped: string[] }> }>`：先取快照、下载、校验，不写入；`commit()` 才写入。供界面先确认再提交。
  - `testGitHubUserApiRepository(repository: string): Promise<{ version: string, count: number }>`
  - `remapSourceSettingIds(setting, idMap: Record<string, string>): Partial<LX.AppSetting>`（放在 `sourceSettings.ts`）：改写 `common.apiSource`、`common.apiSourceByPlatform` 的各项、`player.fallbackSources`、`player.disabledFallbackSources`，不改其他键
  - 删除旧的无参 `updateGitHubUserApis()`，所有调用方改为新接口

**行为：**
- `commit()` 写入后，按 `idMap` 改写设置引用；随后若仍有引用指向已不存在的脚本，走现有的“手动删除”回退规则。整个替换失败时，列表与设置都保持原状。
- 同步拉取并“覆盖”自定义源成功后，立即刷新源列表状态，并对被移除的主源 / 平台源 / 备用源执行同一回退。
- 对端返回 `user_api_pull_not_allowed` 时，提示新文案 `user_api_sync_pull_not_allowed`：“对端未允许拉取自定义源” / “對端未允許拉取自訂源” / “The other device does not allow pulling custom sources”。

- [ ] **Step 1: 写失败测试**：
  - `prepare does not write until commit`
  - `commit remaps primary, platform and fallback ids`
  - `failed commit leaves list and settings unchanged`
  - `remapSourceSettingIds ignores unrelated keys`
  - `sync overwrite removing the primary falls back like manual removal`
- [ ] **Step 2:** 运行，预期 FAIL。
- [ ] **Step 3:** 实现。
- [ ] **Step 4:** 三项检查全部通过。
- [ ] **Step 5:** 提交 `feat(source): confirm per-repository updates and remap source settings`。

### Task 4: 音源设置界面（S3、S4）

**Files:**
- Modify: `src/screens/Home/Views/Setting/settings/Source/SourceManagement.tsx`、`PrimarySource.tsx`、`PlatformSources.tsx`、`FallbackSources.tsx`、`useSources.ts`
- Modify: `src/screens/Home/Views/Setting/settings/Basic/UserApiEditModal/List.tsx`（显示名与分组）
- Modify: `src/lang/zh-cn.json`、`zh-tw.json`、`en-us.json`

**Interfaces:**
- Consumes：Task 3 的 `prepareGitHubUserApiUpdate`、`testGitHubUserApiRepository`；Task 1 的 `GITHUB_USER_API_REPOS`、`formatGitHubUserApiName`。
- Produces：`useSources.ts` 新增 `groupSourcesByRepository(list): Array<{ key: 'pdone' | 'ikun' | 'guoyue' | 'other', items: SourceItem[] }>`（纯函数，导出供测试）。其中 `other` 包含内置源、GD 音乐台和本机导入的脚本。

**界面要求：**
- 自定义源管理：分为 pdone / ikun / guoyue / 本机导入四组，每个仓库组右侧有“测试”“更新”按钮。“更新”先调用 `prepare`，弹出确认框，文案为：“将替换 {repo} 现有的 {localCount} 个音源，导入 {version} 的 {remoteCount} 个音源。其他仓库和本地导入的音源不受影响。是否继续？”，确认后再 `commit`，结束后提示导入数和跳过原因。更新过程中按钮显示“更新中...”并禁用。空组显示“尚未获取，点击「更新」导入”。
- 主源选择：顶部分段 pdone ｜ ikun ｜ guoyue ｜ 其他，默认选中当前主源所在分组；当前主源消失时，保持当前显示的分组不跳动。空组显示“该仓库还没有音源，可在「自定义源管理」中更新”。
- 主源、平台源、备用源中所有候选条目都用 `formatGitHubUserApiName` 显示，即带“ · 仓库标签”。
- 添加备用源：搜索框（文案“搜索音源”）+ 多选，底部按钮为“取消”和“添加 {count} 个”；无结果时显示“没有匹配的音源”。
- 三语文案。中文取自桌面 `src/lang/zh-cn.json`，对应键为 `user_api__github_repo_test/update`、`user_api__github_importing`、`user_api__github_repo_empty`、`user_api__github_import_confirm`、`user_api__github_error_scripts`、`setting__basic_source_group_other`、`setting__basic_source_group_empty`、`setting__basic_source_fallback_search/no_match/cancel/confirm`，移植时改为手机端的单下划线键名。

- [ ] **Step 1:** 为 `groupSourcesByRepository` 写失败测试 `groups by repository with builtin and local in other`。
- [ ] **Step 2:** 实现界面与文案。
- [ ] **Step 3:** 三项检查全部通过。
- [ ] **Step 4:** 提交 `feat(settings): group custom sources by repository and filter primary picker`。
- [ ] **Step 5（验收方）：** 在模拟器上依次检查：三个仓库分别更新，只替换对应组；主源分段切换；备用源搜索并一次添加多个；截图存档。

### Task 5: 回退可靠性对齐（S5）

**Files:**
- Modify: `src/core/music/orderedSource.ts`、`src/core/music/sourceRegistry.ts`、`src/core/sourceRuntime.ts`、`src/core/player/player.ts`（必要时还有 `src/core/init/player/playerEvent.ts`）、`android/app/src/main/java/cn/kuwo/player/platform/MediaProbe.java`（验证计时）
- Test: `test/core/music/fallbackReliability.test.cjs`（新增，复用 `test/core/music/sourceRouting.test.cjs` 中 `fixture()` 的写法）

**Interfaces:**
- Produces：
  - `sourceRegistry.ts` 中的 `rememberSourceCapabilities(id: string, fingerprint: string, caps: Partial<Record<LX.OnlineSource, LX.Quality[]>>): void`、`getKnownSourceCapabilities(id: string, fingerprint: string): Partial<Record<LX.OnlineSource, LX.Quality[]>> | null`；脚本指纹变化时，旧的记忆失效
  - `sourceRuntime.ts` 常量 `MAX_IDLE_FALLBACK_RUNTIMES = 2`

**规则与对应测试（每条一个测试，先写成失败）：**
1. `unrecoverable media error skips to next`：播放器报告不可恢复错误后，开启 `player.autoSkipOnError` 时切到下一首，不停留在错误状态；关闭该设置时行为不变。
2. `mid-song error retries the full chain without wiping other cached qualities`：主源 320k 播放中途出错后，按“主源 → 平台源 → 备用源”整链重新解析；之前缓存的主源 128k 解析结果仍可读取（不能调用 `playbackCoordinator.invalidate()` 清空全部）。
3. `media validation has its own 10 second window`：源解析耗时 15 秒（在 20 秒解析时限内），随后的媒体验证仍有完整 10 秒，不因与解析共用时限而超时。原生 `MediaProbe` 的验证超时为 10 秒，从收到地址开始计时。
4. `missing _qualitys requests 128k`：`song.meta._qualitys` 为 `undefined` 时，请求 128k，并返回成功结果。
5. `stop cancels pending resolution without tombstoning cache`：解析进行中调用 `stop()`，后续候选不再发起请求，已缓存的有效结果不被删除。
6. `remembered capabilities skip unsupported sources without starting a runtime`：某源已记忆的能力不含 `tx`，播放 tx 歌曲时不调用 `getSourceRuntime` 启动该源；脚本指纹变化后重新探测。另测 `at most two idle fallback runtimes`：依次用完 4 个备用源后，空闲且非主源的运行时最多保留 2 个。

- [ ] **Step 1:** 写以上 7 个测试，运行。已通过的测试保留，作为现有行为的回归保护；在提交说明中注明哪些条目原本已满足。
- [ ] **Step 2:** 逐条修复失败项。
- [ ] **Step 3:** 三项检查全部通过。原生改动另需 `./gradlew :app:compileReleaseJavaWithJavac` 通过（由验收方在有网络的环境中执行）。
- [ ] **Step 4:** 提交 `fix(playback): align fallback recovery with desktop`。
- [ ] **Step 5（验收方）：** 在模拟器上用本机测试 HTTP 服务验证：主源返回 HTML 时由备用源接续；切歌过程中旧解析不会串到新歌上。

## 执行记录

| 任务 | 提交 | 结果 |
| --- | --- | --- |
| Task 0 | `db48db6` | `npm ci`（npm 12 需临时 `--allow-remote=all --allow-git=all`，安装脚本保持禁用，仅 macOS 的 `fsevents` 受影响）。修复两处 Linux 问题：`test:logic` 通配符在 sh 下只展开一层（原先只跑 7 项），听歌时长测试写死 UTC+8。基线 173 项逻辑测试、tsc、lint 通过；`assembleRelease`（x86_64）12 分 8 秒成功；`LX_API34` 安装冷启动正常，无 `FATAL EXCEPTION`。 |
| Task 1 | `bcd45d0` | Codex 实现；验收：190 项测试、tsc、lint 通过；独立计算确认 ID 与桌面算法一致；审阅 zip 读取器的路径、加密、限额、CRC 与解压上限检查。 |
| Task 2 | `851e3c0` | Codex 实现；验收：200 项测试、tsc、lint 通过；真实网络快照：pdone 17 个脚本（全部下载校验通过）、ikun `V261204` 189 个、guoyue Release 25 个（全部校验通过；其 Release 标签为 `V120609`，压缩包目录为 `V261209`，与桌面处理一致）。 |
| Task 3 | `132b828` | Codex 实现；验收：210 项测试、tsc、lint 通过。审阅了扩展到存储层的改动：普通设置写入行为不变；同步覆盖与原 `overwriteDesktopUserApis` 等价；`setApiSource` 对自定义源仍会重新初始化；目录与设置同批写入的格式与 `createAtomicSnapshot` 一致。 |
| Task 4 | `a82bcfa`、`b35858c` | Codex 实现；验收方决定手动导入上限只统计本机导入（桌面无此上限）。模拟器（API 34，中文）实测：pdone 更新确认框“替换 0 个、导入 17 个”，名称带“ · pdone”；guoyue 从 Release 导入 25 个；ikun 准备 26 秒、写入 6 秒，导入 175 个、跳过 14 个缺少脚本头的文件；更新一个仓库不影响其他仓库；主源按仓库分段筛选；备用源搜索并一次添加 2 个。发现并修复：管理弹窗列表无法滚到底（不允许点背景关闭的弹窗仍在拦截触摸），仓库分组改为可折叠、默认只展开主源所在组。真实网络播放：主源 fish_music（pdone）播放咪咕《晴天》，媒体会话 PLAYING，缓存键 `mg_3790007_128k_user_api_github_f14598961aa0d2ff`。截图：scratchpad `shots/`。 |
| Task 5 | `46a1cb7`、`78af9ee` | Codex 实现。审阅修正：恢复链曾把全局主源插到平台指定源之前，改为与正常解析同序（平台指定源或主源 → 启用的备用源）。模拟器实测发现并修复：慢速真实脚本对每个候选单独等待 20 秒，可耗尽 100 秒加载超时后直接跳歌；改为每个音源原曲与候选共享 10 秒预算（与桌面 `SOURCE_TIMEOUT` 一致）。实测：坏主源（返回 HTML）+ 两个真实 pdone 备用源 + 本地好音源，修复前 100 秒超时跳歌，修复后 17 秒播放；坏主源 + 好音源 7 秒播放。259 项测试、tsc、lint 通过。待查：一次后台自动切歌被系统拒绝启动服务后，重新打开出现白屏，正常后台切换未复现，留待最终回归与基线对比。 |
