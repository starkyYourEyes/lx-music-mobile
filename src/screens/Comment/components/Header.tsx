import { StyleSheet, View } from 'react-native'
import StatusBar from '@/components/common/StatusBar'
import { IconButton, font, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useI18n } from '@/lang'
import { pop } from '@/navigation'
import { useStatusbarHeight } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'

export default function Header({ componentId, musicInfo }: { componentId: string, musicInfo: LX.Music.MusicInfo | null }) {
  const t = useI18n()
  const theme = useTheme()
  const top = useStatusbarHeight()
  return <View style={{ paddingTop: top }}>
    <StatusBar />
    <View style={styles.bar}>
      <IconButton icon="chevron-left" accessibilityLabel={t('phase1_back')} onPress={() => { void pop(componentId) }} />
      <View style={styles.heading}>
        <Text accessibilityRole="header" numberOfLines={1} size={font.sectionTitle} style={styles.title}>{t('player_comments')}</Text>
        {musicInfo ? <Text numberOfLines={1} size={font.secondary} color={theme['c-text-sub']}>{musicInfo.name + ' · ' + musicInfo.singer}</Text> : null}
      </View>
    </View>
  </View>
}

const styles = StyleSheet.create({
  bar: { minHeight: size.header, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.small },
  heading: { flex: 1, marginHorizontal: space.small },
  title: { fontWeight: font.bold },
})
