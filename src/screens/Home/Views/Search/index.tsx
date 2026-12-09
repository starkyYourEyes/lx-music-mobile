import { useEffect, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { type InputType } from '@/components/common/Input'
import { addHistoryWord, setSearchText } from '@/core/search/search'
import searchMusicState, { type Source } from '@/store/search/music/state'
import searchSonglistState from '@/store/search/songlist/state'
import searchState, { type SearchType } from '@/store/search/state'
import { getSearchSetting, saveSearchSetting } from '@/utils/data'
import BlankView from './BlankView'
import HeaderBar from './HeaderBar'
import List from './List'
import TipList from './TipList'

const sourcesFor = (type: SearchType) => type == 'music' ? searchMusicState.sources : searchSonglistState.sources

export default function Search() {
  const input = useRef<InputType>(null)
  const [text, setText] = useState(searchState.searchText)
  const [submitted, setSubmitted] = useState(searchState.searchText)
  const [focused, setFocused] = useState(false)
  const [filters, setFilters] = useState<Awaited<ReturnType<typeof getSearchSetting>>>()
  const keyword = text.trim()

  useEffect(() => {
    let active = true
    void getSearchSetting().then(saved => {
      if (active) setFilters({ ...saved, source: sourcesFor(saved.type).includes(saved.source) ? saved.source : 'all' })
    })
    return () => { active = false }
  }, [])

  const submit = (value: string) => {
    const query = value.trim()
    setText(query)
    setSubmitted(query)
    setSearchText(query)
    setFocused(false)
    input.current?.blur()
    void addHistoryWord(query)
  }

  const chooseFilters = (type: SearchType, requested: Source) => {
    if (!filters) return
    const source = sourcesFor(type).includes(requested) ? requested : 'all'
    const next = { type, source, temp_source: source == 'all' ? filters.temp_source : source }
    setFilters(next)
    void saveSearchSetting(next)
    if (keyword) submit(keyword)
  }

  return <View style={styles.page}>
    <HeaderBar ref={input} value={text} onChangeText={value => {
      setText(value)
      if (!value.trim()) {
        setSubmitted('')
        setSearchText('')
      }
    }} onSubmit={submit} onShowTips={() => { setFocused(true) }} onBlur={() => { setFocused(false) }}
      filters={keyword && filters ? filters : undefined} sources={sourcesFor(filters?.type ?? 'music')}
      onFiltersChange={chooseFilters} />
    <View style={styles.page}>
      {filters && (keyword
        ? submitted == keyword && <List key={JSON.stringify([submitted, filters.type, filters.source])}
            text={submitted} source={filters.source} type={filters.type} />
        : <BlankView onSearch={submit} source={filters.source} />)}
      {focused && keyword && filters ? <TipList key={keyword + ':' + filters.source} keyword={keyword}
        source={filters.source == 'all' ? filters.temp_source : filters.source}
        onDismiss={() => { setFocused(false) }} onSearch={submit} /> : null}
    </View>
  </View>
}

const styles = StyleSheet.create({ page: { flex: 1 } })
