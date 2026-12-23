import { useEffect, useState } from 'react'
import { FlatList, Pressable, StyleSheet, TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { font, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { setTipList, setTipListInfo } from '@/core/search/search'
import { useI18n } from '@/lang'
import searchState from '@/store/search/state'
import { useTheme } from '@/store/theme/hook'
import musicSdk from '@/utils/musicSdk'

interface Props {
  keyword: string
  source: LX.OnlineSource
  onSearch: (keyword: string) => void
  onDismiss: () => void
}

export default function TipList({ keyword, source, onSearch, onDismiss }: Props) {
  const theme = useTheme()
  const t = useI18n()
  const [tips, setTips] = useState<string[]>(() => {
    const cached = searchState.tipListInfo
    return cached.text == keyword && cached.source == source ? cached.list : []
  })
  useEffect(() => {
    let active = true
    const timer = setTimeout(() => {
      void musicSdk[source].tipSearch.search(keyword).then((words: string[]) => {
        if (!active) return
        const list = [...new Set(words.filter(Boolean))]
        setTipListInfo(keyword, source)
        setTipList(list)
        setTips(list)
      }).catch(() => {})
    }, 200)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [keyword, source])

  const row = (label: string, word: string) => <TouchableOpacity style={styles.row} accessibilityRole="button" onPress={() => { onSearch(word) }}>
    <Icon name="search-2" rawSize={18} color={theme['c-text-sub']} />
    <Text numberOfLines={1} size={font.title} style={styles.word}>{label}</Text>
  </TouchableOpacity>
  return <View style={[styles.page, { backgroundColor: theme['c-bg'] }]}>
    <FlatList data={tips} keyExtractor={word => word} keyboardShouldPersistTaps="always" style={styles.list}
      getItemLayout={(_, index) => ({ length: size.action, offset: size.action * (index + 1), index })}
      ListHeaderComponent={row(t('search_for', { text: keyword }), keyword)}
      renderItem={({ item }) => row(item, item)} />
    <Pressable style={styles.dismiss} accessible={false} onPress={onDismiss} />
  </View>
}

const styles = StyleSheet.create({
  page: { ...StyleSheet.absoluteFillObject, zIndex: 1 },
  list: { flexGrow: 0 },
  row: { height: size.action, paddingHorizontal: space.gutter, flexDirection: 'row', alignItems: 'center', gap: space.gutter },
  word: { flex: 1 },
  dismiss: { flex: 1 },
})
