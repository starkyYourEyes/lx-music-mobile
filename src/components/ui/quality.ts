/** Raw quality ids as listeners know them. Standard quality has no name of its own. */
export function qualityLabel(quality?: string | null) {
  switch (quality) {
    case 'flac24bit': return '24bit'
    case 'flac':
    case 'ape':
    case 'wav': return 'SQ'
    case '320k': return 'HQ'
    default: return quality ?? ''
  }
}

/** The tag of a song in a list: only better than standard quality is worth one. */
export const qualityBadge = (quality?: string | null) => {
  const label = qualityLabel(quality)
  return label == '24bit' || label == 'SQ' || label == 'HQ' ? label : null
}
