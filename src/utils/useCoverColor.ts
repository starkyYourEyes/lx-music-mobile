import { useEffect, useState } from 'react'

import { useTheme } from '@/store/theme/hook'
import { coverBackground, getCoverColor, knownCoverColor } from './coverColor'

/**
 * The background colour that belongs to a cover. Fade between two values with `CrossFade`.
 * Without a cover it is made from `fallback`, normally the accent. While a cover is looked at for
 * the first time the colour is neutral, so that no colour shows up that belongs to nothing.
 */
export const useCoverColor = (url: string | null | undefined, visible = true, fallback?: string): string => {
  const theme = useTheme()
  const mode = theme.isDark ? 'dark' : 'light'
  const base = fallback ?? theme['c-accent']
  const [color, setColor] = useState(() => url ? knownCoverColor(url, mode) ?? theme['c-surface-1'] : coverBackground(base, mode))

  useEffect(() => {
    if (!visible) return
    let active = true
    void getCoverColor(url, mode, base).then(target => { if (active) setColor(target) })
    return () => { active = false }
  }, [url, mode, base, visible])
  return color
}

export default useCoverColor
