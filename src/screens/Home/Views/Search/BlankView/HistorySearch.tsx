import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { ChipBar, IconButton, SectionHeader, space } from '@/components/ui'
import { clearHistoryList, getSearchHistory, removeHistoryWord } from '@/core/search/search'
import { useI18n } from '@/lang'

export default function HistorySearch({ onSearch }: { onSearch: (word: string) => void }) {
  const [words, setWords] = useState<string[]>([])
  const t = useI18n()
  useEffect(() => {
    let active = true
    void getSearchHistory().then(list => { if (active) setWords([...list]) })
    return () => { active = false }
  }, [])

  if (!words.length) return null
  return <View>
    <View style={styles.header}>
      <View style={styles.title}><SectionHeader title={t('ui_recent_searches')} /></View>
      <IconButton icon="eraser" accessibilityLabel={t('ui_clear_recent_searches')} onPress={() => {
        clearHistoryList()
        setWords([])
      }} />
    </View>
    <View style={styles.words}>
      <ChipBar items={words.map(word => ({ id: word, label: word }))} value={null} onChange={word => { if (word) onSearch(word) }}
        onLongPress={word => {
          const index = words.indexOf(word)
          if (index < 0) return
          removeHistoryWord(index)
          setWords(words.filter(item => item != word))
        }} />
    </View>
  </View>
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingRight: space.small },
  title: { flex: 1 },
  words: { paddingLeft: space.gutter, marginBottom: space.small },
})
