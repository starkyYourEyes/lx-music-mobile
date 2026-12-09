// The guide runs across the middle of the viewport, including for very tall rows.
export const lyricListPadding = (height: number, rowHeight: number) => Math.max(0, (height - rowHeight) / 2)

export function lyricIndexAtOffset(offset: number, rowHeight: number, count: number, height: number) {
  const position = offset + height / 2 - lyricListPadding(height, rowHeight)
  return Math.min(count - 1, Math.max(0, Math.floor(position / rowHeight)))
}
