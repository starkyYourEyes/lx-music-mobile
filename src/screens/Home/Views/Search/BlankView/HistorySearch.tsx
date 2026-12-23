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
  return <View style={styles.section}>
    <SectionHeader title={t('ui_recent_searches')}>
      <IconButton quiet icon="remove" accessibilityLabel={t('ui_clear_recent_searches')} onPress={() => {
        clearHistoryList()
        setWords([])
      }} />
    </SectionHeader>
    <ChipBar items={words.map(word => ({ id: word, label: word }))} value={null} onChange={word => { if (word) onSearch(word) }}
      onLongPress={word => {
        const index = words.indexOf(word)
        if (index < 0) return
        removeHistoryWord(index)
        setWords(words.filter(item => item != word))
      }} />
  </View>
}

const styles = StyleSheet.create({ section: { marginBottom: space.medium } })
