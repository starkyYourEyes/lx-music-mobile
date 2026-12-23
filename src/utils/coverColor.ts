import { NativeModules } from 'react-native'
import { hslToRgb, parseRgb, rgbToHsl } from './color'
import { scaledUri } from './imageUri'

export interface CoverPalette {
  /** Base accent, used for glows and the progress ring: "r, g, b" */
  accent: string
  /** Accent tuned for readable text on light backgrounds: "r, g, b" */
  textLight: string
  /** Accent tuned for readable text on dark backgrounds: "r, g, b" */
  textDark: string
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

const toRgbString = ([r, g, b]: [number, number, number]) => `${r}, ${g}, ${b}`

/**
 * Pick a representative, reasonably vivid colour from RGBA pixel data.
 * Pixels are bucketed by hue; each bucket is weighted by saturation so a large
 * grey area does not win over a smaller but characteristic colour.
 */
export const pickAccentFromPixels = (data: Uint8ClampedArray | number[]): [number, number, number] | null => {
  const BUCKETS = 24
  const weight = new Float64Array(BUCKETS)
  const sumR = new Float64Array(BUCKETS)
  const sumG = new Float64Array(BUCKETS)
  const sumB = new Float64Array(BUCKETS)
  let greyR = 0
  let greyG = 0
  let greyB = 0
  let greyCount = 0

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 125) continue
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    const [h, s, l] = rgbToHsl(r, g, b)
    if (s < 0.18 || l < 0.08 || l > 0.94) {
      greyR += r
      greyG += g
      greyB += b
      greyCount++
      continue
    }
    const bucket = Math.min(BUCKETS - 1, Math.floor(h * BUCKETS))
    // favour saturated mid-tones
    const w = s * (1 - Math.abs(l - 0.5) * 1.2)
    weight[bucket] += w
    sumR[bucket] += r * w
    sumG[bucket] += g * w
    sumB[bucket] += b * w
  }

  let best = -1
  let bestWeight = 0
  for (let i = 0; i < BUCKETS; i++) {
    // smooth with neighbours so adjacent hues reinforce each other
    const w = weight[i] + (weight[(i + 1) % BUCKETS] + weight[(i + BUCKETS - 1) % BUCKETS]) * 0.5
    if (w > bestWeight) {
      bestWeight = w
      best = i
    }
  }

  if (best > -1 && weight[best] > 0) {
    return [
      Math.round(sumR[best] / weight[best]),
      Math.round(sumG[best] / weight[best]),
      Math.round(sumB[best] / weight[best]),
    ]
  }
  if (greyCount) return [Math.round(greyR / greyCount), Math.round(greyG / greyCount), Math.round(greyB / greyCount)]
  return null
}

/** Derive glow + light/dark readable text variants from a raw accent colour. */
export const buildCoverPalette = ([r, g, b]: [number, number, number]): CoverPalette => {
  const [h, s, l] = rgbToHsl(r, g, b)
  // near-grey covers keep a hint of their tint but never become neon
  const sat = s < 0.12 ? s : clamp(s, 0.38, 0.82)
  return {
    accent: toRgbString(hslToRgb(h, sat, clamp(l, 0.45, 0.62))),
    textLight: toRgbString(hslToRgb(h, Math.min(sat, 0.7), clamp(l, 0.28, 0.36))),
    textDark: toRgbString(hslToRgb(h, Math.min(sat, 0.75), clamp(l, 0.7, 0.8))),
  }
}

type Mode = 'dark' | 'light'
const SAMPLE_SIZE = 32
const CACHE_LIMIT = 60
const accents = new Map<string, string>()
const pending = new Map<string, Promise<string | null>>()

export const coverBackground = (accent: string, mode: Mode) => {
  const rgb = parseRgb(accent) ?? [0, 0, 0] as const
  const [h, s, l] = rgbToHsl(...rgb)
  // Round the boundary inward so 8-bit RGB stays on the requested side.
  const target = mode == 'dark' ? Math.min(l, Math.floor(0.32 * 255) / 255) : Math.max(l, Math.ceil(0.82 * 255) / 255)
  return `rgb(${toRgbString(hslToRgb(h, s, target))})`
}

const sampleAccent = async(url: string) => {
  const pixels: number[] | null = await NativeModules.CoverColor.samplePixels(scaledUri(url, SAMPLE_SIZE), SAMPLE_SIZE)
  const rgb = pixels && pickAccentFromPixels(pixels)
  if (!rgb) return null
  const accent = `rgb(${buildCoverPalette(rgb).accent})`
  if (accents.size >= CACHE_LIMIT) accents.delete(accents.keys().next().value!)
  accents.set(url, accent)
  return accent
}

/** The background of a cover that has been looked at before. */
export const knownCoverColor = (url: string, mode: Mode) => {
  const accent = accents.get(url)
  return accent ? coverBackground(accent, mode) : null
}

export const getCoverColor = async(url: string | null | undefined, mode: Mode, fallbackAccent: string): Promise<string> => {
  if (!url) return coverBackground(fallbackAccent, mode)
  const cached = accents.get(url)
  if (cached) {
    accents.delete(url)
    accents.set(url, cached)
    return coverBackground(cached, mode)
  }
  let request = pending.get(url)
  if (!request) {
    request = sampleAccent(url).catch(() => null).finally(() => { pending.delete(url) })
    pending.set(url, request)
  }
  return coverBackground(await request ?? fallbackAccent, mode)
}
