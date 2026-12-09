import { useState } from 'react'
import { StyleSheet, TouchableOpacity } from 'react-native'
import Image from '@/components/common/Image'
import { font, radius, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'

export default function CommentImage({ url }: { url: string }) {
  const [show, setShow] = useState(false)
  const theme = useTheme()
  const t = useI18n()
  if (show) return <Image url={url} resizeMode="contain" style={styles.image} onError={() => { setShow(false) }} />
  return <TouchableOpacity accessibilityRole="button" style={[styles.button, { backgroundColor: theme['c-surface-2'] }]} onPress={() => { setShow(true) }}>
    <Text size={font.secondary}>{t('comment_show_image')}</Text>
  </TouchableOpacity>
}

const styles = StyleSheet.create({
  image: { height: 200, width: '100%', marginTop: space.small, borderRadius: radius.card },
  button: { alignSelf: 'flex-start', minHeight: size.touch, paddingHorizontal: space.medium, justifyContent: 'center', marginTop: space.small, borderRadius: radius.card },
})
