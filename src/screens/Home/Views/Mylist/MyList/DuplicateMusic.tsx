import { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useState } from 'react'
import { FlatList, StyleSheet, TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { Badge, EmptyState, IconButton, PillButton, Sheet, font, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { getListMusics, removeListMusics } from '@/core/list'
import { playList } from '@/core/player/player'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { errorText } from '@/utils/errorText'
import { toast } from '@/utils/tools'
import { handleRemove } from '../MusicList/listAction'
import { filterDuplicateMusic, withoutDuplicates, type DuplicateMusicItem } from './utils'

const Entry = memo(({ item, first, selected, onSelect, onPlay, onRemove }: {
  item: DuplicateMusicItem
  /** The first of a group of songs that look alike. */
  first: boolean
  selected: boolean
  onSelect: (item: DuplicateMusicItem) => void
  onPlay: (item: DuplicateMusicItem) => void
  onRemove: (item: DuplicateMusicItem) => void
}) => {
  const t = useI18n()
  const theme = useTheme()
  const { name, singer, source, interval, meta } = item.musicInfo
  const subtitle = [singer, meta.albumName].filter(Boolean).join(' · ')
  return <View style={styles.row}>
    {first && <View style={[styles.divider, { backgroundColor: theme['c-divider'] }]} />}
    <TouchableOpacity style={styles.song} accessibilityRole="checkbox" accessibilityState={{ checked: selected }}
      accessibilityLabel={[name, subtitle, source, interval].filter(Boolean).join(' · ')} onPress={() => { onSelect(item) }}>
      <Icon name={selected ? 'checkbox-marked' : 'checkbox-blank-outline'} rawSize={size.icon} color={theme[selected ? 'c-accent' : 'c-text-sub']} />
      <View style={styles.grow}>
        <Text numberOfLines={1} size={font.title} color={theme['c-text']}>{name}</Text>
        <View style={styles.line}>
          <Badge label={source.toUpperCase()} />
          <Text numberOfLines={1} size={font.secondary} color={theme['c-text-sub']} style={styles.grow}>{subtitle}</Text>
          <Text size={font.caption} color={theme['c-text-sub']}>{interval}</Text>
        </View>
      </View>
    </TouchableOpacity>
    <IconButton quiet icon="play-outline" accessibilityLabel={t('play') + ' · ' + name} onPress={() => { onPlay(item) }} />
    <IconButton quiet icon="remove" accessibilityLabel={t('delete') + ' · ' + name} onPress={() => { onRemove(item) }} />
  </View>
})

function DuplicateSheet({ info, onClose }: { info: LX.List.MyListInfo, onClose: () => void }) {
  const t = useI18n()
  const theme = useTheme()
  const [list, setList] = useState<DuplicateMusicItem[] | null>(null)
  const [selected, setSelected] = useState<DuplicateMusicItem[]>([])

  useEffect(() => {
    let active = true
    void getListMusics(info.id).then(async songs => filterDuplicateMusic(songs)).then(list => { if (active) setList(list) })
      .catch((error: any) => { toast(errorText(error)) })
    return () => { active = false }
  }, [info.id])

  const play = useCallback((item: DuplicateMusicItem) => {
    void getListMusics(info.id).then(songs => {
      const index = songs.findIndex(song => song.id == item.id)
      if (index >= 0) void playList(info.id, index)
    })
  }, [info.id])
  const select = useCallback((item: DuplicateMusicItem) => {
    setSelected(selected => selected.includes(item) ? selected.filter(entry => entry != item) : [...selected, item])
  }, [])
  const drop = useCallback((items: DuplicateMusicItem[]) => {
    setList(list => {
      const rest = withoutDuplicates(list ?? [], items)
      setSelected(selected => selected.filter(item => rest.includes(item)))
      return rest
    })
  }, [])
  const remove = useCallback((item: DuplicateMusicItem) => {
    drop([item])
    void removeListMusics(info.id, [item.id])
  }, [drop, info.id])
  const removeSelected = () => {
    handleRemove(info.id, selected[0].musicInfo, selected.map(item => item.musicInfo), () => { drop(selected) })
  }

  return <Sheet height={0.85} title={t('lists__duplicate')} onClose={onClose}
    header={<Text numberOfLines={1} size={font.secondary} color={theme['c-text-sub']} style={styles.name}>{info.name}</Text>}>
    <FlatList data={list} keyExtractor={item => item.id} style={styles.grow} extraData={selected}
      initialNumToRender={10} windowSize={7} getItemLayout={(_, index) => ({ length: size.row, offset: size.row * index, index })}
      ListEmptyComponent={list && <EmptyState icon="check" title={t('list_duplicate_none')} />}
      renderItem={({ item, index }) => <Entry item={item} first={index > 0 && list![index - 1].group != item.group} selected={selected.includes(item)}
        onSelect={select} onPlay={play} onRemove={remove} />} />
    {selected.length > 0 && <View style={styles.footer}>
      <Text size={font.title} color={theme['c-text']} style={styles.grow}>{t('list_selected', { count: selected.length })}</Text>
      <PillButton danger icon="remove" label={t('delete')} onPress={removeSelected} />
    </View>}
  </Sheet>
}

export interface DuplicateMusicType {
  show: (info: LX.List.MyListInfo) => void
}

export default forwardRef<DuplicateMusicType, {}>((props, ref) => {
  const [info, setInfo] = useState<LX.List.MyListInfo | null>(null)
  useImperativeHandle(ref, () => ({ show: setInfo }), [])
  return info && <DuplicateSheet info={info} onClose={() => { setInfo(null) }} />
})

const styles = StyleSheet.create({
  name: { paddingHorizontal: space.gutter, paddingBottom: space.small },
  grow: { flex: 1 },
  row: { height: size.row, flexDirection: 'row', alignItems: 'center', paddingRight: space.small },
  divider: { position: 'absolute', top: 0, left: space.gutter, right: space.gutter, height: StyleSheet.hairlineWidth },
  song: { flex: 1, height: '100%', flexDirection: 'row', alignItems: 'center', gap: space.medium, paddingLeft: space.gutter, paddingRight: space.small },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.tiny, marginTop: 2 },
  footer: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.gutter, paddingVertical: space.medium },
})
