import { memo, useMemo, useState } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { font, size, space } from '@/components/ui'
import { useI18n } from '@/lang'
import Text from '@/components/ui/Text'
import { useTheme } from '@/store/theme/hook'

const TEXT_LIMIT = 160
const SUB_TEXT_LIMIT = TEXT_LIMIT * 1.2
// const CHAR_RXP = /\n/g

export default memo(({ text }: { text: string }) => {
  const [show, setShow] = useState(false)
  const theme = useTheme()
  const t = useI18n()

  const length = useMemo(() => {
    // text.length + (text.match(CHAR_RXP)?.length ?? 0) * 40
    let count = 0
    let bCount = 0
    let subLength = 0
    for (let i = 0; i < text.length; i++) {
      let char = text.charAt(i)
      if (char == '\n') {
        count += bCount * 24 + 20
        bCount++
      } else {
        count++
        if (char.trim() != '') bCount &&= 0
      }
      if (!subLength && count > TEXT_LIMIT) subLength = i
      if (count >= SUB_TEXT_LIMIT) return subLength
    }
    return 0
  }, [text])

  return (
    length ? (
      <View>
        {
          show ? <Text selectable size={font.title} style={styles.text}>{text}</Text>
            : <Text selectable size={font.title} style={styles.text}>{text.substring(0, length)} <Text size={font.title} color={theme['c-text-sub']}>……</Text></Text>
        }
        <TouchableOpacity accessibilityRole="button" style={styles.toggle} onPress={() => { setShow(!show) }}>
          <Text size={font.secondary} color={theme['c-accent']}>{show ? t('comment_hide_text') : t('comment_show_text')}</Text>
        </TouchableOpacity>

      </View>
    ) : <Text selectable size={font.title} style={styles.text}>{text}</Text>
  )
})

const styles = StyleSheet.create({
  text: {
    marginTop: space.small,
  },
  toggle: {
    minHeight: size.touch,
    justifyContent: 'center',
    alignSelf: 'flex-end',
  },
})
