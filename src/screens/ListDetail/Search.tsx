import { useMemo, useState } from 'react'
import { FlatList, StyleSheet, TouchableOpacity, View } from 'react-native'
import { EmptyState, IconButton, SearchField, font, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { searchListMusic } from '../Home/Views/Mylist/MusicList/listAction'
import { trackKey } from './model'

export default function Search({ songs, inset, onSelect, onClose }: {
  songs: LX.Music.MusicInfo[]
  inset: number
  onSelect: (song: LX.Music.MusicInfo) => void
  onClose: () => void
}) {
  const theme = useTheme()
  const t = useI18n()
  const [query, setQuery] = useState('')
  const text = query.trim()
  const results = useMemo(() => text ? searchListMusic(songs, text) : songs, [text, songs])
  return <View style={[styles.layer, { paddingTop: inset, backgroundColor: theme['c-bg'] }]}>
    <View style={styles.bar}>
      <IconButton icon="chevron-left" accessibilityLabel={t('close')} onPress={onClose} />
      <SearchField autoFocus value={query} placeholder={t('detail_search')} onChangeText={setQuery} />
    </View>
    <FlatList keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" data={results} keyExtractor={trackKey} style={styles.results}
      ListEmptyComponent={<EmptyState icon="search-2" title={t('detail_search_empty')} />}
      getItemLayout={(_, index) => ({ length: size.row, offset: index * size.row, index })}
      renderItem={({ item }) => <TouchableOpacity accessibilityRole="button" style={styles.result} onPress={() => { onSelect(item) }}>
        <Text numberOfLines={1} size={font.title}>{item.name}</Text>
        <Text numberOfLines={1} size={font.secondary} color={theme['c-text-sub']}>{[item.singer, item.meta?.albumName].filter(Boolean).join(' · ')}</Text>
      </TouchableOpacity>} />
  </View>
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFillObject, zIndex: 4 },
  bar: { height: size.header, paddingLeft: space.small, paddingRight: space.gutter, flexDirection: 'row', alignItems: 'center', gap: space.tiny },
  results: { flex: 1 },
  result: { height: size.row, justifyContent: 'center', paddingHorizontal: space.gutter },
})
