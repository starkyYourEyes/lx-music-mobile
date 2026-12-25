# 一起听接口说明

给要接入一起听的客户端看。文中的“服务端”是独立同步服务，实现在它的 `src/modules/party/manage.ts`，类型在 `src/types/party.d.ts` 和 `src/types/party_sync.d.ts`。桌面端和手机端共用一份客户端规则，分别在 `src/common/party` 和 `src/shared/party`，新客户端可以直接拿去用。

## 1. 基本规则

- 房间只在服务端的内存里，服务重启后就没有了。
- 房间每变化一次，服务端就把完整的 `RoomSnapshot` 发给所有成员。客户端整份替换手上的，不做增量合并。
- 快照里的 `revision` 每次变化加一。同一个房间（`roomId` 相同）的快照，比手上小的是迟到的，丢掉。
- 时间以服务端为准。各设备的时钟对不齐，所以客户端只上传进度，不上传时间；旧客户端带来的 `progressAt` 会被忽略。
- 只上传用户的操作。播放器跟着房间换歌、缓冲、出错引起的变化不要上传，否则几台设备会互相拉扯。

## 2. 协商

服务端声明支持 `party: 1`，客户端在 `getEnabledFeatures` 里返回 `party: {}` 即可启用，不支持就不返回。连接后服务端依次调用：

1. `party_sync_set_room_state(room)`：设备现在所在的房间，不在房间里为 `null`。断线重连也走这一步。
2. `party_sync_finished()`：从这时起可以调用下面的方法，也开始收到推送。两步之间房间有变化会补发一次。

之后的变化都通过 `onPartySyncAction({ action: 'party_room_state', data: { reason, room, roomId? } })` 推送。`room` 为 `null` 表示已经不在 `roomId` 这个房间里，原因看 `reason`：`room_left` 自己离开，`member_removed` 被移出，`room_dismissed` 房间解散。没有给 `roomId` 时指当前的房间：上面补发的那次 `reason` 是 `initial_sync`，`room` 也可能是 `null`。其余的 `reason` 只供记日志，不要据此做增量处理。

## 3. 服务端提供的方法

“能控制的成员”：房间的 `controlMode` 为 `all` 时是所有人，为 `host` 时只有房主。没有注明返回值的都返回最新的 `RoomSnapshot`。

| 方法 | 谁能用 | 说明 |
| --- | --- | --- |
| `party_room_resolve({ roomId?, roomCode? })` | 任何人 | 加入前查看房间，返回 `RoomSummary`，没有时为 `null` |
| `party_room_create({ name?, roomCode?, password?, controlMode?, maxMembers?, displayName? })` | 任何人 | `controlMode` 默认 `host`；人数 2–32，默认 8 |
| `party_room_join({ roomId?, roomCode?, password?, displayName? })` | 任何人 | 已经是成员时更新昵称，并清掉自己的 `isAway` 和 `failedSongVersion` |
| `party_room_leave()` | 成员 | 无返回值。房主离开时交给最早加入的在线成员，没有其他人时房间随之解散 |
| `party_room_dismiss()` | 房主 | 无返回值 |
| `party_room_get_current()` | 任何人 | 不在房间里返回 `null` |
| `party_room_update({ name?, password?, controlMode?, maxMembers? })` | 房主 | `password` 传 `null` 或空字符串去掉密码。人数上限不能小于现有人数 |
| `party_room_transfer_owner(clientId)` | 房主 | 对方要在线 |
| `party_member_remove(clientId)` | 房主 | 不能移除自己 |
| `party_member_update({ displayName?, isReady?, isLoading?, failedSongVersion?, isAway? })` | 成员 | 更新自己的状态，见第 7 节 |
| `party_playback_update(input)` | 能控制的成员 | 放歌，见第 5 节 |
| `party_queue_append(items)`、`party_queue_remove(ids)`、`party_queue_move({ id, position })`、`party_queue_set(items)` | 能控制的成员 | 共享队列，见第 6 节 |
| `party_ping(input?)` | 成员 | 每 20 秒一次，可以带上 `party_member_update` 的参数。不在房间里返回 `null` |

一台设备只能在一个房间里，创建或加入另一个房间会先离开原来的。名字和昵称最多 50 个字，超出的截掉；没有给昵称时用设备名，没有给房间名时叫“某某的房间”，用房主的昵称。房间号 4–12 位，只能用字母和数字，不分大小写；自动生成的不含容易看错的 0、O、1、I。

