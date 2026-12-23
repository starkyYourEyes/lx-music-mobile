import { size, space } from '@/components/ui/tokens'
import { isHorizontalMode } from '@/utils/common'

export function getDetailLayout(width: number, height: number, viewport: number, scale: number) {
  const percent = Math.min(140, Math.max(80, scale))
  if (!isHorizontalMode(width, height)) {
    // The title stands beside the sleeve, so it never takes more than two fifths of the width.
    return { horizontal: false, coverSize: Math.round(Math.min(width * 0.4, Math.min(width, 520) * 0.32 * percent / 100)) } as const
  }

  const maxHeaderHeight = Math.max(0, Math.floor(viewport - size.row))
  const available = Math.max(0, maxHeaderHeight - 2 * space.small)
  // Two track thumbnails keep the artwork legible, three track rows cap it on tablets.
  // On short windows the first song and header padding take priority over the minimum.
  const preferred = Math.floor(viewport * 0.45 * percent / 100)
  const coverSize = Math.min(available, 3 * size.row, Math.max(2 * size.cover, preferred))
  return { horizontal: true, coverSize, maxHeaderHeight } as const
}

export type DetailLayout = ReturnType<typeof getDetailLayout>
