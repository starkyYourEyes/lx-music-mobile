/** Share of the page height where the current line stands. */
export const lyricGuide = 0.4

/** Top of every line plus the end of the last one. A line that was not on screen yet counts with the estimate. */
export function lyricOffsets(count: number, heights: ReadonlyMap<number, number>, estimate: number) {
  const offsets = [0]
  for (let i = 0; i < count; i++) offsets.push(offsets[i] + (heights.get(i) ?? estimate))
  return offsets
}

/** The list starts with an empty space down to the guide, so its scroll position is the distance from the first line. */
export const lyricScrollTarget = (offsets: number[], index: number) => (offsets[index] + offsets[index + 1]) / 2

/** The line under the guide, or -1 without lyrics. */
export function lyricIndexAt(offsets: number[], position: number) {
  let low = 0
  let high = offsets.length - 2
  if (high < 0) return -1
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if (offsets[middle] <= position) low = middle
    else high = middle - 1
  }
  return low
}
