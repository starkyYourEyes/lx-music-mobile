import { StyleSheet, View } from 'react-native'
import StatusBar from '@/components/common/StatusBar'
import { IconButton, font, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useI18n } from '@/lang'
import { pop } from '@/navigation'
import { useStatusbarHeight } from '@/store/common/hook'

export default function Header({ componentId, musicInfo }: { componentId: string, musicInfo: LX.Music.MusicInfo | null }) {
  const t = useI18n()
  const top = useStatusbarHeight()
  return <View style={{ paddingTop: top }}>
    <StatusBar />
    <View style={styles.bar}>
      <IconButton icon="chevron-left" accessibilityLabel={t('phase1_back')} onPress={() => { void pop(componentId) }} />
      <Text accessibilityRole="header" numberOfLines={1} size={font.pageTitle} style={styles.title}>
        {musicInfo ? t('comment_title', { name: musicInfo.name, singer: musicInfo.singer }) : t('player_comments')}
      </Text>
    </View>
  </View>
}

const styles = StyleSheet.create({
  bar: { height: size.header, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.small },
  title: { flex: 1, fontWeight: font.bold, marginHorizontal: space.small },
})
