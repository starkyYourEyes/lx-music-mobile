const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')
const { fixture, listenForErrors, settle, song } = require('../../helpers/preload-playback.cjs')

const X = { ...song('X'), interval: '03:20' }
const Y = { ...song('Y'), interval: '03:20' }
let revision = 0
/** 默认：我和另一个人在房间里，对方是房主也是列表的主人，正放到 X 的第 30 秒 */
const makeRoom = (playback = {}, others = [{ clientId: 'other', isOnline: true, isHost: true }]) => ({
  roomId: 'room', roomCode: 'ABCD', name: '', revision: ++revision, serverTime: Date.now(),
  ownerClientId: others[0]?.clientId ?? 'me',
  settings: { controlMode: 'all', maxMembers: 8, hasPassword: false },
  members: [{ clientId: 'me', isOnline: true, isHost: !others.length }, ...others],
  playback: {
    queue: [], currentIndex: -1, nextIndex: -1, nextMusic: null, currentMusic: X, leaderClientId: others[0]?.clientId ?? 'me',
    playing: true, waiting: false, progress: 30_000, progressAt: Date.now(), duration: 200_000, rate: 1,
    version: 5, songVersion: 2, operator: { clientId: 'other' }, ...playback,
  },
})
const setup = t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 })
  const f = fixture()
  t.after(f.dispose)
  return f
}
const loaded = f => {
  const [music, resource, { startTime }] = f.resources.at(-1)
  return { id: music.id, startTime, isPlaying: resource.shouldPlay() }
}

test('加入房间后跟着放：从房间的位置开始，本机的播放列表和稍后播放不变', async t => {
  const f = setup(t)
  const later = { musicInfo: song('later'), listId: 'list', isTempPlay: true }
  f.state.tempPlayList.push(later)
  const party = f.joinParty(makeRoom())
  await settle()
  assert.deepEqual(loaded(f), { id: 'X', startTime: 30, isPlaying: true })
  assert.deepEqual(f.state.playMusicInfo, { musicInfo: X, listId: null, isTempPlay: true })
  assert.equal(f.state.playInfo.playerPlayIndex, 0)
  assert.deepEqual(f.state.tempPlayList, [later])

  // 加载花了 6 秒，出声时跳到房间现在的位置，而不是把自己的位置告诉房间
  t.mock.timers.tick(6_000)
  await party.sound(30)
  assert.equal(f.native.calls.at(-1), 'seek:36')
  assert.deepEqual(party.sent, [])
})

test('房间在等第一台设备出声时，报告实际的位置和时长', async t => {
  const f = setup(t)
  const party = f.joinParty(makeRoom({ waiting: true, progress: 0 }))
  await settle()
  f.native.duration = 187.5
  await party.sound(0.4)
  assert.deepEqual(party.sent, [{ started: true, progress: 400, duration: 187_500, ifSongVersion: 2 }])
})

test('放着放着和房间错开，自己追上；缓冲时不动', async t => {
  const f = setup(t)
  const party = f.joinParty(makeRoom())
  await settle()
  await party.sound(30)
  // 每秒更新一次进度
  const playOn = (seconds, from) => { for (let i = 1; i <= seconds; i++) { t.mock.timers.tick(1000); party.progress(from + i) } }
  playOn(5, 30)
  playOn(5, 33)
  assert.deepEqual(f.native.calls.filter(call => call.startsWith('seek')), ['seek:39'])

  global.app_event.playerWaiting()
  for (let i = 0; i < 5; i++) { t.mock.timers.tick(1000); party.progress(39 + i / 100) }
  assert.deepEqual(f.native.calls.filter(call => call.startsWith('seek')), ['seek:39'])
})

test('上一首歌迟到的播放事件不算这一首出声', async t => {
  const f = setup(t)
  const party = f.joinParty(makeRoom({ waiting: true, progress: 0 }))
  await settle()
  f.native.sessionId = 'previous-song'
  await party.sound(120)
  assert.deepEqual(party.sent, [])
})

test('房间暂停着：加载好也不出声，继续时再放', async t => {
  const f = setup(t)
  const party = f.joinParty(makeRoom({ playing: false }))
  await settle()
  assert.deepEqual(loaded(f), { id: 'X', startTime: 30, isPlaying: false })
  global.lx.playerTrackId = 'X'
  party.update({ room: makeRoom({ version: 6 }) })
  assert.equal(f.native.calls.at(-1), 'play')
  assert.equal(loaded(f).isPlaying, true)
})

