const test = require('node:test')
const assert = require('node:assert/strict')
const React = require('react')
const Renderer = require('react-shallow-renderer')
const load = require('../helpers/load-ts-module.cjs')

/** 侧栏里“一起听”那一行：状态文字，和表示正常的圆点 */
const partyItem = party => {
  global.app_event = { changeMenuVisible() {} }
  const ui = { ...load('src/components/ui/tokens.ts'), ActionSheet: {}, PlatformMark: 'PlatformMark', Sheet: 'Sheet' }
  const native = { View: 'View', ScrollView: 'ScrollView', TouchableOpacity: 'TouchableOpacity', StyleSheet: { create: styles => styles } }
  const common = {
    'react-native': native, '@/components/ui': ui, '@/lang': { useI18n: () => key => key }, '@/store/theme/hook': { useTheme: () => ({}) }, '@/store/party/hook': { useParty: () => party },
  }
  const PartyLauncher = load('src/components/party/PartyLauncher.tsx', { ...common, './PartySheet': 'PartySheet' }).default
  const DrawerNav = load('src/screens/Home/Vertical/DrawerNav.tsx', {
    ...common, '@/components/party/PartyLauncher': PartyLauncher, '@/store/common/hook': { useStatusbarHeight: () => 0 }, '@/components/common/Icon': { Icon: 'Icon' }, '@/components/ui/Text': 'Text',
    '@/utils/tools': {}, '@/config/constant': { DRAWER_ENTRIES: ['party'] }, '@/core/platform': {}, '@/store/privateFm/action': {}, '@/core/common': {}, '@/navigation': {}, '@/store/common/state': {},
    '@/store/setting/hook': { useSettingValue: () => false }, '@/utils/errorText': {}, './DrawerAccount': { platformNames: {}, useDrawerAccounts: () => ({}), AccountAvatar: 'AccountAvatar' }, '../Views/Recommend/components/PlatformHub': { PlatformLogin: 'PlatformLogin' },
  }).default
  const render = element => { const renderer = new Renderer(); renderer.render(element); return renderer.getRenderOutput() }
  const find = (node, type) => {
    if (!React.isValidElement(node)) return null
    if (node.type == type) return node
    for (const child of React.Children.toArray(node.props.children)) { const found = find(child, type); if (found) return found }
    return null
  }
  const drawer = render(React.createElement(DrawerNav))
  const item = React.Children.toArray(render(find(drawer, PartyLauncher)).props.children)[0]
  return { status: item.props.status, on: item.props.on, list: find(drawer, 'ScrollView').props }
}

test('侧栏写明有没有连着房间，和同步服务断开时不说已连接', () => {
  const statusOf = party => {
    const { status, on } = partyItem(party)
    return { status, on }
  }
  assert.deepEqual(statusOf({ room: null, isConnected: true }), { status: undefined, on: false })
  assert.deepEqual(statusOf({ room: { name: '房间' }, isConnected: true }), { status: 'setting_sync_status_enabled', on: true })
  assert.deepEqual(statusOf({ room: { name: '房间' }, isConnected: false }), { status: 'sync_status_disabled', on: false })
})

test('填完房间号，点一次“加入房间”就行，不会只收起键盘', () => {
  assert.equal(partyItem({ room: null, isConnected: true }).list.keyboardShouldPersistTaps, 'handled')
})
