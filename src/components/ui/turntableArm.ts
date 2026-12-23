/** Where the needle stands, in degrees around the pivot. */
export const armRest = -27
const armStart = -14
const armEnd = -3

/** On a real record the needle moves inwards while a song plays. */
export function armAngle(playing: boolean, position: number, duration: number) {
  if (!playing) return armRest
  const progress = duration > 0 ? Math.min(1, Math.max(0, position / duration)) : 0
  // Half a degree is about the smallest visible step; anything finer only costs animations.
  return Math.round((armStart + (armEnd - armStart) * progress) * 2) / 2
}
