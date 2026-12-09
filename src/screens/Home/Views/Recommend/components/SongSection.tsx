import { memo } from 'react'
import { TouchableOpacity, View } from 'react-native'
import Image from '@/components/common/Image'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { LIST_IDS } from '@/config/constant'
import { addListMusics, setTempList } from '@/core/list'
import { playList } from '@/core/player/player'
import settingState from '@/store/setting/state'
import { useI18n } from '@/lang'

interface Props {
  id: string
  title: string
  list: LX.Music.MusicInfo[]
  onRefresh?: () => void
  onViewAll?: () => void
}

const SongItem = memo(({ item, index, listId, list }: {
  item: LX.Music.MusicInfo
  index: number
  listId: string
  list: LX.Music.MusicInfo[]
}) => {
  const theme = useTheme()
  const t = useI18n()
  const handlePlay = async() => {
    await setTempList(listId, list)
    await playList(LIST_IDS.TEMP, index)
  }
  return (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={`${t('play')} · ${item.name} · ${item.singer}`} style={styles.song} onPress={() => { void handlePlay() }}>
      <Image url={item.meta.picUrl} style={styles.songCover} />
      <View style={styles.songTexts}>
        <Text size={15} numberOfLines={1}>{item.name}</Text>
        <Text size={12} numberOfLines={1} color={theme['c-font-label']}>{item.singer}</Text>
      </View>
      {item.meta.recommendTag ? <Text size={10} color={theme['c-font-label']} numberOfLines={1} style={styles.tag}>{item.meta.recommendTag}</Text> : null}
      <TouchableOpacity
        accessibilityRole="button" accessibilityLabel={`${t('ui_favorite_song')} · ${item.name}`}
        style={styles.iconBtn}
        onPress={() => {
          void addListMusics(LIST_IDS.LOVE, [item], settingState.setting['list.addMusicLocationType']).catch(err => { console.log(err) })
        }}
      >
        <Icon name="love" size={16} color={theme['c-font-label']} />
      </TouchableOpacity>
    </TouchableOpacity>
  )
})

export default memo(({ id, title, list, onRefresh, onViewAll }: Props) => {
  const theme = useTheme()
  const t = useI18n()
  if (!list.length && !onViewAll) return null
  const listId = `recommend_${id}`
  const playAll = async() => {
    await setTempList(listId, list)
    await playList(LIST_IDS.TEMP, 0)
  }

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text size={18} style={styles.title} numberOfLines={1}>{title}</Text>
        <View style={styles.actions}>
          {onViewAll ? <TouchableOpacity accessibilityRole="button" onPress={onViewAll} style={{ minHeight: 44, justifyContent: 'center' }}><Text size={12} color={theme['c-font-label']}>{t('phase1_view_all')}</Text></TouchableOpacity> : null}
          {onRefresh
            ? <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('ui_refresh_recommend')} style={styles.headerBtn} onPress={onRefresh}>
                <Icon name="available_updates" size={15} color={theme['c-font-label']} />
              </TouchableOpacity>
            : null}
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('play_all')} accessibilityState={{ disabled: !list.length }} disabled={!list.length} style={[styles.headerBtn, { opacity: list.length ? 1 : 0.35 }]} onPress={() => { void playAll() }}>
            <Icon name="play" size={15} color={theme['c-font-label']} />
          </TouchableOpacity>
        </View>
      </View>
      <View style={styles.songList}>
        {!list.length ? <View style={[styles.empty, { backgroundColor: theme['c-primary-background'] }]}><Icon name="music_time" size={24} color={theme['c-font-label']} /><Text size={13} color={theme['c-font-label']} style={{ flex: 1 }}>{t('ui_recent_empty')}</Text></View> : null}
        {list.slice(0, 8).map((item, index) => (
          <SongItem key={item.id} item={item} index={index} listId={listId} list={list} />
        ))}
      </View>
    </View>
  )
})

const styles = createStyle({
  section: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  header: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    flex: 1,
    paddingRight: 8,
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
  },
  headerBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  songList: {
    paddingTop: 4,
  },
  song: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
  },
  songCover: {
    width: 48,
    height: 48,
    borderRadius: 12,
  },
  songTexts: {
    flex: 1,
    paddingHorizontal: 10,
  },
  empty: { minHeight: 80, borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  tag: {
    maxWidth: 82,
  },
  iconBtn: {
    width: 44,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
