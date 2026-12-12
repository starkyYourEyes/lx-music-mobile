import { font } from './tokens'

export function textBlockHeight(fontSize: number, lines: number, scale: number) {
  return Math.ceil(fontSize * scale * 1.5 * lines)
}

export function coverCardLabelHeight(scale: number) {
  return textBlockHeight(font.title, 2, scale) + textBlockHeight(font.secondary, 1, scale)
}

export const radioCardCover = 88
