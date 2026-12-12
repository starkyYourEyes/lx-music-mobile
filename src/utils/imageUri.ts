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
