import { useRef } from 'react'
import { View } from 'react-native'
import { ActionSheet, buildMusicActionItems, CoverCard, IconButton, TrackRow, size } from '@/components/ui'
import MusicAddModal, { type MusicAddModalType } from '@/components/MusicAddModal'
import { LIST_IDS } from '@/config/constant'
import { addListMusics } from '@/core/list'
import { hasDislike } from '@/core/dislikeList'
import { addTempPlayList } from '@/core/player/tempPlayList'
import { useI18n } from '@/lang'
import { navigations } from '@/navigation'
import { useIsPlay, usePlayerMusicInfo } from '@/store/player/hook'
import settingState from '@/store/setting/state'
import { toast } from '@/utils/tools'
import { handleDislikeMusic, handleShare, handleShowMusicSourceDetail } from '../../Mylist/MusicList/listAction'

export const favoriteSong = async(song: LX.Music.MusicInfo) => addListMusics(LIST_IDS.LOVE, [song], settingState.setting['list.addMusicLocationType'])

interface Props {
  item: LX.Music.MusicInfo
  full: boolean
  componentId: string
  onPlay: () => void
  onFeedback?: (song: LX.Music.MusicInfo, dislike: boolean) => Promise<void>
}

export default function SongItem({ item, full, componentId, onPlay, onFeedback }: Props) {
  const t = useI18n()
  const add = useRef<MusicAddModalType>(null)
  const active = usePlayerMusicInfo().id == item.id
  const playing = useIsPlay()
  const favorite = () => { void favoriteSong(item).catch(error => { toast(String(error)) }) }
  const more = () => {
    const items = buildMusicActionItems({
      inMyList: false, listEditable: false, isLocal: item.source == 'local', canComment: active, canDislike: !hasDislike(item),
    }, { isWebDAV: item.source == 'webdav' })
    items.push({ id: 'favorite', icon: 'love', label: t('ui_favorite_song') })
    if (onFeedback) items.push({ id: 'qqLove', icon: 'love', label: t('home_qq_love') }, { id: 'qqSkip', icon: 'minus-box', label: t('home_qq_skip') })
    void ActionSheet.show({
      header: { cover: item.meta.picUrl ?? undefined, title: item.name, subtitle: item.singer },
      items,
      onSelect: id => {
        switch (id) {
          case 'play': onPlay(); break
          case 'playLater': addTempPlayList([{ listId: '', musicInfo: item }]); break
          case 'favorite': favorite(); break
          case 'add': add.current?.show({ musicInfo: item, listId: '', isMove: false }); break
          case 'copyName': handleShare(item); break
          case 'musicSourceDetail': void handleShowMusicSourceDetail(item); break
          case 'comment': navigations.pushCommentScreen(componentId); break
          case 'dislike': void handleDislikeMusic(item); break
          case 'qqLove':
          case 'qqSkip': void onFeedback?.(item, id == 'qqSkip').catch(error => { toast(String(error)) }); break
        }
      },
    })
  }
  return <>
    {full ? <TrackRow title={item.name} cover={item.meta.picUrl ?? undefined} subtitle={item.singer} active={active} playing={playing}
      badges={item.meta.recommendTag ? [item.meta.recommendTag] : undefined} onPress={onPlay} onMore={more} /> : <>
      <CoverCard uri={item.meta.picUrl ?? undefined} title={item.name} subtitle={item.singer} shape="square" size={size.shelfCard} onPress={onPlay} onLongPress={more} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <IconButton icon="love" accessibilityLabel={t('ui_favorite_song') + ' · ' + item.name} onPress={favorite} />
        <IconButton icon="dots-vertical" accessibilityLabel={t('ui_song_more') + ' · ' + item.name} onPress={more} />
      </View>
    </>}
    <MusicAddModal ref={add} />
  </>
}
