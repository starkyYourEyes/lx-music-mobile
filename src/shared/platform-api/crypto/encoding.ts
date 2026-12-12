// 由 lx-platform-api 同步生成，请勿手改。到 lx-platform-api 仓库修改后运行 npm run sync。
export const utf8Encode = (text: string): number[] => {
  const bytes: number[] = []
  for (const char of text) {
    let code = char.codePointAt(0)!
    if (code >= 0xd800 && code <= 0xdfff) code = 0xfffd
    if (code < 0x80) {
      bytes.push(code)
      continue
    }
    if (code < 0x800) bytes.push(0xc0 | (code >> 6))
    else if (code < 0x10000) bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 63))
    else bytes.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 63), 0x80 | ((code >> 6) & 63))
    bytes.push(0x80 | (code & 63))
  }
  return bytes
}

export const utf8Decode = (bytes: readonly number[]): string => {
  let text = ''
  let i = 0
  while (i < bytes.length) {
    const first = bytes[i++]
    if (first < 0x80) {
      text += String.fromCharCode(first)
      continue
    }
    if (first < 0xc2 || first > 0xf4) {
      text += '\ufffd'
      continue
    }

    let remaining = first < 0xe0 ? 1 : first < 0xf0 ? 2 : 3
    let code = first & (0x3f >> remaining)
    // 约束首个续字节，排除过长编码、代理码点和超过 U+10FFFF 的值。
    let min = first == 0xe0 ? 0xa0 : first == 0xf0 ? 0x90 : 0x80
    let max = first == 0xed ? 0x9f : first == 0xf4 ? 0x8f : 0xbf
    while (remaining && i < bytes.length) {
      const next = bytes[i]
      // 只替换已经读到的合法前缀，中断序列的字节留给下一轮。
      if (next < min || next > max) break
      code = (code << 6) | (next & 63)
      i++
      remaining--
      min = 0x80
      max = 0xbf
    }
    text += remaining ? '\ufffd' : String.fromCodePoint(code)
  }
  return text
}

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

export const base64Encode = (bytes: readonly number[]): string => {
  let text = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const group = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0)
    text += alphabet[group >> 18] + alphabet[(group >> 12) & 63]
    text += i + 1 < bytes.length ? alphabet[(group >> 6) & 63] : '='
    text += i + 2 < bytes.length ? alphabet[group & 63] : '='
  }
  return text
}

export const base64Decode = (text: string): number[] => {
  const padding = text.endsWith('==') ? 2 : text.endsWith('=') ? 1 : 0
  const length = text.length - padding
  if (length % 4 == 1 || (padding && text.length % 4)) throw new Error('Invalid base64')
  const bytes: number[] = []
  let value = 0
  let bits = 0
  for (let i = 0; i < length; i++) {
    const digit = alphabet.indexOf(text[i])
    if (digit < 0) throw new Error('Invalid base64')
    value = (value << 6) | digit
    bits += 6
    if (bits >= 8) {
      bits -= 8
      bytes.push((value >> bits) & 0xff)
    }
  }
  return bytes
}

export const hexEncode = (bytes: readonly number[]): string =>
  bytes.map(byte => byte.toString(16).padStart(2, '0')).join('')

export const hexDecode = (hex: string): number[] => {
  if (hex.length % 2 || /[^0-9a-f]/i.test(hex)) throw new Error('Invalid hex')
  const bytes: number[] = []
  for (let i = 0; i < hex.length; i += 2) bytes.push(parseInt(hex.slice(i, i + 2), 16))
  return bytes
}