test('房间停着，换了歌又马上接着放，歌词和封面照样加载', async t => {
  const f = setup(t)
  const party = f.joinParty(makeRoom({ playing: false }))
  await settle()
  f.delayLoad(200)
  const next = { currentMusic: Y, version: 6, songVersion: 3, progress: 0 }
  party.update({ room: makeRoom({ ...next, playing: false }) })
  await settle()
  party.update({ room: makeRoom({ ...next, version: 7, waiting: true }) })
  await settle()
  t.mock.timers.tick(200)
  await settle()
  assert.deepEqual([loaded(f).id, loaded(f).isPlaying, f.lyrics.at(-1)], ['Y', true, 'Y'])
})

test('放不出来的时候，状态栏说会等大家一起换；没有别人在听，才说马上就换', async t => {
  const other = { clientId: 'other', isOnline: true, isHost: true }
  for (const isActive of [true, false]) {
    for (const [others, text] of [[[other], 'party_notice_song_failed'], [[{ ...other, isAway: true }], 'player__error']]) {
      const f = setup(t)
      f.joinParty(makeRoom({ nextMusic: Y }, others))
      await settle()
      listenForErrors(f, { setStop: async() => {} }, null, isActive)
      f.state.isPlay = false
      const errors = () => f.calls.filter(call => ['party_notice_song_failed', 'player__error'].includes(call))
      for (let i = 0; i < 3; i++) {
        assert.deepEqual(errors(), [], '先换地址再试两次')
        global.app_event.playerError()
        await settle()
        await settle()
      }
      assert.deepEqual(errors(), [text])
      t.mock.timers.reset()
    }
  }
})

test('歌放完以后别的应用拿走了声音，按一次播放就能再放', async t => {
  const f = setup(t)
  await f.player.playList('list', 0)
  await settle()
  // 不先停下播放器就去加载，系统会再说一次声音被拿走了
  let isFocusLost = true
  f.native.stop = () => { isFocusLost = false }
  f.native.load = () => { if (isFocusLost) f.player.handleInterrupted(false) }
  f.native.isEmpty = true
  f.player.handleInterrupted(false)
  f.player.play()
  await settle()
  await settle()
  assert.deepEqual([f.resources.length, loaded(f)], [2, { id: 'A', startTime: 0, isPlaying: true }])
})

test('歌放完以后按播放：播放器停不下来也照样加载，等它停下的时候又点了别的歌，就放别的歌', async t => {
  const f = setup(t)
  await f.player.playList('list', 0)
  await settle()
  f.native.isEmpty = true
  f.native.stop = async() => { throw new Error('The playback is not initialized') }
  f.player.play()
  await settle()
  await settle()
  assert.deepEqual([f.resources.length, loaded(f).id], [2, 'A'])

  f.native.isEmpty = true
  let release
  f.native.stop = async() => new Promise(resolve => { release = resolve })
  f.player.play()
  const stopped = release
  f.native.stop = null
  await f.player.playList('list', 2)
  stopped()
  await settle()
  await settle()
  assert.deepEqual([f.resources.length, loaded(f).id], [3, 'C'])
})

test('不在房间里：刚换歌就按播放，歌词和封面照样加载', async t => {
  const f = setup(t)
  f.delayLoad(200)
  await f.player.playList('list', 1)
  f.player.play()
  await settle()
  t.mock.timers.tick(200)
  await settle()
  assert.deepEqual([loaded(f).id, loaded(f).isPlaying, f.lyrics], ['B', true, ['B']])
})

test('加载的时候按了暂停，加载好也不出声', async t => {
  const f = setup(t)
  await f.player.playMusicInfo(f.songs[2])
  await settle()
  assert.equal(loaded(f).isPlaying, true)
  await f.player.pause()
  assert.equal(loaded(f).isPlaying, false)
  f.player.playLocally()
  assert.equal(loaded(f).isPlaying, true)
})

test('加载的时候拖动了进度，就从那里开始放', async t => {
  const f = setup(t)
  let release
  f.resolver(async info => new Promise(resolve => { release = () => { resolve({ url: `https://test/${info.id}` }) } }))
  const party = f.joinParty(makeRoom())
  await settle()
  party.update({ room: makeRoom({ progress: 90_000, playing: false, version: 6 }) })
  release()
  await settle()
  assert.deepEqual(loaded(f), { id: 'X', startTime: 90, isPlaying: false })
})

