import { font, size, space } from './tokens'

export function textBlockHeight(fontSize: number, lines: number, scale: number) {
  return Math.ceil(fontSize * scale * 1.5 * lines)
}

export function coverCardLabelHeight(scale: number) {
  return textBlockHeight(font.card, 2, scale) + textBlockHeight(font.caption, 1, scale)
}

/** A colour tile holds two lines of its title, whatever the text size. */
export const browseTileHeight = (scale: number) => Math.max(size.tile, 2 * space.medium + textBlockHeight(font.card + 1, 2, scale))

export const radioCardCover = 80
