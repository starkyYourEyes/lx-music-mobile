const test = require('node:test')
const assert = require('node:assert/strict')
const React = require('react')
const Renderer = require('react-shallow-renderer')
const load = require('../helpers/load-ts-module.cjs')

/** 播放页顶上“正在播放”下面的那行字 */
const listName = ({ listName, isTempPlay = false, room = null }) => {
  const Header = load('src/screens/PlayDetail/Vertical/components/Header.tsx', {
    'react-native': { View: 'View', StyleSheet: { create: styles => styles } }, '@/navigation': {}, '@/components/party/PartyLauncher': 'PartyLauncher',
    '@/components/ui': { ...load('src/components/ui/tokens.ts'), IconButton: 'IconButton' }, '@/components/ui/Text': 'Text', '@/config/constant': { NAV_SHEAR_NATIVE_IDS: {} },
    '@/lang': { useI18n: () => key => key }, '@/components/player/usePlaybackListName': { usePlaybackListName: () => listName },
    '@/store/party/hook': { useParty: () => ({ room }) }, '@/store/player/hook': { usePlayMusicInfo: () => ({ listId: null, isTempPlay }) },
    '@/store/theme/hook': { useTheme: () => ({}) }, '../Player/components/MoreBtn': 'MoreBtn',
  }).default
  const renderer = new Renderer()
  renderer.render(React.createElement(Header, { componentId: 'page' }))
  const texts = []
  const walk = node => { if (!React.isValidElement(node)) return; if (node.type == 'Text') texts.push(node.props.children); React.Children.forEach(node.props.children, walk) }
  walk(renderer.getRenderOutput())
  return texts[1]
}

test('写明正在放的歌从哪来：歌单、稍后播放，或者是一起听的房间', () => {
  assert.equal(listName({ listName: '我的歌单' }), '我的歌单')
  assert.equal(listName({ isTempPlay: true }), 'phase1_queue_later')
  assert.equal(listName({ isTempPlay: true, room: { name: '房间' } }), 'player_listen_together', '跟着房间放的歌不是自己加到稍后播放的')
  assert.equal(listName({ listName: '我的歌单', room: { name: '房间' } }), '我的歌单')
  assert.equal(listName({}), undefined)
})