test('来电话时只停本机，挂断后跟上房间', async t => {
  const f = setup(t)
  const party = f.joinParty(makeRoom())
  await settle()
  await party.sound(30)
  party.interrupt()
  assert.deepEqual(party.reports, [{ isAway: true }])
  t.mock.timers.tick(20_000)
  await party.sound(30)
  assert.deepEqual(party.reports.at(-1), { isAway: false })
  assert.equal(f.native.calls.at(-1), 'seek:50')
  assert.deepEqual(party.sent, [], '别人那里一直在放')
})

test('来电话期间房间换了歌，挂断后换过去，歌词和封面照样加载', async t => {
  const f = setup(t)
  const party = f.joinParty(makeRoom())
  await settle()
  await party.sound(30)
  party.interrupt()
  const next = { currentMusic: Y, version: 6, songVersion: 3, progress: 0, waiting: true }
  party.update({ room: makeRoom(next) })
  await settle()
  f.delayLoad(200)
  // 系统先让原来那首接着响，这时才换歌，房间马上又告诉大家本机回来了
  await party.sound(30)
  party.update({ room: makeRoom(next) })
  await settle()
  t.mock.timers.tick(200)
  await settle()
  assert.deepEqual([loaded(f).id, loaded(f).isPlaying, f.lyrics.at(-1)], ['Y', true, 'Y'])
  assert.deepEqual(party.sent, [], '新的歌还没有出声')
  await party.sound(0.5)
  assert.equal(party.sent.at(-1).started, true)
})

test('通话时系统不让出声：试一次、提示一次就安静下来，按播放再跟上', async t => {
  const f = setup(t)
  const party = f.joinParty(makeRoom({ playing: false }))
  await settle()
  const tries = () => f.native.calls.filter(call => call == 'play').length
  party.update({ room: makeRoom({ version: 6 }) })
  // 播放器先说在放，还没问到放到哪里就被系统停掉了。这时正在跳转，“暂停”要等跳完才来
  const sounding = party.sound(30)
  f.player.handleInterrupted(false)
  await sounding
  party.update({ room: makeRoom({ version: 6 }) })
  await settle()
  assert.deepEqual([tries(), party.reports, party.notices], [1, [{ isAway: true }], ['party_notice_away']])

  global.app_event.pause()
  f.player.play()
  await party.sound(30)
  assert.deepEqual([tries(), party.reports.at(-1)], [2, { isAway: false }])
})

test('房间里只有自己：来电话时房间停下，挂断后接着放', async t => {
  const f = setup(t)
  const operator = { clientId: 'me' }
  let version = 5
  const party = f.joinParty(makeRoom({ operator }, []), { onSend({ playing }) {
    if (playing != null) party.update({ room: makeRoom({ operator, playing, version: ++version }, []) })
  } })
  await settle()
  await party.sound(30)
  party.interrupt()
  t.mock.timers.tick(300)
  await settle()
  assert.equal(party.sent.shift().nextMusic.id, 'B', '自己是列表的主人，告诉房间接下来放什么')
  assert.deepEqual(party.sent, [{ playing: false }])
  assert.ok(!f.native.calls.includes('pause'), '按了暂停的话，挂断后播放器就不会自己恢复了')
  await party.sound(30)
  t.mock.timers.tick(300)
  await settle()
  assert.deepEqual(party.sent, [{ playing: false }, { playing: true }])
})

test('来电话期间别人按了暂停，挂断后不替他们继续', async t => {
  const f = setup(t)
  const party = f.joinParty(makeRoom())
  await settle()
  await party.sound(30)
  party.interrupt()
  party.update({ room: makeRoom({ playing: false, version: 6 }) })
  await party.sound(30)
  t.mock.timers.tick(300)
  await settle()
  assert.deepEqual(party.sent, [])
  assert.equal(f.native.calls.includes('pause'), true, '本机也跟着停下')
})

test('预加载的是房间的下一首，放不出来也不去放自己列表里的', async t => {
  const f = setup(t)
  const queue = [X, Y].map((musicInfo, index) => ({ id: `q${index}`, musicInfo }))
  const party = f.joinParty(makeRoom({ queue, currentIndex: 0, nextIndex: 1 }))
  await settle()
  assert.equal((await f.player.getNextPlayMusicInfo()).musicInfo.id, 'Y')
  assert.equal(await f.player.getNextPlayMusicInfo(new Set(['kw:Y'])), null)
  // 队列放完了，接下来是对方列表里的歌，还没有告诉大家是哪一首
  party.update({ room: makeRoom({ queue, currentIndex: 1, nextIndex: -1 }) })
  assert.equal(await f.player.getNextPlayMusicInfo(), null)
  party.update({ room: makeRoom({ queue, currentIndex: 1, nextIndex: -1, nextMusic: song('Z') }) })
  assert.equal((await f.player.getNextPlayMusicInfo()).musicInfo.id, 'Z')
})

