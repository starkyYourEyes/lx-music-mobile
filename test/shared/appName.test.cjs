const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const load = require('../helpers/load-ts-module.cjs')

const root = path.resolve(__dirname, '../..')
const read = file => fs.readFileSync(path.join(root, file), 'utf8')

// The app was called LX Music before. The name may stay only where it means the original app.
const allowed = /LX Music（洛雪音乐）移动版项目|CN=LX Music Accounts|(?:基于|基於|原版|不是) LX Music|(?:based on|original|version of) LX Music/g
const usesFormerName = text => /LX Music|洛雪/.test(text.replace(/^\s*\/\/.*$/gm, '').replace(allowed, ''))

test('the former app name is not used for this app', () => {
  const files = ['app.json', ...['src', 'android/app/src/main'].flatMap(dir =>
    fs.readdirSync(path.join(root, dir), { recursive: true }).map(file => path.join(dir, file)))]
  assert.deepEqual(files.filter(file => /\.(json|js|ts|tsx|java|kt|xml)$/.test(file) && usesFormerName(read(file))), [])
  assert.deepEqual(['关于 LX Music', "x = 'LX Music'", '基于 LX Music 修改'].map(usesFormerName), [true, true, false])
})

test('the app is called Nyatune on the home screen', () => {
  assert.match(read('android/app/src/main/res/values/strings.xml'), /<string name="app_name">Nyatune<\/string>/)
})

test('the APK brings the licence of the code', () => {
  assert.equal(read('android/app/src/main/assets/licenses/Apache-2.0.txt'), read('LICENSE'))
})

test('the notification shows the icon of the app, sharp on every screen', async() => {
  const icon = Symbol('icon')
  const passed = []
  const player = load('src/plugins/player/utils.ts', {
    'react-native-track-player': {
      __esModule: true,
      default: { updateOptions: async options => { passed.push(options) } },
      Capability: {},
      Event: {},
      RatingType: {},
      RepeatMode: {},
      State: {},
    },
    'react-native-background-timer': {},
    './playList': {},
    './hook': {},
    '@/utils/fs': {},
    '@/utils/tools': {},
    '@/config': { notificationIcon: icon },
  })
  await player.updateOptions()
  assert.equal(passed[0].icon, icon)
  // PNG header: the width is at byte 16. One picture of 24 dp for each screen density.
  const width = suffix => fs.readFileSync(path.join(root, `src/resources/images/notification${suffix}.png`)).readUInt32BE(16)
  assert.deepEqual(['', '@1.5x', '@2x', '@3x', '@4x'].map(width), [24, 36, 48, 72, 96])
})
