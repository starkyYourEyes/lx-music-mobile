import { useCallback, useEffect, useRef, useState } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import { type InputType } from '@/components/common/Input'
import { addHistoryWord, setSearchText } from '@/core/search/search'
import commonState from '@/store/common/state'
import searchMusicState, { type Source } from '@/store/search/music/state'
import searchSonglistState from '@/store/search/songlist/state'
import searchState, { type SearchType } from '@/store/search/state'
import { getSearchSetting, saveSearchSetting } from '@/utils/data'
import { useBackHandler } from '@/utils/hooks/useBackHandler'
import BlankView from './BlankView'
import Header from './Header'
import List from './List'
import TipList from './TipList'

const sourcesFor = (type: SearchType) => type == 'music' ? searchMusicState.sources : searchSonglistState.sources

export default function Search() {
  const { width, height } = useWindowDimensions()
  const landscape = width > height
  const input = useRef<InputType>(null)
  const [text, setText] = useState(searchState.searchText)
  const [submitted, setSubmitted] = useState(searchState.searchText)
  const [focused, setFocused] = useState(false)
  const [selection, setSelection] = useState<{ exit: () => void } | null>(null)
  const [filters, setFilters] = useState<Awaited<ReturnType<typeof getSearchSetting>>>()
  const keyword = text.trim()
  const searched = keyword != '' && submitted == keyword
  const showTips = keyword != '' && (focused || !searched)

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

  const clear = () => {
    setSubmitted('')
    setSearchText('')
  }

  // One step at a time: suggestions, results, start page.
  const back = useCallback(() => {
    input.current?.blur()
    setFocused(false)
    if (focused && searched) return
    setText('')
    clear()
  }, [focused, searched])
  const canBack = text != '' || focused
  useBackHandler(useCallback(() => {
    if (commonState.navActiveId != 'nav_search' || Object.keys(commonState.componentIds).length > 1) return false
    if (selection) selection.exit()
    else if (canBack) back()
    else return false
    return true
  }, [selection, canBack, back]))

  const chooseFilters = (type: SearchType, requested: Source) => {
    if (!filters) return
    const source = sourcesFor(type).includes(requested) ? requested : 'all'
    const next = { type, source, temp_source: source == 'all' ? filters.temp_source : source }
    setFilters(next)
    void saveSearchSetting(next)
    if (keyword) submit(keyword)
  }

  return <View style={styles.page}>
    <Header ref={input} landscape={landscape} value={text} onChangeText={value => {
      setText(value)
      if (!value.trim()) clear()
    }} onSubmit={submit} onFocus={() => { setFocused(true) }} onBlur={() => { setFocused(false) }} onBack={canBack ? back : undefined}
      filters={searched && !showTips && !selection ? filters : undefined} sources={sourcesFor(filters?.type ?? 'music')}
      onFiltersChange={chooseFilters} />
    <View style={styles.page}>
      {filters && (keyword
        ? searched && <List key={JSON.stringify([submitted, filters.type, filters.source])}
            text={submitted} source={filters.source} type={filters.type} onSelecting={exit => { setSelection(exit ? { exit } : null) }} />
        : <BlankView onSearch={submit} source={filters.source} landscape={landscape} />)}
      {showTips && filters ? <TipList key={keyword + ':' + filters.source} keyword={keyword}
        source={filters.source == 'all' ? filters.temp_source : filters.source}
        onDismiss={() => { input.current?.blur() }} onSearch={submit} /> : null}
    </View>
  </View>
}

const styles = StyleSheet.create({ page: { flex: 1 } })
