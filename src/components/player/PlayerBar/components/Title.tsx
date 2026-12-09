import { View } from 'react-native'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'

export default function Title({ music }: { music: LX.Player.MusicInfo }) {
  const t = useI18n()
  const theme = useTheme()
  return <View style={{ flex: 1, minWidth: 0 }}>
    <Text size={16} numberOfLines={1} color={theme['c-text']}>{music.id ? music.name : t('ui_player_empty')}</Text>
    {music.id && <Text size={13} numberOfLines={1} color={theme['c-text-sub']}>
      {[music.singer, music.qualityVerified && music.quality].filter(Boolean).join(' · ')}
    </Text>}
  </View>
}
