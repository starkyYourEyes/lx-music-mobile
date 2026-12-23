import { useEffect, useRef, useState } from 'react'
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'
import FileSelect, { type FileSelectType } from '@/components/common/FileSelect'
import { Icon } from '@/components/common/Icon'
import Image from '@/components/common/Image'
import { EmptyState, PillButton, Sheet, Skeleton, TextField, font, radius, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { getLyricInfo, getPicUrl } from '@/core/music/local'
import { useI18n } from '@/lang'
import settingState from '@/store/setting/state'
import { useTheme } from '@/store/theme/hook'
import { formatPlayTime2 } from '@/utils'
import { downloadFile, mkdir, stat, unlink } from '@/utils/fs'
import { useUnmounted } from '@/utils/hooks'
import { readLyric, readMetadata, readPic, writeLyric, writeMetadata, writePic } from '@/utils/localMediaMetadata'
import { log } from '@/utils/log'
import { buildLyrics } from '@/utils/lrcTools'
import { TEMP_FILE_PATH, toast } from '@/utils/tools'

export interface Metadata {
  name: string // 歌曲名
  singer: string // 艺术家名
  albumName: string // 歌曲专辑名称
  pic: string
  lyric: string
  interval: string
}

const coverSize = 132
const maxLength = 150

/** The two parts of a file name such as "name - artist.mp3". */
export const splitFileName = (fileName: string) => fileName.replace(/\.[^.]*$/, '').split('-').map(part => part.trim().slice(0, maxLength))

const read = async(path: string): Promise<Metadata> => {
  const [info, pic, lyric] = await Promise.all([readMetadata(path), readPic(path).catch(() => ''), readLyric(path, false).catch(() => '')])
  if (!info) throw new Error('no metadata')
  return { name: info.name, singer: info.singer, albumName: info.albumName, interval: formatPlayTime2(info.interval), pic, lyric }
}

/** Writes what is different. The answer is whether there was anything to write. */
const write = async(path: string, from: Metadata, to: Metadata) => {
  const info = to.name != from.name || to.singer != from.singer || to.albumName != from.albumName
  if (info) await writeMetadata(path, { name: to.name, singer: to.singer, albumName: to.albumName })
  if (to.pic != from.pic) {
    await writePic(path, to.pic)
    if (to.pic.startsWith(TEMP_FILE_PATH)) void unlink(to.pic)
  }
  if (to.lyric != from.lyric) await writeLyric(path, to.lyric)
  return info || to.pic != from.pic || to.lyric != from.lyric
}

const downloadCover = async(url: string) => {
  let ext = url.split('?')[0]
  ext = ext.substring(ext.lastIndexOf('.') + 1)
  if (ext.length > 5) ext = 'jpeg'
  await mkdir(TEMP_FILE_PATH)
  const path = `${TEMP_FILE_PATH}/${Math.random().toString().substring(5)}.${ext}`
  await downloadFile(url, path, { connectionTimeout: 10000, readTimeout: 10000 }).promise
  return path
}

function TextAction({ icon, label, disabled, onPress }: { icon?: string, label: string, disabled?: boolean, onPress: () => void }) {
  const theme = useTheme()
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled}
    style={[styles.action, disabled && styles.disabled]} onPress={onPress}>
    {icon ? <Icon name={icon} rawSize={size.icon} color={theme['c-text']} /> : null}
    <Text numberOfLines={1} size={icon ? font.title - 1 : font.secondary} style={styles.actionText}>{label}</Text>
  </TouchableOpacity>
}

