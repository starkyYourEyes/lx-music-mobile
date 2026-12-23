/** Height of the strip above the bottom edge that moves the progress instead of changing the song. */
export const seekEdge = 16

/** What a drag on the mini player does; `null` leaves the touch to the buttons below. */
export function resolveMiniDrag({ dx, dy, fromBottom, canSeek, canSwipe }: {
  dx: number
  dy: number
  /** Distance between the first touch and the bottom edge of the bar. */
  fromBottom: number
  canSeek: boolean
  canSwipe: boolean
}): 'seek' | 'swipe' | null {
  if (Math.abs(dx) <= 8 || Math.abs(dx) <= Math.abs(dy) * 1.5) return null
  if (canSeek && fromBottom <= seekEdge) return 'seek'
  return canSwipe ? 'swipe' : null
}
