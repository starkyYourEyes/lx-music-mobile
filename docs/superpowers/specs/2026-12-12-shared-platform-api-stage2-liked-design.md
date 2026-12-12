# 共享平台接口库 · 第二阶段（"我喜欢"同步）：短设计

日期：2026-12-12
上位设计：`2026-12-11-shared-platform-api-design.md`（目标、约束、失败标准、同步和校验办法都沿用，不在这里重复）。

## 1. 搬什么

两端各有一份"我喜欢"同步的核心代码：手机端 `src/core/platform/liked/`，桌面端 `src/main/modules/platformLiked/`。

**搬进共享库 `src/liked/` 的 5 个文件**：`keys`、`types`、`qq`、`netease`、`sync`。

**留在两端的**：
- 手机端：`liked/index.ts`（接线、缓存、弹窗）、`liked/report.ts`（失败提示）。
- 桌面端：`platformLiked/index.ts`（接线、IPC、复制列表），以及新建的 `platformLiked/accountRun.ts`（见分歧表第 8 条）。

第一阶段写入测试带出的那条规则（歌曲类型 0 和 1 都按 0 发；移除用平台那一行自带的 id 和换算后的类型）就在 `qq.ts` 里，随它一起进共享库，并加测试固定。

## 2. 类型

这 5 个文件处理的是"任意来源的歌"（本地歌、各平台的歌），两端的歌曲类型各自维护，共享库不抄。做法：

- 共享库定义一个最小的基类型 `LikedSong`，只含这 5 个文件实际读的字段。
- `LikedEntry`、`LikedFailure`、`LikedResult`、`LikedService`、`LikedReport`，以及三个工厂函数和它们的依赖类型，都带类型参数 `S extends LikedSong`。两端用自己的 `LX.Music.MusicInfo` 代入，拿回来的还是自己的类型，不需要强转。
- `Provider` 就是共享库已有的 `PlatformPlaylistProvider`。
- 桌面端的 `LX.PlatformLiked.{Action, Failure, Result, Report}` 改成指向共享库的类型（代入 `LX.Music.MusicInfo`），并加进类型保险文件。

## 3. 分歧表（"定为"是我定的）

| # | 文件 | 两端的差别 | 定为 |
|---|---|---|---|
| 1 | `keys` | 旧数据里纯数字的 QQ 歌曲 id 的处理，写法不同，逻辑相同 | 用手机端写法（提成了小函数）。行为不变 |
| 2 | `types` | 桌面端指向全局的 `LX.PlatformLiked.*`，手机端内联声明，形状相同 | 共享库自己定义，见 §2 |
| 3 | `netease` | 同一个依赖项，桌面端叫 `getPlaylistTrackIds`，手机端叫 `getTrackIds` | 叫 `getPlaylistTrackIds`。手机端接线处改名 |
| 4 | `netease`、`sync` | 把错误变成文字：桌面端对"不是 Error 的对象"只取其中的文字（网易云的包抛出的对象里带着 cookie，不能整体转成字符串）；手机端直接 `String(error)` | 用桌面端写法。手机端的变化：抛出的不是 Error 时，提示从 `[object Object]` 变成对象里的文字或 `Unknown error` |
| 5 | `netease` | 拉列表遇到空页、重试后仍为空：桌面端一律报"列表不完整"；手机端按重试那次返回的总数再判断一次，总数变成 0 就当成空列表 | 用桌面端写法，和 QQ 的规则一致（重试后仍空就报错）。手机端的变化只在"两次返回的总数不一样"这种少见情形 |
| 6 | `sync` | 排队期间换了账号要丢弃操作。手机端比较账号代数 `generation`（必填的依赖）；桌面端比较账号标识 `identity`（可选，读不出来按空串） | 合成一个可选依赖 `accountToken: (provider) => string \| number`：排队时记下，执行时比较，不同就静默丢弃；读取时抛错按空串。手机端传账号代数，桌面端传账号标识。两端行为不变 |
| 7 | `sync` | 手机端有 `onApplied`（平台上已是目标状态的歌，用来更新"我喜欢"缓存）；桌面端有 `onSynced`（用来刷新复制列表） | 两个都保留，都是可选的 |
| 8 | `sync` | 桌面端把 `createAccountRun`、`StaleAccountError` 写在 `sync.ts` 里（桌面端没有手机端那种 `accountCall`，用它在任务前后比对账号） | 这是桌面端的账号模型，不是接口知识：留在桌面端，原样搬到 `platformLiked/accountRun.ts`。共享库只导出 `isStaleAccount`（按错误的名字判断） |
| 9 | `sync` | `indexSongs` 桌面端导出、手机端不导出 | 导出 |
| 10 | `netease` | 列出"我喜欢"时，传进来的歌里混着别的平台、但带数字 id 的行：手机端跳过（只有网易云的歌才算有网易云 id），桌面端会收进去。执行中发现，2026-12-12 补入 | 用手机端写法。手机端这是修过的（`7df31e6`）。两端真实的网易云接口返回的都是网易云的歌，所以实际看不出变化 |

`qq.ts` 两端完全相同，原样搬。

## 4. 做的顺序

1. 共享库：搬入 5 个文件，按分歧表整理，搬入并合并两端的测试，加上"类型换算"和"移除用平台行"的测试。
2. 手机端：同步，删掉 5 个文件，改引用和接线，改测试路径，类型保险。
3. 桌面端：同步，删掉 5 个文件，新建 `accountRun.ts`，改引用和接线，类型别名和保险，改测试路径。
4. 验收：三个仓库的自动检查；用真实账号通过共享库的"我喜欢"服务读两家的列表；写入（加减"我喜欢"）和两端界面上的检查先问用户。

## 5. 不做

- 酷狗的"我喜欢"同步（上一轮已决定暂缓）。
- 两端的接线、缓存、IPC、界面。
