export function resolveSwipeAction(dx: number, vx: number, width: number): 'next' | 'prev' | null {
  if (width <= 0 || Math.abs(dx) <= 8) return null
  const fling = Math.abs(vx) >= 0.6 && Math.sign(vx) == Math.sign(dx)
  if (Math.abs(dx) <= width / 3 && !fling) return null
  return dx < 0 ? 'next' : 'prev'
}
