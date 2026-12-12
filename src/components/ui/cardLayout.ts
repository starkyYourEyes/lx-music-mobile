import { font, size, space } from './tokens'

export function textBlockHeight(fontSize: number, lines: number, scale: number) {
  return Math.ceil(fontSize * scale * 1.5 * lines)
}

// titleLines：歌曲卡的歌名只占一行，歌单卡的标题可以折成两行
export function coverCardLabelHeight(scale: number, titleLines = 2) {
  return textBlockHeight(font.title, titleLines, scale) + textBlockHeight(font.secondary, 1, scale)
}

// 栏底只留 space.small：标题行本身有 44 的点击高度，再加大留白会显得两栏之间空
export function homeShelfRowHeight(scale: number, titleLines = 2) {
  const header = Math.max(size.touch, textBlockHeight(font.sectionTitle, 1, scale))
  return header + size.shelfCard + space.small + coverCardLabelHeight(scale, titleLines) + space.small
}

export const radioCardCover = 88

// 首页电台卡片：封面和三行文字（小标题、歌名、歌手）取高的一边，加卡片内边距和上下留白
export function radioCardRowHeight(scale: number) {
  const text = 2 * textBlockHeight(font.secondary, 1, scale) + textBlockHeight(font.title, 1, scale) + 2 * space.tiny
  return Math.max(radioCardCover, text) + 2 * space.medium + 2 * space.small
}
