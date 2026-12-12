const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')

test('weapi 的随机密钥总是 16 个字符', t => {
  const aesKeys = []
  const rsaInputs = []
  const { weapi } = load('src/utils/musicSdk/wy/utils/crypto.js', {
    'react-native-quick-base64': { btoa },
    '../../utils': {},
    '@/utils/nativeModules/crypto': {
      AES_MODE: { CBC_128_PKCS7Padding: 'AES/CBC/PKCS7Padding' },
      RSA_PADDING: { NoPadding: 'RSA/ECB/NoPadding' },
      aesEncryptSync(data, key) {
        aesKeys.push(key)
        return data
      },
      rsaEncryptSync(data) {
        rsaInputs.push(data)
        return data
      },
    },
  })

  const originalRandom = Math.random
  t.after(() => { Math.random = originalRandom })
  for (const random of [() => 0.5, () => 0.25, () => 0, () => 0.999999, originalRandom]) {
    Math.random = random
    for (let i = 0; i < 10; i++) {
      aesKeys.length = 0
      rsaInputs.length = 0
      weapi({})
      assert.equal(aesKeys.length, 2)
      assert.equal(rsaInputs.length, 1)
      const key = Buffer.from(aesKeys[1], 'base64')
      assert.equal(key.length, 16)
      assert.match(key.toString(), /^[a-zA-Z0-9]+$/)
      assert.deepEqual(Buffer.from(rsaInputs[0], 'base64'), Buffer.concat([Buffer.alloc(128 - 16), key.reverse()]))
    }
  }
})
