import { useEffect, useRef, useState } from 'react'
import { FlatList, StyleSheet, TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { Cover, IconArt, PillButton, Sheet, TextField, font, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { LIST_IDS } from '@/config/constant'
import { addListMusics, getListMusics, moveListMusics } from '@/core/list'
import { useListProfiles } from '@/core/listProfile'
import { createNamedList } from '@/core/listProfile/createList'
import { useI18n } from '@/lang'
import { useMyList } from '@/store/list/hook'
import listState from '@/store/list/state'
import settingState from '@/store/setting/state'
import { useTheme } from '@/store/theme/hook'
import { errorText } from '@/utils/errorText'
import { toast } from '@/utils/tools'

/** What a row says about its playlist. */
export const listSummary = (list: LX.Music.MusicInfo[], songs: LX.Music.MusicInfo[]) => {
  const missing = new Set(songs.map(song => song.id))
  for (const song of list) missing.delete(song.id)
  return { count: list.length, cover: list[0]?.meta.picUrl ?? undefined, hasAll: !missing.size }
}

function Target({ info, name, cover, songs, move, onPress }: {
  info: LX.List.MyListInfo
  name: string
  cover?: string
  songs: LX.Music.MusicInfo[]
  move: boolean
  onPress: () => void
}) {
  const t = useI18n()
  const theme = useTheme()
  const [summary, setSummary] = useState<ReturnType<typeof listSummary>>()
  useEffect(() => {
    let active = true
    void getListMusics(info.id).then(list => { if (active) setSummary(listSummary(list, songs)) })
    return () => { active = false }
  }, [info.id, songs])
  const disabled = !!summary?.hasAll && !move
  const detail = summary && (disabled ? t('list_add_tip_exists') : t('detail_tracks', { count: summary.count }))
  return <TouchableOpacity style={[styles.row, disabled && styles.disabled]} disabled={disabled} onPress={onPress}
    accessibilityRole="button" accessibilityState={{ disabled }} accessibilityLabel={[name, detail].filter(Boolean).join(' · ')}>
    {info.id == LIST_IDS.LOVE ? <IconArt accent icon="love-fill" size={size.cover} />
      : info.id == LIST_IDS.DEFAULT ? <IconArt icon="headphones" size={size.cover} />
        : <Cover uri={cover ?? summary?.cover} size={size.cover} />}
    <View style={styles.text}>
      <Text numberOfLines={1} size={font.title} color={theme['c-text']}>{name}</Text>
      <Text numberOfLines={1} size={font.secondary} color={theme['c-text-sub']}>{detail ?? ' '}</Text>
    </View>
    {disabled && <Icon name="check" rawSize={size.icon} color={theme['c-text-sub']} />}
  </TouchableOpacity>
}

function NewList({ onCreated }: { onCreated: (id: string, name: string) => void }) {
  const t = useI18n()
  const theme = useTheme()
  const [name, setName] = useState<string | null>(null)
  const busy = useRef(false)
  const create = async() => {
    const label = name?.trim()
    if (!label || busy.current) return
    busy.current = true
    try {
      const id = await createNamedList(label, listState.userList.length)
      if (id) onCreated(id, label)
    } catch (error: any) { toast(errorText(error)) } finally { busy.current = false }
  }
  if (name == null) {
    return <TouchableOpacity style={styles.row} accessibilityRole="button" onPress={() => { setName('') }}>
      <IconArt icon="plus" size={size.cover} />
      <Text numberOfLines={1} size={font.title} color={theme['c-text']} style={styles.text}>{t('list_create')}</Text>
    </TouchableOpacity>
  }
  return <View style={styles.row}>
    <View style={styles.text}>
      <TextField autoFocus value={name} onChangeText={setName} placeholder={t('list_create_input_placeholder')} maxLength={100}
        returnKeyType="done" onSubmitEditing={() => { void create() }} />
    </View>
    <PillButton primary label={t('list_create_done')} disabled={!name.trim()} onPress={() => { void create() }} />
  </View>
}

interface Props {
  songs: LX.Music.MusicInfo[]
  /** The playlist that the songs come from. */
  fromId: string
  move: boolean
  onAdded?: () => void
  onClose: () => void
}

/** Puts songs into a playlist, also into one that is made on the way. */
export default function AddToListSheet({ songs, fromId, move, onAdded, onClose }: Props) {
  const t = useI18n()
  const theme = useTheme()
  const { profiles } = useListProfiles()
  const lists = useMyList().filter(({ id }) => id != LIST_IDS.WEBDAV && id != LIST_IDS.DEFAULT && id != fromId)
  // The favourites first, the trial list last: it is the one that the library does not show.
  if (fromId != LIST_IDS.DEFAULT) lists.push(listState.defaultList)
  const nameOf = (info: LX.List.MyListInfo) => info.id == LIST_IDS.LOVE ? t('library_liked') : info.name

  const select = (id: string, name: string) => {
    const place = settingState.setting['list.addMusicLocationType']
    onClose()
    void (move ? moveListMusics(fromId, id, [...songs], place) : addListMusics(id, [...songs], place)).then(() => {
      onAdded?.()
      toast(t(move ? 'list_edit_action_tip_move_success' : 'list_edit_action_tip_add_success', { name }))
    }).catch(() => { toast(t(move ? 'list_edit_action_tip_move_failed' : 'list_edit_action_tip_add_failed')) })
  }

  return <Sheet title={t(move ? 'list_move_to' : 'list_add_to')} onClose={onClose}
    header={<Text numberOfLines={1} size={font.secondary} color={theme['c-text-sub']} style={styles.songs}>
      {songs.length == 1 ? [songs[0].name, songs[0].singer].filter(Boolean).join(' · ') : t('list_selected', { count: songs.length })}
    </Text>}>
    <FlatList data={lists} keyExtractor={item => item.id} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.list}
      initialNumToRender={8} windowSize={5} getItemLayout={(_, index) => ({ length: size.row, offset: size.row * (index + 1), index })}
      ListHeaderComponent={<NewList onCreated={select} />}
      renderItem={({ item }) => <Target info={item} name={nameOf(item)} cover={profiles[item.id]?.coverUrl} songs={songs} move={move}
        onPress={() => { select(item.id, nameOf(item)) }} />} />
  </Sheet>
}

const styles = StyleSheet.create({
  songs: { paddingHorizontal: space.gutter, paddingBottom: space.small },
  list: { paddingBottom: space.medium },
  row: { height: size.row, flexDirection: 'row', alignItems: 'center', gap: space.medium, paddingHorizontal: space.gutter },
  text: { flex: 1 },
  disabled: { opacity: 0.5 },
})
