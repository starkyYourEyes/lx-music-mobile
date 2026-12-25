import { useMemo, useRef, useImperativeHandle, forwardRef, useState } from 'react'
import { useI18n } from '@/lang'
import Menu, { type MenuType, type Position } from '@/components/common/Menu'
import { hasDislike } from '@/core/dislikeList'
import { isFavorite, setFavorite } from '@/core/favorite'
import { canAddToPartyQueue } from '@/core/party'
import { ActionSheet, buildMusicActionItems, type ActionItem } from '@/components/ui/ActionSheet'
import { knownCover } from '@/components/TrackArtwork'

export interface SelectInfo {
  musicInfo: LX.Music.MusicInfoOnline
  selectedList: LX.Music.MusicInfoOnline[]
  index: number
  single: boolean
}
const initSelectInfo = {}

export interface ListMenuProps {
  onPlay: (selectInfo: SelectInfo) => void
  onPlayLater: (selectInfo: SelectInfo) => void
  onAddToParty: (selectInfo: SelectInfo) => void
  onAdd: (selectInfo: SelectInfo) => void
  onCopyName: (selectInfo: SelectInfo) => void
  onMusicSourceDetail: (selectInfo: SelectInfo) => void
  onDislikeMusic: (selectInfo: SelectInfo) => void
}
export interface ListMenuType {
  show: (selectInfo: SelectInfo, position?: Position, startSelection?: () => void) => void
}

export type {
  Position,
}

export default forwardRef<ListMenuType, ListMenuProps>((props: ListMenuProps, ref) => {
  const t = useI18n()
  const [visible, setVisible] = useState(false)
  const menuRef = useRef<MenuType>(null)
  const selectInfoRef = useRef<SelectInfo>(initSelectInfo as SelectInfo)
  const [isDislikeMusic, setDislikeMusic] = useState(false)
  const [canAddToParty, setCanAddToParty] = useState<boolean>()

  const showSheet = async(selectInfo: SelectInfo, startSelection?: () => void) => {
    const { musicInfo } = selectInfo
    const count = selectInfo.selectedList.length
    const favorite = count ? undefined : await isFavorite(musicInfo)
    const extra: ActionItem[] = startSelection ? [{ id: 'selectTracks', icon: 'check', label: 'ui_select_tracks', translateLabel: true }] : []
    let items = buildMusicActionItems({ inMyList: false, isLocal: false, canComment: false, canDislike: !hasDislike(musicInfo), listEditable: false, favorite, canAddToParty: canAddToPartyQueue() }, {}, extra)
    // The other actions are for one song.
    if (count) items = items.filter(item => ['playLater', 'addToParty', 'add'].includes(item.id))
    await ActionSheet.show({
      header: count ? { title: t('list_selected', { count }) } : { cover: knownCover(musicInfo), title: musicInfo.name, subtitle: musicInfo.singer },
      items,
      onSelect: id => {
        if (id == 'selectTracks') startSelection?.()
        else if (id == 'favorite') void setFavorite(musicInfo, !favorite)
        else handleAction(id, selectInfo)
      },
    })
  }

  useImperativeHandle(ref, () => ({
    show(selectInfo, position, startSelection) {
      const disliked = hasDislike(selectInfo.musicInfo)
      if (!position) {
        void showSheet(selectInfo, startSelection)
        return
      }
      selectInfoRef.current = selectInfo
      setDislikeMusic(disliked)
      setCanAddToParty(canAddToPartyQueue())
      if (visible) menuRef.current?.show(position)
      else {
        setVisible(true)
        requestAnimationFrame(() => {
          menuRef.current?.show(position)
        })
      }
    },
  }))

  const menus = useMemo(() => {
    return [
      { action: 'play', label: t('play') },
      { action: 'playLater', label: t('play_later') },
      ...(canAddToParty == null ? [] : [{ action: 'addToParty', label: t('party_queue_add_song'), disabled: !canAddToParty }] as const),
      // { action: 'download', label: '下载' },
      { action: 'add', label: t('add_to') },
      { action: 'copyName', label: t('copy_name') },
      { action: 'musicSourceDetail', label: t('music_source_detail') },
      { action: 'dislike', label: t('dislike'), disabled: isDislikeMusic },
    ] as const
  }, [t, isDislikeMusic, canAddToParty])

  const handleAction = (action: string, selectInfo: SelectInfo) => {
    switch (action) {
      case 'play':
        props.onPlay(selectInfo)
        break
      case 'playLater':
        props.onPlayLater(selectInfo)
        break
      case 'addToParty':
        props.onAddToParty(selectInfo)
        break
      case 'add':
        props.onAdd(selectInfo)
        break
      case 'copyName':
        props.onCopyName(selectInfo)
        break
      case 'musicSourceDetail':
        props.onMusicSourceDetail(selectInfo)
        // setVIsibleMusicPosition(true)
        break
      case 'dislike':
        props.onDislikeMusic(selectInfo)
        break
      default:
        break
    }
  }

  return (
    visible
      ? <Menu ref={menuRef} menus={menus} onPress={({ action }) => { handleAction(action, selectInfoRef.current) }} />
      : null
  )
})
