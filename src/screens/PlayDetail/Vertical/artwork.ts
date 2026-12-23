export type ArtworkStyle = LX.AppSetting['playDetail.style.artwork']

/** The largest artwork that leaves the title and all controls on the first screen. The record needs a margin for its arm. */
export const artworkSize = (style: ArtworkStyle, width: number, height: number) => Math.floor(style == 'record'
  ? Math.min(width - 80, height * 0.38)
  : Math.min(width - 48, height * 0.42))
