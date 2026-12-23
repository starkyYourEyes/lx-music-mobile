import { useEffect, useState } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { IconButton, SectionHeader, font, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { getList } from '@/core/hotSearch'
import { useI18n } from '@/lang'
import type { Source } from '@/store/hotSearch/state'
import { useTheme } from '@/store/theme/hook'

export default function HotSearch({ source, landscape, onSearch }: { source: Source, landscape: boolean, onSearch: (word: string) => void }) {
  const [words, setWords] = useState<string[]>([])
  const [expanded, setExpanded] = useState(false)
  const theme = useTheme()
  const t = useI18n()
  useEffect(() => {
    let active = true
    void getList(source).then(list => {
      if (active) setWords([...new Set(list)])
    }).catch(() => {})
    return () => { active = false }
  }, [source])

  if (!words.length) return null
  const few = landscape ? 12 : 10
  return <View style={styles.section}>
    <SectionHeader title={t('search_hot_search')}>
      {words.length > few && <IconButton quiet icon={expanded ? 'chevron-up' : 'chevron-down'}
        accessibilityLabel={t(expanded ? 'ui_show_less' : 'ui_show_more')} onPress={() => { setExpanded(!expanded) }} />}
    </SectionHeader>
    <View style={styles.words}>
      {(expanded ? words : words.slice(0, few)).map((word, index) => <TouchableOpacity key={word} accessibilityRole="button" accessibilityLabel={word}
        style={[styles.word, { width: landscape ? '25%' : '50%' }]} onPress={() => { onSearch(word) }}>
        <Text size={font.card} color={theme[index < 3 ? 'c-accent' : 'c-text-sub']} style={styles.rank}>{index + 1}</Text>
        <Text numberOfLines={1} size={font.card} style={styles.label}>{word}</Text>
      </TouchableOpacity>)}
    </View>
  </View>
}

const styles = StyleSheet.create({
  section: { marginBottom: space.medium },
  words: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: space.gutter },
  word: { height: size.touch, paddingRight: space.medium, flexDirection: 'row', alignItems: 'center' },
  rank: { minWidth: 26, paddingRight: space.small, fontWeight: font.bold },
  label: { flex: 1 },
})
