import { font, size, space } from './tokens'

export function textBlockHeight(fontSize: number, lines: number, scale: number) {
  return Math.ceil(fontSize * scale * 1.5 * lines)
}

export function coverCardLabelHeight(scale: number) {
  return textBlockHeight(font.title, 2, scale) + textBlockHeight(font.secondary, 1, scale)
}

export function homeShelfRowHeight(scale: number) {
  const header = Math.max(size.touch, textBlockHeight(font.sectionTitle, 1, scale))
  return header + size.shelfCard + space.small + coverCardLabelHeight(scale) + space.gutter
}
