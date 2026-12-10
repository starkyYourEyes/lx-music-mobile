import { size, space } from '@/components/ui/tokens'
import { coverCardLabelHeight } from '@/components/ui/cardLayout'

export function getLibraryGridLayout(width: number, availableHeight: number, landscape: boolean, fontScale: number) {
  const labelHeight = Math.max(size.touch, coverCardLabelHeight(fontScale))
  const rowSpacing = labelHeight + space.gutter
  // Include a trailing gap so each column has the same pitch.
  const span = width - 2 * space.gutter + space.medium
  let columns = Math.max(2, Math.floor(span / (160 + space.medium)))
  // Two list thumbnails leave room for the 44 dp menu button and a label beside it.
  const minSide = landscape ? 2 * size.cover : size.cover
  let maxSide = Infinity
  if (landscape) {
    maxSide = Math.max(minSide, availableHeight - rowSpacing)
    // On short viewports, aim for a column pitch of half the visible height.
    // Go below shelf artwork size only when the first row needs the space.
    const targetSide = Math.min(maxSide, Math.max(size.shelfCard, availableHeight / 2 - space.medium))
    const fittingColumns = Math.floor(span / (targetSide + space.medium))
    const maxColumns = Math.max(1, Math.floor(span / (minSide + space.medium)))
    columns = Math.min(maxColumns, Math.max(columns, fittingColumns))
  }
  const side = Math.max(minSide, Math.min(maxSide, span / columns - space.medium))
  return { columns, side, rowHeight: side + rowSpacing }
}
