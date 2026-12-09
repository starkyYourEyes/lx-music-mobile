import { useMemo, useState } from 'react'
import { FlatList, Keyboard, Pressable, StyleSheet, TouchableOpacity, View } from 'react-native'
import Input from '@/components/common/Input'
import { IconButton, font, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { searchListMusic } from '../Home/Views/Mylist/MusicList/listAction'
import { trackKey } from './model'

export default function Search({ songs, onSelect, onClose }: {
  songs: LX.Music.MusicInfo[]
  onSelect: (song: LX.Music.MusicInfo) => void
  onClose: () => void
}) {
  const theme = useTheme()
  const t = useI18n()
  const [query, setQuery] = useState('')
  const [suggesting, setSuggesting] = useState(true)
  const results = useMemo(() => query.trim() && suggesting ? searchListMusic(songs, query.trim()) : [], [query, suggesting, songs])
  return <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, styles.layer]}>
    <View style={[styles.bar, { backgroundColor: theme['c-surface-1'] }]}>
      <View style={styles.input}><Input autoFocus clearBtn value={query} placeholder={t('detail_search')} onFocus={() => { setSuggesting(true) }}
        onChangeText={value => { setQuery(value); setSuggesting(true) }} /></View>
      <IconButton icon="close" accessibilityLabel={t('close')} onPress={onClose} />
    </View>
    {suggesting && !!query.trim() && <>
      <Pressable accessibilityRole="button" accessibilityLabel={t('close')} style={[StyleSheet.absoluteFill, styles.mask]}
        onPress={() => { setSuggesting(false); Keyboard.dismiss() }} />
      <FlatList keyboardShouldPersistTaps="handled" data={results} keyExtractor={trackKey} style={[styles.results, { backgroundColor: theme['c-surface-1'] }]}
        ListEmptyComponent={<Text size={font.secondary} style={styles.result}>{t('no_item')}</Text>}
        getItemLayout={(_, index) => ({ length: size.row, offset: index * size.row, index })}
        renderItem={({ item }) => <TouchableOpacity style={styles.result} onPress={() => { onSelect(item) }}>
          <Text numberOfLines={1} size={font.title}>{item.name}</Text>
          <Text numberOfLines={1} size={font.secondary} color={theme['c-text-sub']}>{[item.singer, item.meta?.albumName].filter(Boolean).join(' · ')}</Text>
        </TouchableOpacity>} />
    </>}
  </View>
}
const styles = StyleSheet.create({
  layer: { zIndex: 4 },
  bar: { height: size.header, paddingHorizontal: space.small, flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1 },
  mask: { top: size.header },
  results: { flexGrow: 0, maxHeight: '65%' },
  result: { height: size.row, justifyContent: 'center', paddingHorizontal: space.gutter },
})
