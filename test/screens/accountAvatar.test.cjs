const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')

const { pickAccountAvatar, qqAvatarUrl } = load('src/screens/Home/Vertical/DrawerAccount.tsx', {
  react: {}, 'react-native': { StyleSheet: { create: styles => styles } }, '@/core/platform': {},
  '@/store/netease/hook': {}, '@/components/common/Text': 'Text', '@/lang': {}, '@/utils/hooks/usePicture': {},
})
const out = { loggedIn: false, profile: null }
const netease = { loggedIn: true, profile: { userId: 1, nickname: '网易', avatarUrl: 'https://wy/a.jpg' } }
const qq = { loggedIn: true, profile: { id: '12345', nickname: 'QQ 用户' } }
const kugou = { loggedIn: true, profile: { id: '9', nickname: '酷狗', avatarUrl: 'https://kg/{size}/a.jpg' } }

test('avatar follows the platform order NetEase, QQ, KuGou', () => {
  assert.deepEqual(pickAccountAvatar({ netease, qq_music: qq, kugou }), { avatarUrl: 'https://wy/a.jpg', nickname: '网易' })
  assert.deepEqual(pickAccountAvatar({ netease: out, qq_music: qq, kugou }), { avatarUrl: qqAvatarUrl('12345'), nickname: 'QQ 用户' })
  assert.deepEqual(pickAccountAvatar({ netease: out, qq_music: out, kugou }), { avatarUrl: 'https://kg/240/a.jpg', nickname: '酷狗' })
  assert.deepEqual(pickAccountAvatar({ netease: out, qq_music: out, kugou: out }), { avatarUrl: undefined, nickname: undefined })
})

test('QQ avatar comes from the QQ number and a failed avatar falls through to the next account', () => {
  assert.equal(qqAvatarUrl('o0012345'), 'https://q.qlogo.cn/g?b=qq&nk=12345&s=140')
  assert.equal(qqAvatarUrl('abc'), '')
  const failed = new Set([qqAvatarUrl('12345')])
  assert.deepEqual(pickAccountAvatar({ netease: out, qq_music: qq, kugou }, failed), { avatarUrl: 'https://kg/240/a.jpg', nickname: '酷狗' })
  // 都没有头像时显示第一个已登录账号的昵称
  const bare = { loggedIn: true, profile: { id: 'x', nickname: '无头像' } }
  assert.deepEqual(pickAccountAvatar({ netease: { loggedIn: true, profile: { userId: 2, nickname: '网易2' } }, qq_music: bare, kugou: out }),
    { avatarUrl: undefined, nickname: '网易2' })
})
