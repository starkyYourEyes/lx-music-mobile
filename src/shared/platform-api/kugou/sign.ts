// 由 lx-platform-api 同步生成，请勿手改。到 lx-platform-api 仓库修改后运行 npm run sync。
import { getPlatformRuntime } from '../runtime'

// MakcRe/KuGouMusicApi 2934a32，标准版签名和公钥，许可见仓库或副本根目录的 LICENSE-kugou.md。
const androidSalt = 'OIlwieks28dk2k092lksi2UIkp'
const webSalt = 'NVPh5oo715z5DIWAeQlhMDsWXXQV4hwt'

export const signKugouAndroid = (params: Record<string, unknown>, body: string): string => {
  const text = Object.keys(params).sort().map(key => {
    const value = params[key]
    return `${key}=${typeof value == 'object' ? JSON.stringify(value) : value}`
  }).join('')
  return getPlatformRuntime().md5(`${androidSalt}${text}${body}${androidSalt}`)
}

export const signKugouWeb = (params: Record<string, unknown>, body = ''): string => {
  // 网页端对完整的 key=value 排序，前缀相同的键与按键排序的结果可能不同。
  const text = Object.entries(params).map(([key, value]) => `${key}=${value}`).sort().join('')
  return getPlatformRuntime().md5(`${webSalt}${text}${body}${webSalt}`)
}

export const signKugouParamsKey = (time: number | string): string =>
  getPlatformRuntime().md5(`1005${androidSalt}20489${time}`)

// publicRasKey 的 1024 位模数。协议要求 UTF-8 明文在右侧补零，不使用 PKCS 填充。
const modulus = 0xc8006ed03842d2628209bd314984ca5ed6cfe06e30c95f9d4704d9c49791d7a935ba950ecb0bc8ebf5f5994f0bac927a7eb151b3c1de343303fa539c83136eccfd7d7e511e2dbce18eaa9f784c9b50d443e75865979e0a5e216e46c684066a8d6b998580bbaa22d73f5790286bb14742e83244e44db6d707ffe162c5c7002d45n
const messageBlock = (text: string): bigint => {
  let value = 0n
  let length = 0
  const append = (byte: number) => {
    if (++length > 128) throw new Error('Data length exceeds key size')
    value = (value << 8n) | BigInt(byte)
  }
  for (const char of text) {
    let code = char.codePointAt(0)!
    if (code >= 0xd800 && code <= 0xdfff) code = 0xfffd
    if (code < 0x80) {
      append(code)
      continue
    }
    if (code < 0x800) append(0xc0 | (code >> 6))
    else {
      if (code < 0x10000) append(0xe0 | (code >> 12))
      else {
        append(0xf0 | (code >> 18))
        append(0x80 | ((code >> 12) & 63))
      }
      append(0x80 | ((code >> 6) & 63))
    }
    append(0x80 | (code & 63))
  }
  return value << BigInt(8 * (128 - length))
}

export const kugouRsaEncrypt = (text: string): string => {
  const message = messageBlock(text)
  // 公钥指数 65537 = 2^16 + 1。
  let encrypted = message
  for (let i = 0; i < 16; i++) encrypted = encrypted * encrypted % modulus
  return (encrypted * message % modulus).toString(16).padStart(256, '0')
}