test('点歌、拖动进度告诉房间；离开以后照旧', async t => {
  const f = setup(t)
  const party = f.joinParty(makeRoom())
  await settle()
  await party.sound(30)
  await f.player.playList('list', 3)
  f.player.seek(12)
  t.mock.timers.tick(300)
  await settle()
  const { currentMusic, ...pick } = party.sent[0]
  assert.equal(currentMusic.id, 'D')
  assert.deepEqual([party.sent.length, pick.start, pick.playing, pick.progress], [1, true, true, 12_000])
  party.update({ room: null }, 'room_left')
  await f.player.playNext()
  t.mock.timers.tick(300)
  await settle()
  assert.equal(f.state.playMusicInfo.musicInfo.id, 'E')
  assert.equal(party.sent.length, 1)
})

test('不喜欢正在放的歌，换到下一首；从列表里删掉则照常放', async t => {
  const f = setup(t)
  const party = f.joinParty(makeRoom({ nextMusic: Y }))
  await settle()
  await party.sound(30)
  await f.player.skipCurrentMusic('removed')
  assert.deepEqual(party.sent, [])
  await f.player.skipCurrentMusic('disliked')
  t.mock.timers.tick(300)
  await settle()
  assert.deepEqual(party.sent.map(input => [input.start, input.currentMusic.id]), [[true, 'Y']])
})

const HOST_ONLY = { controlMode: 'host', maxMembers: 8, hasPassword: false }

test('只有房主能切歌时，点别的歌只提示一句，本机的歌、播放列表和声音都不变', async t => {
  const f = setup(t)
  const later = { musicInfo: song('later'), listId: 'list', isTempPlay: true }
  f.state.tempPlayList.push(later)
  f.state.playedList.push(f.state.playMusicInfo)
  const party = f.joinParty({ ...makeRoom(), settings: HOST_ONLY })
  await settle()
  await party.sound(30)
  const loads = f.resources.length
  for (const pick of [
    () => f.player.playList('other', 3), () => f.player.playListById('other', 'D'),
    () => f.player.playMusicInfo(song('other')), () => f.player.playQueuedMusicInfo(later),
  ]) {
    await pick()
    t.mock.timers.tick(300)
    await settle()
    assert.deepEqual(party.notices.splice(0), ['party_notice_host_only'])
  }
  assert.equal(f.state.playMusicInfo.musicInfo, X)
  assert.deepEqual([f.state.playInfo.playerListId, f.state.tempPlayList, f.state.playedList.length], ['list', [later], 1])
  assert.deepEqual([f.resources.length, f.state.isPlay, party.sent], [loads, true, []])

  // 断线时各放各的，照常能点
  party.update({ isConnected: false })
  await f.player.playList('list', 3)
  await settle()
  assert.equal(loaded(f).id, 'D')
})

test('只有房主能切歌时，点别的歌单、点一首搜索结果，正在放的临时列表和试听列表都不变', async t => {
  const f = setup(t)
  const written = []
  global.list_event = { list_music_overwrite: async(id, list) => { written.push([id, list.length]) } }
  const listState = { tempListMeta: { id: 'mine' } }
  const { setTempList } = load('src/core/list.ts', {
    '@/config/constant': { LIST_IDS: { TEMP: 'temp' } }, '@/core/player/party': { partyPlayer: f.partyPlayer }, '@/core/webdav': {},
    '@/store/list/action': { setTempListMeta: meta => { listState.tempListMeta = meta } }, '@/store/list/state': listState,
    '@/store/player/state': f.state, '@/store/setting/state': {}, '@/utils': {}, '@/utils/data': {}, '@/utils/listManage': {},
  })
  const { playOnlineTrack } = load('src/components/OnlineList/listAction.ts', {
    '@/config/constant': { LIST_IDS: { DEFAULT: 'default' } }, '@/core/player/party': { partyPlayer: f.partyPlayer }, '@/core/player/player': f.player,
    '@/core/list': { addListMusics: async(id, list) => { written.push([id, list.length]) } }, '@/core/player/tempPlayList': {}, '@/core/dislikeList': {},
    '@/store/setting/state': { setting: {} }, '@/store/player/state': f.state, '@/utils': {}, '@/utils/listManage': { getListMusicSync: () => f.songs },
    '@/utils/tools': {}, '@/utils/musicSdk': {},
  })
  f.state.playInfo.playerListId = 'temp'
  const party = f.joinParty({ ...makeRoom({ leaderClientId: 'me' }), settings: HOST_ONLY })
  await settle()
  await setTempList('another', [Y])
  assert.equal(await playOnlineTrack(f.songs[3]), false)
  assert.deepEqual([written, listState.tempListMeta.id, party.notices], [[], 'mine', ['party_notice_host_only']])
  // 正在放的列表接着加载后面的歌，不受影响
  await setTempList('mine', [X, Y])
  assert.deepEqual(written.splice(0), [['temp', 2]])

  party.update({ room: makeRoom({ leaderClientId: 'me' }) })
  await setTempList('another', [Y])
  assert.equal(await playOnlineTrack(f.songs[3]), true)
  assert.deepEqual([written, listState.tempListMeta.id], [[['temp', 1], ['default', 1]], 'another'])
})

