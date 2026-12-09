import { useEffect, useRef, useState } from 'react'

import { useTheme } from '@/store/theme/hook'
import { parseRgb } from './color'
import { coverBackground, getCoverColor } from './coverColor'

const TRANSITION_MS = 200

export const useCoverColor = (url: string | null | undefined, visible = true): string => {
  const theme = useTheme()
  const mode = theme.isDark ? 'dark' : 'light'
  const accent = theme['c-accent']
  const [color, setColor] = useState(() => coverBackground(accent, mode))
  const displayed = useRef(color)

  useEffect(() => {
    if (!visible) return
    let active = true
    let frame: number | undefined
    void getCoverColor(url, mode, accent).then(target => {
      if (!active || target == displayed.current) return
      const from = parseRgb(displayed.current)!
      const to = parseRgb(target)!
      const start = performance.now()
      const tick = (now: number) => {
        if (!active) return
        const progress = Math.min(1, (now - start) / TRANSITION_MS)
        const rgb = from.map((channel, i) => Math.round(channel + (to[i] - channel) * progress))
        displayed.current = `rgb(${rgb.join(', ')})`
        setColor(displayed.current)
        if (progress < 1) frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    })
    return () => {
      active = false
      if (frame != null) cancelAnimationFrame(frame)
    }
  }, [url, mode, accent, visible])
  return color
}

export default useCoverColor
