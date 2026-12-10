export const marqueeGap = 24
const speed = 30 // dp per second

export function marqueePlan(textWidth: number, boxWidth: number) {
  if (boxWidth <= 0 || textWidth <= boxWidth) return { distance: 0, duration: 0 }
  const distance = textWidth + marqueeGap
  return { distance, duration: Math.round(distance / speed * 1000) }
}