test('歌还没加载好房间就换走，又马上换回来，要重新加载', async t => {
  const f = setup(t)
  f.delayLoad(200)
  let release
  f.resolver(async info => release ? { url: `https://test/${info.id}` } : new Promise(resolve => { release = () => { resolve({ url: 'https://test/stale' }) } }))
  const party = f.joinParty(makeRoom())
  const pass = async() => { await settle(); t.mock.timers.tick(200); await settle() }
  await pass()
  party.update({ room: makeRoom({ currentMusic: Y, songVersion: 3, version: 6 }) })
  await settle()
  release()
  await settle()
  party.update({ room: makeRoom({ currentMusic: X, songVersion: 4, version: 7, progress: 0 }) })
  await pass()
  assert.equal(f.resources.at(-1)?.[1].url, 'https://test/X')
})

test('正在放的歌从列表里删掉以后，再改列表也不影响接下来从哪里放', async t => {
  const f = setup(t)
  const party = f.joinParty(null)
  await f.player.playList('list', 3)
  await settle()
  party.update({ room: makeRoom({ currentMusic: f.songs[3], leaderClientId: 'me', operator: { clientId: 'me' } }) })
  f.partyPlayer.resume()
  await settle()
  await f.player.skipCurrentMusic('removed')
  assert.equal(f.state.playMusicInfo.musicInfo.id, 'D', '房间还在放它')
  assert.equal(f.state.playMusicInfo.isTempPlay, true, '和列表没有关系了，列表的位置停在原处')
})

/** 自己是列表的主人。start 换到一首歌，和服务端一样：换的正是我说的下一首时，列表的主人不变 */
const lead = async(f, { music = f.songs[0], ...playback } = {}) => {
  const current = { leaderClientId: 'me', operator: { clientId: 'me' }, currentMusic: music, ...playback }
  const change = changes => { party.update({ room: makeRoom(Object.assign(current, changes)) }) }
  const party = f.joinParty(null, { onSend(input) { if (input.nextMusic !== undefined) change({ nextMusic: input.nextMusic }) } })
  change({})
  f.partyPlayer.resume()
  await settle()
  await settle()
  return { ...party, next: () => current.nextMusic,
    async start(currentMusic, changes = {}) {
      change({ currentMusic, nextMusic: null, songVersion: (current.songVersion ?? 2) + 1, version: (current.version ?? 5) + 1, ...changes })
      await settle()
      await settle()
    },
  }
}

test('来电话时放完了这首歌，自己的播放列表照样往后走，挂断后接着听', async t => {
  /** 通话期间房间换到了下一首，本机跟着换但是不出声 */
  const call = async() => {
    const f = setup(t)
    await f.player.playList('list', 0)
    const party = await lead(f)
    await party.sound(30)
    party.interrupt()
    f.native.calls.length = 0
    await party.start(f.songs[1], { progress: 0, progressAt: Date.now() })
    assert.deepEqual([loaded(f).id, loaded(f).isPlaying, party.next().id], ['B', false, 'C'])
    // 停掉播放器会把音频焦点还回去，系统就不会告诉我们电话挂断了
    assert.deepEqual(f.native.calls, ['stop, focus kept'])
    t.mock.timers.tick(20_000)
    return { ...f, party, hangUp() { f.player.handleInterruptionEnd() } }
  }
  {
    const { hangUp, party, native } = await call()
    hangUp()
    assert.deepEqual([native.calls.slice(1), party.reports.at(-1), party.sent.filter(input => 'playing' in input)], [['seek:20', 'play'], { isAway: false }, []])
    t.mock.timers.reset()
  }
  {
    const { hangUp, party, native, player } = await call()
    await player.pause()
    hangUp()
    assert.ok(!native.calls.includes('play'), '通话期间按过暂停')
    assert.deepEqual(party.reports.at(-1), { isAway: true })
    t.mock.timers.reset()
  }
  {
    const { hangUp, party, native, songs } = await call()
    party.update({ room: makeRoom({ leaderClientId: 'me', currentMusic: songs[1], playing: false, version: 7, songVersion: 3 }) })
    hangUp()
    assert.ok(!native.calls.includes('play'), '别人暂停了')
    party.update({ room: makeRoom({ leaderClientId: 'me', currentMusic: songs[1], version: 8, songVersion: 3 }) })
    assert.equal(native.calls.at(-1), 'play', '别人继续以后一起放')
  }
})

