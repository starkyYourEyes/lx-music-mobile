import { useRef } from 'react'
import { ActionSheet, buildMusicActionItems, TrackRow } from '@/components/ui'
import MusicAddModal, { type MusicAddModalType } from '@/components/MusicAddModal'
import { hasDislike } from '@/core/dislikeList'
import { isFavorite, setFavorite } from '@/core/favorite'
import { addToPartyQueue, canAddToPartyQueue } from '@/core/party'
import { addTempPlayList } from '@/core/player/tempPlayList'
import { useI18n } from '@/lang'
import { navigations } from '@/navigation'
import { useIsPlay, usePlayerMusicInfo } from '@/store/player/hook'
import { errorText } from '@/utils/errorText'
import { toast } from '@/utils/tools'
import { handleDislikeMusic, handleShare, handleShowMusicSourceDetail } from '../../Mylist/MusicList/listAction'

const report = (error: unknown) => { toast(errorText(error)) }

interface Props {
  item: LX.Music.MusicInfo
  componentId: string
  onPlay: () => void
  onFeedback?: (song: LX.Music.MusicInfo) => Promise<void>
}

export default function SongItem({ item, componentId, onPlay, onFeedback }: Props) {
  const t = useI18n()
  const add = useRef<MusicAddModalType>(null)
  const active = usePlayerMusicInfo().id == item.id
  const playing = useIsPlay()
  const showActions = async() => {
    const favorite = await isFavorite(item)
    const items = buildMusicActionItems({
      inMyList: false, listEditable: false, isLocal: item.source == 'local', canComment: active, canDislike: !hasDislike(item), favorite, canAddToParty: canAddToPartyQueue(),
    }, { isWebDAV: item.source == 'webdav' })
    if (onFeedback) items.push({ id: 'qqSkip', icon: 'ban', label: t('home_qq_skip') })
    await ActionSheet.show({
      header: { cover: item.meta.picUrl ?? undefined, title: item.name, subtitle: item.singer },
      items,
      onSelect: id => {
        switch (id) {
          case 'play': onPlay(); break
          case 'playLater': addTempPlayList([{ listId: '', musicInfo: item }]); break
          case 'addToParty': void addToPartyQueue([item]); break
          case 'favorite': void setFavorite(item, !favorite); break
          case 'add': add.current?.show({ musicInfo: item, listId: '', isMove: false }); break
          case 'copyName': handleShare(item); break
          case 'musicSourceDetail': void handleShowMusicSourceDetail(item); break
          case 'comment': navigations.pushCommentScreen(componentId); break
          case 'dislike': void handleDislikeMusic(item); break
          case 'qqSkip': void onFeedback?.(item).catch(report); break
        }
      },
    })
  }
  const more = () => { void showActions().catch(report) }
  return <>
    <TrackRow title={item.name} cover={item.meta.picUrl ?? undefined} subtitle={item.singer} active={active} playing={playing}
      badges={item.meta.recommendTag ? [item.meta.recommendTag] : undefined} onPress={onPlay} onMore={more} />
    <MusicAddModal ref={add} />
  </>
}
