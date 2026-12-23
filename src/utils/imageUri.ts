// 能直接交给 Image 加载的地址（网络地址或本地文件），其他返回 undefined。
// 平台偶尔给出残缺地址，比如 QQ 音乐"我喜欢"的封面是 "?n=1"，加载不出来也不会报错，只剩一块黑底
export const imageUri = (uri?: string | null): string | undefined => {
  const value = uri?.trim()
  return value && /^(https?:\/\/|file:\/\/|content:\/\/|data:image\/|\/)/i.test(value) ? value : undefined
}

// 依次取第一个能加载的地址，比如"我喜欢"卡片：先用歌单封面，QQ 没有就用最近加入的那首歌的封面
export const firstImageUri = (...uris: Array<string | null | undefined>): string | undefined => {
  for (const uri of uris) {
    const value = imageUri(uri)
    if (value) return value
  }
  return undefined
}

// A song row, a card, the artwork of the player.
const widths = [200, 500, 1000]

/**
 * The address of a picture for a view that is `pixels` wide. The NetEase server scales a picture on request:
 * its originals are up to 1800 pixels wide, which is 13 MB of memory for a cover as large as a fingertip.
 */
export const scaledUri = (uri: string, pixels: number) => {
  if (!/^https?:\/\/p\d*\.music\.126\.net\/[^?#]+$/i.test(uri)) return uri
  // Nobody sees that a picture is a tenth too small.
  const width = widths.find(width => width >= pixels * 0.9) ?? widths[widths.length - 1]
  return `${uri}?param=${width}y${width}`
}