test('来电话期间没有换歌，挂断后播放器自己恢复，不用再管', async t => {
  const f = setup(t)
  const party = f.joinParty(makeRoom())
  await settle()
  await party.sound(30)
  f.native.calls.length = 0
  party.interrupt()
  f.player.handleInterruptionEnd()
  assert.deepEqual(f.native.calls, [])

  // 本来就暂停着的，来过电话也不会自己放起来
  await f.player.pause()
  f.native.calls.length = 0
  party.interrupt()
  f.player.handleInterruptionEnd()
  assert.deepEqual(f.native.calls, [])
})

test('来电话时本机只有的那一段已经放完：挂断后不用按播放，下一首照样出声', async t => {
  const f = setup(t)
  const party = f.joinParty(makeRoom())
  await settle()
  await party.sound(30)
  f.native.isEmpty = true
  f.state.isPlay = false
  await f.player.playNext(true)
  assert.deepEqual(party.reports.at(-1), { failedSongVersion: 2 })
  party.interrupt()
  assert.deepEqual(party.reports.at(-1), { isAway: true })
  f.player.handleInterruptionEnd()
  await settle()
  assert.deepEqual(party.reports.at(-1), { isAway: false })
  party.update({ room: makeRoom({ currentMusic: Y, version: 6, songVersion: 3, progress: 0, waiting: true }) })
  await settle()
  assert.deepEqual([loaded(f).id, loaded(f).isPlaying], ['Y', true])
})

test('房间停着的时候来了电话，通话期间别人接着放：先不抢声音，挂断后自己跟上', async t => {
  /** 房间停着，这时来了电话 */
  const call = async() => {
    const f = setup(t)
    const party = f.joinParty(makeRoom())
    await settle()
    await party.sound(30)
    party.update({ room: makeRoom({ playing: false, version: 6 }) })
    party.interrupt()
    f.native.calls.length = 0
    return { ...f, party }
  }
  {
    const { party, native, player } = await call()
    party.update({ room: makeRoom({ version: 7 }) })
    await settle()
    // 这时去放会被系统拒绝，电话挂断时也不会再告诉我们
    assert.deepEqual([native.calls, party.reports, party.notices], [[], [{ isAway: true }], ['party_notice_away']])
    t.mock.timers.tick(20_000)
    player.handleInterruptionEnd()
    await settle()
    assert.deepEqual([native.calls, party.reports.at(-1)], [['seek:50', 'play'], { isAway: false }])
    t.mock.timers.reset()
  }
  {
    const f = await call()
    f.party.update({ room: makeRoom({ currentMusic: Y, version: 7, songVersion: 3, progress: 0, waiting: true }) })
    await settle()
    assert.deepEqual([f.native.calls, loaded(f).id], [[], 'X'])
    f.player.handleInterruptionEnd()
    await settle()
    assert.deepEqual([loaded(f).id, loaded(f).isPlaying, f.party.reports.at(-1)], ['Y', true, { isAway: false }])
    t.mock.timers.reset()
  }
  {
    const { party, native, player } = await call()
    party.update({ room: makeRoom({ playing: false, version: 6, queue: [{ id: 'q', musicInfo: Y }], nextIndex: 0 }) })
    player.handleInterruptionEnd()
    await settle()
    assert.deepEqual([native.calls, party.reports, party.notices], [[], [], []], '房间一直停着，什么也不用说')
    party.update({ room: makeRoom({ version: 7 }) })
    assert.equal(native.calls.at(-1), 'play', '电话已经挂断了，照常跟着放')
    t.mock.timers.reset()
  }
  {
    const { party, native, player } = await call()
    party.update({ room: makeRoom({ version: 7 }) })
    player.play()
    assert.equal(native.calls.at(-1), 'play', '用户按了播放，就马上去试')
    party.interrupt(false)
    native.calls.length = 0
    player.handleInterruptionEnd()
    await settle()
    assert.deepEqual(native.calls, [])
  }
})

