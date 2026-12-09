import { memo } from 'react'
import Text from './Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { Cover } from './Cover'
import { MediaRow } from './MediaRow'
import { font, size } from './tokens'

interface Props {
  coverNativeID?: string
  cover?: string
  title: string
  subtitle: string
  pinned?: boolean
  onPress: () => void
  onLongPress: () => void
  onMore?: () => void
}

export const PlaylistRow = memo(({ coverNativeID, cover, title, subtitle, pinned, onPress, onLongPress, onMore }: Props) => {
  const theme = useTheme()
  const t = useI18n()
  const detail = [pinned && t('ui_pinned'), subtitle].filter(Boolean).join(' · ')
  return (
    <MediaRow leading={<Cover nativeID={coverNativeID} uri={cover} size={size.cover} />} label={title + ' · ' + detail} moreLabel={t('ui_playlist_more') + ' · ' + title}
      onPress={onPress} onLongPress={onLongPress} onMore={onMore}>
      <Text numberOfLines={1} size={font.title} color={theme['c-text']}>{title}</Text>
      <Text numberOfLines={1} size={font.secondary} color={theme['c-text-sub']}>{detail}</Text>
    </MediaRow>
  )
})
