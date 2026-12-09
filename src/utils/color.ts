export type Rgb = [number, number, number]

export const parseRgb = (color: string): Rgb | null => {
  if (/^#(?:[0-9a-f]{3}){1,2}$/i.test(color)) {
    const hex = color.length == 4 ? [...color.slice(1)].map(char => char + char).join('') : color.slice(1)
    return [0, 2, 4].map(start => parseInt(hex.slice(start, start + 2), 16)) as Rgb
  }
  const match = /^(rgb|rgba)\(\s*(\d{1,3}),\s*(\d{1,3}),\s*(\d{1,3})\s*(,\s*1(?:\.0+)?)?\s*\)$/.exec(color)
  if (!match || (match[1] == 'rgba') != Boolean(match[5])) return null
  const channels: Rgb = [Number(match[2]), Number(match[3]), Number(match[4])]
  return channels.some(channel => channel > 255) ? null : channels
}

export const rgbToHsl = (r: number, g: number, b: number): [number, number, number] => {
  r /= 255
  g /= 255
  b /= 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max == min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h
  if (max == r) h = (g - b) / d + (g < b ? 6 : 0)
  else if (max == g) h = (b - r) / d + 2
  else h = (r - g) / d + 4
  return [h / 6, s, l]
}

export const hslToRgb = (h: number, s: number, l: number): [number, number, number] => {
  if (s == 0) {
    const v = Math.round(l * 255)
    return [v, v, v]
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    if (t < 0) t += 1
    if (t > 1) t -= 1
    if (t < 1 / 6) return p + (q - p) * 6 * t
    if (t < 1 / 2) return q
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
    return p
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  ]
}