test('自己在本机停下以后来过电话，挂断后不会自己放起来', async t => {
  const f = setup(t)
  const party = f.joinParty({ ...makeRoom(), settings: { controlMode: 'host', maxMembers: 8, hasPassword: false } })
  await settle()
  await party.sound(30)
  await f.player.pause()
  assert.deepEqual(party.reports, [{ isAway: true }])
  f.native.calls.length = 0
  party.interrupt()
  f.player.handleInterruptionEnd()
  await settle()
  assert.deepEqual([f.native.calls, party.reports.length], [[], 1])
})

test('暂时打断的时候用户又要听，马上就去试，不等打断结束', async t => {
  for (const [act, id] of [
    [f => f.player.playList('list', 2), 'C'],
    [f => f.player.playNext(), 'Y'],
    [f => f.partyPlayer.resume(), 'X'],
  ]) {
    const f = setup(t)
    let version = 5
    const party = f.joinParty(makeRoom({ nextMusic: Y }), { onSend({ start, currentMusic }) {
      if (start) party.update({ room: makeRoom({ currentMusic, version: ++version, songVersion: version, progress: 0, waiting: true }) })
    } })
    await settle()
    await party.sound(30)
    party.interrupt()
    f.native.calls.length = 0
    await act(f)
    t.mock.timers.tick(300)
    await settle()
    await settle()
    assert.deepEqual([loaded(f).id, loaded(f).isPlaying, party.reports.at(-1)], [id, true, { isAway: false }])
    assert.ok(id == 'X' ? f.native.calls.includes('play') : !f.native.calls.includes('stop, focus kept'), f.native.calls.join())
    t.mock.timers.reset()
  }
})

test('应用重启后还没有接着一起听：自己的歌放完时来过电话，不会自己跟着房间放', async t => {
  const f = setup(t)
  const party = f.joinParty(null)
  await settle()
  party.update({ room: makeRoom() })
  await f.player.playList('list', 0)
  await settle()
  await party.sound(30)
  f.native.isEmpty = true
  party.interrupt()
  f.player.handleInterruptionEnd()
  await settle()
  assert.deepEqual([loaded(f).id, party.reports], ['A', [{ isAway: true }]])
})

test('定时关闭到点以后别人换了歌：本机不再出声，到点就退出也还算数', async t => {
  const f = setup(t)
  await f.player.playList('list', 0)
  const party = await lead(f)
  await party.sound(30)
  global.lx.isPlayedStop = true
  await party.start(f.songs[1])
  assert.deepEqual([f.state.playMusicInfo.musicInfo.id, f.state.isPlay, party.reports.at(-1)], ['B', false, { isAway: true }])
  assert.equal(global.lx.isPlayedStop, true)
  // 自己又要听了就取消
  await f.player.playList('list', 3)
  assert.equal(global.lx.isPlayedStop, false)
})

test('随机播放：别人接连换歌，不会又换到刚放过的', async t => {
  const f = setup(t)
  f.settings['player.togglePlayMethod'] = 'random'
  // 播放器停下来要花点时间，这期间就要选下一首了
  f.native.stop = settle
  await f.player.playList('list', 0)
  const party = await lead(f)
  const played = [f.songs[0].id]
  for (let i = 1; i < f.songs.length; i++) {
    played.push(party.next().id)
    await party.start(party.next())
  }
  assert.equal(new Set(played).size, f.songs.length, played.join(' '))
})

test('单曲循环：放完一起听队列里的歌，回到本机列表原来的那一首', async t => {
  const f = setup(t)
  f.settings['player.togglePlayMethod'] = 'singleLoop'
  await f.player.playList('list', 1)
  const party = await lead(f, { music: f.songs[1] })
  assert.equal(party.next().id, 'B')
  await party.start(X, { queue: [{ id: 'q', musicInfo: X }], currentIndex: 0, nextIndex: -1 })
  assert.equal(party.next().id, 'B')
  party.update({ room: null }, 'room_left')
  // 不在房间里时，插播的歌照旧循环
  assert.equal((await f.player.getNextPlayMusicInfo()).musicInfo.id, 'X')
})

test('私人 FM：中间放了一起听队列里的歌，电台照样接着放', async t => {
  const f = setup(t)
  Object.assign(f.privateFm, { isPrivateFmActive: true })
  f.lists.tempListMeta = { id: 'fm' }
  await f.player.playList('temp', 1)
  const party = await lead(f, { music: f.songs[1] })
  await party.start(X, { queue: [{ id: 'q', musicInfo: X }], currentIndex: 0, nextIndex: -1 })
  assert.deepEqual([f.state.playMusicInfo.musicInfo.id, f.privateFm.isPrivateFmActive, party.next().id], ['X', true, 'C'])
  assert.equal(f.calls.filter(call => call.startsWith('radio:')).at(-1), 'radio:B', '电台快放完了要接着加歌，看的是电台放到了哪里')
  party.update({ room: null }, 'room_left')
  await f.player.playMusicInfo(Y)
  assert.equal(f.privateFm.isPrivateFmActive, false, '自己点了别的歌就退出')
})