## 4. 房间快照

完整定义见 `RoomSnapshot`，这里只列需要解释的字段。时长和进度的单位都是毫秒。

| 字段 | 含义 |
| --- | --- |
| `serverTime` | 生成快照时的服务端时间，和 `progressAt` 同一个时钟 |
| `playback.songVersion` | 每开始播放一首歌加一，同一首歌从头重放也算。用来区分“这一次播放” |
| `playback.version` | 播放状态每变化一次加一，包括暂停、拖动、换倍速 |
| `playback.waiting` | 已经选好歌，还没有设备出声。这时进度停在 `progress` |
| `playback.progress`、`progressAt` | 在 `progressAt` 时放到了 `progress` |
| `playback.currentIndex` | 正在放的歌在队列里的位置，不在队列里为 `-1` |
| `playback.nextIndex` | 队列里接下来要放的位置，没有了为 `-1` |
| `playback.nextMusic` | 队列放完以后的下一首，由 `leaderClientId` 提前告知 |
| `playback.leaderClientId` | 队列以外的歌从谁的播放列表接着放 |
| `members[].failedSongVersion` | 等于当前 `songVersion` 时，这首歌在该成员的设备上放不出来 |
| `members[].isAway` | 人还在房间里，设备先不跟着放，比如拔掉了耳机 |

房间此刻的进度：

```ts
// 收到快照时记下 Date.now() - room.serverTime，本机时钟比服务端快多少就是它们里最小的：
// 网络延迟只会让差值偏大。只看最近一分钟的，时钟校准过以后，更早的就不对了
const offset = Math.min(...recentOffsets)

const { playing, waiting, progress, progressAt, rate } = room.playback
const now = playing && !waiting ? progress + (Date.now() - offset - progressAt) * rate : progress
```

## 5. 放歌

`party_playback_update` 只传要改的字段。

| 操作 | 参数 |
| --- | --- |
| 换歌 | `{ start: true, currentMusic, currentIndex?, playing: true, progress: 0, duration? }` |
| 放队列里的一首 | 同上，`currentIndex` 是它在队列里的位置。队列刚变过、位置对不上时以歌曲为准 |
| 报告出声 | `{ started: true, ifSongVersion, progress, duration }`，不需要控制权 |
| 暂停、继续 | `{ playing }`，可以带 `progress` |
| 拖动 | `{ progress, ifSongVersion }` |
| 换倍速 | `{ rate }`，大于 0，最大 16 |
| 告知下一首 | `{ nextMusic, ifSongVersion }`，只有 `leaderClientId` 对应的人能告知，不需要控制权 |

**条件。** `ifSongVersion` 和房间的 `songVersion` 不同，或者 `ifVersion` 和 `version` 不同时，这次调用不做任何改动，直接返回当前快照。操作是针对看到的那首歌的（拖动、下一首），就带 `ifSongVersion`，免得作用到别人刚换的歌上。自动换歌带 `ifVersion`，期间有人暂停或拖动过就不换。

**从选歌到出声。** 选歌后房间进入 `waiting`，各设备各自取得播放地址、缓冲。第一台出声的设备报告 `started`，房间从它的进度起表，其他设备追上来。这样加载慢的时候进度不会先走，也不用等最慢的一台。报告的进度和房间差 5 秒以上时，说明那台设备还没收到刚才的拖动，房间仍从自己的位置起表。

**放完以后谁来换。** 在线并且能控制的成员里，先按声音分：正在听的、放不出来的、`isAway` 的；同样的再依次看 `leaderClientId` 对应的人、房主、加入的先后。排第一的负责换歌：

1. 有 `nextIndex` 就放队列里的那首；
2. 自己是 `leaderClientId` 对应的人，放自己播放列表的下一首；
3. 不是的话放 `nextMusic`，没有才放自己播放列表的下一首；
4. 都没有，就传 `{ playing: false, progress: 0, ifVersion }`，房间停在这首歌的开头。不传的话房间会一直显示在播放。

仅房主可控时，房主 `isAway` 了也只有他能换，他的设备不出声，但要继续替大家换歌。结束 3 秒后还没有换，其他能控制的成员也可以按 `nextIndex` 或 `nextMusic` 换，靠 `ifVersion` 保证只换一次。

