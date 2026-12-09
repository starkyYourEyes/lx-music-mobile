import { font, size, space } from '@/components/ui/tokens'

export function getLibraryGridLayout(width: number, availableHeight: number, landscape: boolean, fontScale: number) {
  const labelHeight = Math.max(size.touch, Math.ceil((font.title + font.secondary) * fontScale * 1.5))
  const rowSpacing = labelHeight + space.gutter
  // Include a trailing gap so each column has the same pitch.
  const span = width - 2 * space.gutter + space.medium
  let columns = Math.max(2, Math.floor(span / (160 + space.medium)))
  // Two list thumbnails leave room for the 44 dp menu button and a label beside it.
  const minSide = landscape ? 2 * size.cover : size.cover
  let maxSide = Infinity
  if (landscape) {
    maxSide = Math.max(minSide, availableHeight - rowSpacing)
    const neededColumns = Math.ceil(span / (maxSide + space.medium))
    const maxColumns = Math.max(1, Math.floor(span / (minSide + space.medium)))
    columns = Math.min(maxColumns, Math.max(columns, neededColumns))
  }
  const side = Math.max(minSide, Math.min(maxSide, span / columns - space.medium))
  return { columns, side, rowHeight: side + rowSpacing }
}
