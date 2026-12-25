import { forwardRef, useImperativeHandle, useRef } from 'react'
import { ActionSheet, buildMusicActionItems, type ActionItem } from '@/components/ui'
import MusicAddModal, { type MusicAddModalType } from '@/components/MusicAddModal'
import MusicMultiAddModal, { type MusicMultiAddModalType } from '@/components/MusicMultiAddModal'
import MetadataEditModal, { type MetadataEditType } from '@/components/MetadataEditModal'
import { knownCover } from '@/components/TrackArtwork'
import { LIST_IDS } from '@/config/constant'
import { hasDislike } from '@/core/dislikeList'
import { isFavorite, setFavorite } from '@/core/favorite'
import { addToPartyQueue, canAddToPartyQueue } from '@/core/party'
import { useI18n } from '@/lang'
import { navigations } from '@/navigation'
import { errorText } from '@/utils/errorText'
import { existsFile } from '@/utils/fs'
import { useUnmounted } from '@/utils/hooks/useUnmounted'
import { confirmDialog, toast } from '@/utils/tools'
import {
  handleDislikeMusic, handlePlayLater, handleRemove, handleShare, handleShowMusicSourceDetail,
  handleUpdateMusicInfo, handleUpdateMusicPosition,
} from '../Home/Views/Mylist/MusicList/listAction'
import MusicPositionModal, { type MusicPositionModalType, type SelectInfo } from '../Home/Views/Mylist/MusicList/MusicPositionModal'
import MusicToggleModal, { type MusicToggleModalType } from '../Home/Views/Mylist/MusicList/MusicToggleModal'

export interface TrackActionsRef {
  show: (info: SelectInfo, active: boolean, available: boolean) => void
}

interface Props {
  componentId: string
  play: (song: LX.Music.MusicInfo) => void
  startSelection: (index: number) => void
  clearSelection: () => void
  feedback?: (song: LX.Music.MusicInfo) => Promise<void>
  likedRemove?: (songs: LX.Music.MusicInfo[]) => Promise<void> // 平台"我喜欢"页面的删除，单首和多选共用
}

const report = (err: unknown) => { toast(errorText(err)) }
// What can be done to several songs at once.
const batchActions = new Set(['playLater', 'addToParty', 'add', 'move', 'changePosition', 'remove', 'liked_remove'])

export default forwardRef<TrackActionsRef, Props>(({ componentId, play, startSelection, clearSelection, feedback, likedRemove }, ref) => {
  const t = useI18n()
  const unmounted = useUnmounted()
  const add = useRef<MusicAddModalType>(null)
  const multi = useRef<MusicMultiAddModalType>(null)
  const position = useRef<MusicPositionModalType>(null)
  const toggle = useRef<MusicToggleModalType>(null)
  const metadata = useRef<MetadataEditType>(null)
  const editing = useRef<SelectInfo>()

  const show = async(info: SelectInfo, active: boolean, available: boolean) => {
    const { musicInfo: song, selectedList, listId } = info
    const cloud = listId == LIST_IDS.WEBDAV
    const count = selectedList.length
    // The pages of the liked songs have an action of their own that removes a song.
    const favorite = count || listId == LIST_IDS.LOVE || likedRemove ? undefined : await isFavorite(song)
    const extra: ActionItem[] = available ? [{ id: 'select', icon: 'check', label: t('ui_select_tracks') }] : []
    let items = buildMusicActionItems({
      inMyList: !!listId, listEditable: !cloud, isLocal: song.source == 'local', canComment: active, canDislike: !hasDislike(song), favorite, canAddToParty: canAddToPartyQueue(),
    }, {
      isCloudList: cloud,
      isWebDAV: song.source == 'webdav',
      localFileExists: !!listId && song.source == 'local' && await existsFile(song.meta.filePath).catch(() => false),
    }, extra)
    if (available) {
      if (feedback) items.push({ id: 'qqSkip', icon: 'ban', label: t('home_qq_skip') })
      if (likedRemove) items.push({ id: 'liked_remove', icon: 'remove', label: t('liked_remove'), danger: true })
    } else {
      for (const item of items) item.disabled = true
    }
    if (count) items = items.filter(item => batchActions.has(item.id))
    if (unmounted.current) return
    await ActionSheet.show({
      header: count ? { title: t('list_selected', { count }) } : { title: song.name, subtitle: song.singer, cover: knownCover(song) },
      items,
      onSelect: id => {
        if (unmounted.current) return
        switch (id) {
          case 'play': play(song); break
          case 'favorite': void setFavorite(song, !favorite); break
          case 'playLater': handlePlayLater(listId, song, selectedList, clearSelection); break
          case 'addToParty':
            void addToPartyQueue(count ? selectedList : [song])
            if (count) clearSelection()
            break
          case 'add':
          case 'move':
            if (selectedList.length) multi.current?.show({ selectedList, listId, isMove: id == 'move' })
            else add.current?.show({ musicInfo: song, listId, isMove: id == 'move' })
            break
          case 'changePosition': position.current?.show(info); break
          case 'toggleSource': toggle.current?.show(info); break
          case 'editMetadata':
            if (song.source == 'local') {
              editing.current = info
              metadata.current?.show(song.meta.filePath)
            }
            break
          case 'copyName': handleShare(song); break
          case 'musicSourceDetail': void handleShowMusicSourceDetail(song).catch(report); break
          case 'comment': navigations.pushCommentScreen(componentId); break
          case 'dislike': void handleDislikeMusic(song).catch(report); break
          case 'remove': handleRemove(listId, song, selectedList, clearSelection); break
          case 'liked_remove':
            // 确认方式和本地列表的删除一致：单首直接删，多选先确认
            if (!selectedList.length) void likedRemove?.([song]).catch(report)
            else {
              void confirmDialog({
                message: t('list_remove_music_multi_tip', { num: selectedList.length }),
                confirmButtonText: t('delete'),
                danger: true,
              }).then(async confirmed => {
                if (!confirmed) return
                clearSelection()
                await likedRemove?.(selectedList)
              }).catch(report)
            }
            break
          case 'select': startSelection(info.index); break
          case 'qqSkip': void feedback?.(song).catch(report); break
        }
      },
    })
  }
  useImperativeHandle(ref, () => ({ show: (...args) => { void show(...args).catch(report) } }))

  return <>
    <MusicAddModal ref={add} onAdded={clearSelection} />
    <MusicMultiAddModal ref={multi} onAdded={clearSelection} />
    <MusicPositionModal ref={position} onUpdatePosition={(info, index) => {
      handleUpdateMusicPosition(index, info.listId, info.musicInfo, info.selectedList, clearSelection)
    }} />
    <MusicToggleModal ref={toggle} />
    <MetadataEditModal ref={metadata} onUpdate={changes => {
      const info = editing.current
      if (info?.musicInfo.source == 'local') handleUpdateMusicInfo(info.listId, info.musicInfo, changes)
    }} />
  </>
})