test('正在放的歌前面加了歌或删了歌，马上就知道正确的下一首', async t => {
  for (const change of [songs => { songs.shift() }, songs => { songs.unshift(song('new')) }]) {
    const f = setup(t)
    await f.player.playList('list', 2)
    // 列表里的位置要过一会儿才更新
    change(f.songs)
    assert.equal((await f.player.getNextPlayMusicInfo()).musicInfo.id, 'D')
    t.mock.timers.reset()
  }
})

test('定时关闭到点以后按了下一首：取消关闭，大家一起换', async t => {
  const f = setup(t)
  const party = f.joinParty(makeRoom({ nextMusic: Y }))
  await settle()
  await party.sound(30)
  global.lx.isPlayedStop = true
  await f.player.playNext()
  assert.ok(f.calls.includes('cancelTimeoutExit'), '定时关闭的界面也要跟着更新')
  t.mock.timers.tick(300)
  await settle()
  assert.deepEqual(party.sent.map(input => [input.start, input.currentMusic.id]), [[true, 'Y']])

  // 没有到点的定时关闭不动它
  f.calls.length = 0
  await f.player.playNext()
  assert.ok(!f.calls.includes('cancelTimeoutExit'))
})

test('连按两次下一首，等房间知道接下来放什么以后再换第二次', async t => {
  const f = setup(t)
  const onY = { currentMusic: Y, songVersion: 3, version: 6, progress: 0 }
  const party = f.joinParty(makeRoom({ nextMusic: Y }), { onSend() { party.update({ room: makeRoom(onY) }) } })
  await settle()
  await party.sound(30)
  await f.player.playNext()
  await f.player.playNext()
  t.mock.timers.tick(1)
  await settle()
  assert.deepEqual(party.sent.map(input => input.currentMusic?.id), ['Y'])
  // 房间换到了 Y，列表的主人接着说出下一首
  party.update({ room: makeRoom({ ...onY, nextMusic: song('Z') }) })
  t.mock.timers.tick(300)
  await settle()
  assert.deepEqual(party.sent.map(input => input.currentMusic?.id), ['Y', 'Z'])
})

test('房间换到提前加载好的下一首，直接用它，不再取一次地址', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 })
  const wait = async() => { for (let i = 0; i < 8; i++) await settle() }
  for (const isOwnNext of [false, true]) {
    const f = fixture({}, undefined, { isEventAsync: true })
    const change = () => { party.update({ room: makeRoom({ currentMusic: Y, nextMusic: song('Z'), songVersion: 3, version: 6, progress: 0 }) }) }
    // 自己按的下一首，先收到房间的新状态，过一会儿才有答复
    const party = f.joinParty(makeRoom({ nextMusic: Y }), { async onSend() { change(); await wait() } })
    await wait()
    await party.sound(30)
    await wait()
    for (let i = 0; i < 2; i++) await f.stable()
    await wait()
    const getRequests = () => f.calls.filter(call => call == 'resolve:Y').length
    assert.deepEqual([loaded(f).id, getRequests()], ['X', 1])
    f.delayLoad(200)
    if (isOwnNext) {
      await f.player.playNext()
      t.mock.timers.tick(1)
    } else change()
    await wait()
    await wait()
    t.mock.timers.tick(200)
    await wait()
    assert.deepEqual([loaded(f).id, getRequests()], ['Y', 1], isOwnNext ? '自己按的下一首' : '别人换的歌')
    f.dispose()
  }
})

test('房间的下一首在本机预加载不了，不说会跳过它', async t => {
  const f = setup(t)
  const failed = async() => {
    f.calls.length = 0
    f.resolver(async() => { throw new Error('unavailable') })
    await f.stable()
    await settle()
    return f.calls.filter(call => call.startsWith('player__preload'))
  }
  assert.equal((await failed())[0], 'player__preload_skipped', '自己的列表会跳过它')
  f.failures.reset()
  f.resolver(async info => ({ url: `https://test/${info.id}` }))
  f.joinParty(makeRoom({ nextMusic: Y }))
  await settle()
  assert.deepEqual(await failed(), ['player__preload_failed'])
})
