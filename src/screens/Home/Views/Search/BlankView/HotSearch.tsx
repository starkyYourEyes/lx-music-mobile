import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { ChipBar, SectionHeader, space } from '@/components/ui'
import { getList } from '@/core/hotSearch'
import { useI18n } from '@/lang'
import type { Source } from '@/store/hotSearch/state'

export default function HotSearch({ source, onSearch }: { source: Source, onSearch: (word: string) => void }) {
  const [words, setWords] = useState<string[]>([])
  const t = useI18n()
  useEffect(() => {
    let active = true
    void getList(source).then(list => {
      if (active) setWords([...new Set(list)])
    }).catch(() => {})
    return () => { active = false }
  }, [source])

  if (!words.length) return null
  return <View>
    <SectionHeader title={t('search_hot_search')} />
    <View style={{ paddingLeft: space.gutter, marginBottom: space.small }}>
      <ChipBar value={null} items={words.map(word => ({ id: word, label: word }))} onChange={word => { if (word) onSearch(word) }} />
    </View>
  </View>
}