**告知下一首。** `leaderClientId` 对应的人要提前把自己播放列表的下一首告诉房间。别人可以先加载，他掉线或者停下来了，也有人接着放他的列表。

- 换歌以后、重新连上以后都要告知。改过列表、换过播放顺序，下一首就变了，所以结束前 10 秒左右再看一次。
- 单曲循环时下一首还是同一首，也要告知。有人按“下一首”是想换一首歌，`nextMusic` 和正在放的相同时不用它，从按的人自己的播放列表里选。
- 自己 `isAway` 时照样告知：本机的播放列表跟着房间往后走，只是不出声。
- 换到的正是 `nextMusic` 时，`leaderClientId` 不变。在队列以外选了别的歌，`leaderClientId` 就变成选歌的人。

**对齐。** 本机和房间差 1 秒以上再跳转，每次跳转都会打断声音，连续跳转要拉长间隔。放着的时候也要看：声音卡住过，就会和房间错开，追回来就好。跳转本身要花时间的设备，一出声就又慢了，下次提前跳那么多；跳到很远的地方要重新加载，那次花的时间不算。还有的设备声音比它报告的进度晚一两秒，出声几秒以后进度才停下来补上：接连两次这样就也提前跳，跳过去以后它会先在房间前面，等几秒再看，不要马上跳回来。

## 6. 共享队列

- 队列排在每个人自己的播放列表前面，放完以后回到原来那个人的列表。
- 增删、移动、整个替换都不影响正在放的歌。移除正在放的那首，只是把它移出队列，接着仍放它后面的。
- 房间里还没有歌时，加入的第一首会直接开始放。
- 正在放的歌不在队列里、队列又没有等着放的，这时把它加进来就是从它开始排，不会再放一遍。
- 最多 500 首。放不下时从最早放过的开始腾位置，还不够就报 `queue is full`。
- 队列项的 `id` 可以不给，由服务端生成；重复的会换掉。

## 7. 成员的状态

- **放不出来**：报告 `failedSongVersion` 为当前的 `songVersion`，本机不出声，别人照常听。只拿到开头一段（试听）的也一样，那一段放完就报告，不要当成整首放完去换歌；整首的时长取房间的 `duration` 和歌曲信息里 `interval` 较长的。好了以后报告 `0`。所有人都放不出来时，负责换歌的设备接着放下一首；连续 5 首都这样就暂停。
- **先不听**：`isAway` 为 `true` 时别人照常放。回来以后设为 `false`，跟上房间的进度。
- **离线**：连接断开后成员标为离线，仍留在房间里，重连后接着用。房主离线满 1 分钟，下一次有人心跳或加入时交给最早加入的在线成员。房间满员时，离线满 1 分钟的成员会让出位置。所有人离线 5 分钟后房间释放。
- 同一台设备重新连接时，只要新连接已经走到 `party_sync_set_room_state`，旧连接断开就不算离线。

## 8. 错误

方法失败时抛出的 `message`：

| `message` | 原因 |
| --- | --- |
| `room not found`、`invalid room password`、`room is full` | 加入失败 |
| `roomCode already exists`、`roomCode must be 4-12 chars of A-Z or 0-9` | 自定义的房间号不能用 |
| `member is not in any room` | 房间已经解散，或者自己已经不在里面 |
| `only host can do this operation` | 没有控制权 |
| `target member not found`、`target member is offline`、`host can not remove itself` | 转让或移除的对象不对 |
| `maxMembers can not be smaller than current member count` | 人数上限太小 |
| `queue item not found`、`currentIndex out of range`、`queue is full` | 队列操作 |
| `invalid music info`、`invalid text`、`invalid control mode` | 参数格式不对 |

## 9. 新旧版本一起用

协议号仍是 1，后来增加的字段都是可选的。

- **旧客户端连新服务端**：可以照常使用。服务端按旧的含义处理没有 `start` 的更新：`currentMusic` 和正在放的不同才算换歌，并且直接起表。几个旧客户端在一首歌放完时会各自切到下一首，还没收到别人刚换的歌就发来的会被忽略。旧客户端直接拿自己的时钟和 `progressAt` 比，不看 `serverTime`，所以还有旧客户端时，服务器和这些设备的时钟都要对准（开着自动校时）。
- **新客户端连旧服务端**：旧服务端的快照没有 `revision`，也没有上面的条件和起表机制，新客户端会提示先更新同步服务。

所以升级时先部署服务端，再更新客户端。
