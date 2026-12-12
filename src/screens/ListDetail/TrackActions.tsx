import { forwardRef, useImperativeHandle, useRef } from 'react'
import { ActionSheet, buildMusicActionItems } from '@/components/ui'
import MusicAddModal, { type MusicAddModalType } from '@/components/MusicAddModal'
import MusicMultiAddModal, { type MusicMultiAddModalType } from '@/components/MusicMultiAddModal'
import MetadataEditModal, { type MetadataEditType } from '@/components/MetadataEditModal'
import { LIST_IDS } from '@/config/constant'
import { hasDislike } from '@/core/dislikeList'
import { getListMusics, removeListMusics } from '@/core/list'
import { useI18n } from '@/lang'
import { navigations } from '@/navigation'
import { existsFile } from '@/utils/fs'
import { useUnmounted } from '@/utils/hooks/useUnmounted'
import { confirmDialog, toast } from '@/utils/tools'
import {
  handleDislikeMusic, handlePlayLater, handleRemove, handleShare, handleShowMusicSourceDetail,
  handleUpdateMusicInfo, handleUpdateMusicPosition,
} from '../Home/Views/Mylist/MusicList/listAction'
import MusicPositionModal, { type MusicPositionModalType, type SelectInfo } from '../Home/Views/Mylist/MusicList/MusicPositionModal'
import MusicToggleModal, { type MusicToggleModalType } from '../Home/Views/Mylist/MusicList/MusicToggleModal'
import { favoriteSong } from '../Home/Views/Recommend/components/SongSection'

export interface TrackActionsRef {
  show: (info: SelectInfo, active: boolean, available: boolean) => void
}

interface Props {
  componentId: string
  play: (song: LX.Music.MusicInfo) => void
  startSelection: (index: number) => void
  clearSelection: () => void
  shelfFavorites?: boolean
  feedback?: (song: LX.Music.MusicInfo, dislike: boolean) => Promise<void>
  likedRemove?: (songs: LX.Music.MusicInfo[]) => Promise<void> // 平台"我喜欢"页面的删除，单首和多选共用
}

const report = (err: unknown) => { toast(String(err)) }

export default forwardRef<TrackActionsRef, Props>(({ componentId, play, startSelection, clearSelection, shelfFavorites, feedback, likedRemove }, ref) => {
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
    const items = buildMusicActionItems({
      inMyList: !!listId, listEditable: !cloud, isLocal: song.source == 'local', canComment: active, canDislike: !hasDislike(song),
    }, {
      isCloudList: cloud,
      isWebDAV: song.source == 'webdav',
      localFileExists: !!listId && song.source == 'local' && await existsFile(song.meta.filePath).catch(() => false),
    })
    if (!available) {
      for (const item of items) item.disabled = true
    } else {
      items.push({ id: 'select', icon: 'checkbox-marked', label: t('ui_select_tracks') })
      if (shelfFavorites) {
        const saved = (await getListMusics(LIST_IDS.LOVE)).some(item => item.source == song.source && item.id == song.id)
        items.push({ id: saved ? 'unfavorite' : 'favorite', icon: saved ? 'love-fill' : 'love', label: t(saved ? 'ui_unfavorite_song' : 'ui_favorite_song') })
      }
      if (likedRemove) items.push({ id: 'liked_remove', icon: 'remove', label: t('liked_remove'), danger: true })
      if (feedback) items.push({ id: 'qqLove', icon: 'love', label: t('home_qq_love') }, { id: 'qqSkip', icon: 'minus-box', label: t('home_qq_skip') })
    }
    if (unmounted.current) return
    await ActionSheet.show({
      header: { title: song.name, subtitle: song.singer, cover: song.meta?.picUrl ?? undefined },
      items,
      onSelect: id => {
        if (unmounted.current) return
        switch (id) {
          case 'play': play(song); break
          case 'favorite': void favoriteSong(song).catch(report); break
          case 'unfavorite': void removeListMusics(LIST_IDS.LOVE, [song.id]).catch(report); break
          case 'playLater': handlePlayLater(listId, song, selectedList, clearSelection); break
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
                confirmButtonText: t('list_remove_tip_button'),
              }).then(async confirmed => {
                if (!confirmed) return
                clearSelection()
                await likedRemove?.(selectedList)
              }).catch(report)
            }
            break
          case 'select': startSelection(info.index); break
          case 'qqLove':
          case 'qqSkip': void feedback?.(song, id == 'qqSkip').catch(report); break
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
