interface SwipeInput {
  dx: number
  dy?: number
  vx?: number
  width: number
}

export function resolveSwipeAction({ dx, dy = 0, vx = 0, width }: SwipeInput): 'next' | 'prev' | null {
  const distance = Math.abs(dx)
  if (width <= 0 || distance < Math.abs(dy) * 1.5) return null
  const fling = distance > 8 && Math.abs(vx) >= 0.6 && Math.sign(vx) == Math.sign(dx)
  if (distance > width / 3 || fling) return dx < 0 ? 'next' : 'prev'
  return null
}
