import { StyleSheet, View } from 'react-native'
import { pop } from '@/navigation'
import PartyLauncher from '@/components/party/PartyLauncher'
import { font, IconButton, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { NAV_SHEAR_NATIVE_IDS } from '@/config/constant'
import { useI18n } from '@/lang'
import { usePlaybackListName } from '@/components/player/usePlaybackListName'
import { useParty } from '@/store/party/hook'
import { usePlayMusicInfo } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import MoreBtn from '../Player/components/MoreBtn'

export default function Header({ componentId }: { componentId: string }) {
  const t = useI18n()
  const theme = useTheme()
  const { listId, isTempPlay } = usePlayMusicInfo()
  const { room } = useParty()
  const name = usePlaybackListName(listId) ?? (isTempPlay ? t(room ? 'player_listen_together' : 'phase1_queue_later') : '')

  return <View style={styles.header} nativeID={NAV_SHEAR_NATIVE_IDS.playDetail_header}>
    <IconButton icon="chevron-down" accessibilityLabel={t('player_collapse')} onPress={() => { void pop(componentId) }} />
    <View style={styles.from}>
      <Text size={font.caption} numberOfLines={1} color={theme['c-text-sub']}>{t('player_now_playing')}</Text>
      {name ? <Text size={font.secondary} numberOfLines={1} style={styles.name}>{name}</Text> : null}
    </View>
    <PartyLauncher />
    <MoreBtn />
  </View>
}

const styles = StyleSheet.create({
  header: { height: size.header, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.small },
  // One button on the left, two on the right: the padding keeps the text in the middle of the screen.
  from: { flex: 1, paddingLeft: size.touch, alignItems: 'center' },
  name: { fontWeight: font.medium },
})