export default function MetadataSheet({ path, onUpdate, onClose }: { path: string, onUpdate: (info: Metadata) => void, onClose: () => void }) {
  const t = useI18n()
  const theme = useTheme()
  const isUnmounted = useUnmounted()
  const fileSelect = useRef<FileSelectType>(null)
  const [fileName, setFileName] = useState('')
  const [saved, setSaved] = useState<Metadata | null>(null)
  const [data, setData] = useState<Metadata | null>(null)
  const [failed, setFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [matching, setMatching] = useState({ pic: false, lyric: false })
  const update = (changes: Partial<Metadata>) => { setData(data => data && { ...data, ...changes }) }

  useEffect(() => {
    void stat(path).then(info => { if (!isUnmounted.current) setFileName(info.name) }).catch(() => {})
    void read(path).then(info => {
      if (isUnmounted.current) return
      setSaved(info)
      setData(info)
    }).catch(() => { if (!isUnmounted.current) setFailed(true) })
  }, [isUnmounted, path])

  const match = async(field: 'pic' | 'lyric') => {
    if (!data) return
    const { interval, albumName, name, singer } = data
    const target = {
      musicInfo: { id: path, interval, name, singer, source: 'local' as const, meta: { albumName, ext: '', filePath: path, songId: path } },
      isRefresh: false,
    }
    setMatching(state => ({ ...state, [field]: true }))
    try {
      const value = field == 'pic'
        ? await downloadCover(await getPicUrl({ ...target, skipFilePic: true }))
        : buildLyrics(await getLyricInfo({ ...target, skipFileLyric: true }), true, settingState.setting['player.isShowLyricTranslation'], settingState.setting['player.isShowLyricRoma'])
      if (isUnmounted.current) return
      update({ [field]: value })
      toast(t(field == 'pic' ? 'metadata_edit_modal_form_match_pic_success' : 'metadata_edit_modal_form_match_lyric_success'))
    } catch {
      if (!isUnmounted.current) toast(t(field == 'pic' ? 'metadata_edit_modal_form_match_pic_failed' : 'metadata_edit_modal_form_match_lyric_failed'))
    } finally {
      if (!isUnmounted.current) setMatching(state => ({ ...state, [field]: false }))
    }
  }

  const choosePic = () => {
    fileSelect.current?.show({
      title: t('metadata_edit_modal_form_select_pic_title'),
      dirOnly: false,
      filter: ['jpg', 'jpeg', 'png'],
    }, pic => { update({ pic }) })
  }

  const save = async() => {
    if (!data || !saved) return
    const info = { ...data, name: data.name.trim(), singer: data.singer.trim(), albumName: data.albumName.trim() }
    if (!info.name) {
      toast(t('metadata_edit_modal_tip'), 'long')
      return
    }
    setSaving(true)
    try {
      if (await write(path, saved, info)) toast(t('metadata_edit_modal_success'), 'long')
    } catch (err: any) {
      log.error(`save (${path}) metadata failed: \n${err.message}`)
      toast(t('metadata_edit_modal_failed'), 'long')
      setSaving(false)
      return
    }
    onClose()
    onUpdate(info)
  }

  const [first = '', second = ''] = splitFileName(fileName)
  const renderForm = ({ name, singer, albumName, pic, lyric }: Metadata) => <>
    <ScrollView keyboardShouldPersistTaps="handled" style={styles.scroll} contentContainerStyle={styles.body}>
      <View style={styles.cover}>
        <Image url={pic} cache={false} style={styles.pic} />
        <View style={styles.coverActions}>
          <TextAction icon="music-folder" label={t('metadata_edit_modal_form_select_pic')} onPress={choosePic} />
          <TextAction icon="search-2" label={t('metadata_edit_modal_form_match_pic')} disabled={matching.pic} onPress={() => { void match('pic') }} />
          <TextAction icon="remove" label={t('metadata_edit_modal_form_remove_pic')} disabled={!pic} onPress={() => { update({ pic: '' }) }} />
        </View>
      </View>
      <TextField label={t('metadata_edit_modal_form_name')} value={name} maxLength={maxLength} onChangeText={name => { update({ name }) }} />
      <TextField label={t('metadata_edit_modal_form_singer')} value={singer} maxLength={maxLength} onChangeText={singer => { update({ singer }) }} />
      {first ? <View style={styles.parse}>
        <Text size={font.secondary} color={theme['c-text-sub']}>{t('metadata_edit_modal_form_parse_name')}</Text>
        <View style={styles.pills}>
          <PillButton label={t('metadata_edit_modal_form_parse_name_singer')} onPress={() => { update({ name: first, ...(second ? { singer: second } : {}) }) }} />
          <PillButton label={t('metadata_edit_modal_form_parse_singer_name')} onPress={() => { update({ singer: first, ...(second ? { name: second } : {}) }) }} />
        </View>
      </View> : null}
      <TextField label={t('metadata_edit_modal_form_album_name')} value={albumName} maxLength={maxLength} onChangeText={albumName => { update({ albumName }) }} />
      <View>
        <View style={styles.lyricTitle}>
          <Text size={font.secondary} color={theme['c-text-sub']} style={styles.lyricLabel}>{t('metadata_edit_modal_form_lyric')}</Text>
          <TextAction label={t('metadata_edit_modal_form_match_lyric')} disabled={matching.lyric} onPress={() => { void match('lyric') }} />
          <TextAction label={t('metadata_edit_modal_form_remove_lyric')} disabled={!lyric} onPress={() => { update({ lyric: '' }) }} />
        </View>
        <TextField accessibilityLabel={t('metadata_edit_modal_form_lyric')} value={lyric} multiline scrollEnabled={false} numberOfLines={6} onChangeText={lyric => { update({ lyric }) }} />
      </View>
    </ScrollView>
    <View style={styles.footer}>
      <PillButton label={t('cancel')} onPress={onClose} />
      <PillButton primary disabled={saving} label={t(saving ? 'metadata_edit_modal_processing' : 'metadata_edit_modal_confirm')} onPress={() => { void save() }} />
    </View>
  </>

  return <Sheet form title={t('metadata_edit_modal_title')} height={0.9} onClose={onClose}
    header={<Text numberOfLines={2} size={font.secondary} color={theme['c-text-sub']} style={styles.file}>{fileName}</Text>}>
    {data ? renderForm(data) : failed ? <EmptyState icon="warning" title={t('ui_load_failed')} /> : <Skeleton variant="row" />}
    <FileSelect ref={fileSelect} />
  </Sheet>
}

const styles = StyleSheet.create({
  file: { paddingHorizontal: space.gutter, paddingBottom: space.small },
  scroll: { flex: 1 },
  body: { paddingHorizontal: space.gutter, paddingBottom: space.gutter, gap: space.gutter },
  cover: { flexDirection: 'row', alignItems: 'center', gap: space.gutter },
  pic: { width: coverSize, height: coverSize, borderRadius: radius.coverLarge },
  coverActions: { flex: 1 },
  action: { minHeight: size.touch, minWidth: size.touch, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: space.medium },
  actionText: { flexShrink: 1 },
  disabled: { opacity: 0.45 },
  parse: { gap: space.small },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.small },
  lyricTitle: { flexDirection: 'row', alignItems: 'center', gap: space.gutter },
  lyricLabel: { flex: 1 },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', gap: space.small, paddingHorizontal: space.gutter, paddingVertical: space.medium },
})
