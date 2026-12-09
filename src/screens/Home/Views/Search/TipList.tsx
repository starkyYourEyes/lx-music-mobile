import { useEffect, useState } from 'react'
import { FlatList, Pressable, StyleSheet, TouchableOpacity, View } from 'react-native'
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

  if (!tips.length) return null
  return <View style={styles.overlay}>
    <FlatList data={tips} keyExtractor={word => word} keyboardShouldPersistTaps="always"
      style={[styles.list, { backgroundColor: theme['c-surface-1'] }]}
      getItemLayout={(_, index) => ({ length: size.touch, offset: size.touch * index, index })}
      renderItem={({ item }) => <TouchableOpacity style={styles.row} accessibilityRole="button" onPress={() => { onSearch(item) }}>
        <Text numberOfLines={1} size={font.title}>{item}</Text>
      </TouchableOpacity>} />
    <Pressable style={styles.dismiss} accessibilityRole="button" accessibilityLabel={t('close')} onPress={onDismiss} />
  </View>
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, zIndex: 1 },
  list: { flexGrow: 0, maxHeight: '80%' },
  row: { height: size.touch, justifyContent: 'center', paddingHorizontal: space.gutter },
  dismiss: { flex: 1 },
})
