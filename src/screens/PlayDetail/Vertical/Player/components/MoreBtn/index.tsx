import { useRef } from 'react'
import { ActionSheet, IconButton } from '@/components/ui'
import DesktopLyricEnable, { type DesktopLyricEnableType } from '@/components/DesktopLyricEnable'
import MusicAddModal, { type MusicAddModalType } from '@/components/MusicAddModal'
import { updateSetting } from '@/core/common'
import { toggleDesktopLyricLock } from '@/core/desktopLyric'
import { getTargetMusicInfo } from '@/core/player/helpers'
import { useHorizontalMode } from '@/utils/hooks'
import { useI18n } from '@/lang'
import { usePlayMusicInfo, usePlayerMusicInfo } from '@/store/player/hook'
import settingState from '@/store/setting/state'
import SettingPopup, { type SettingPopupType } from '../../../../components/SettingPopup'

export default function MoreBtn() {
  const t = useI18n()
  const horizontal = useHorizontalMode()
  const { musicInfo, listId } = usePlayMusicInfo()
  const { name, singer, pic } = usePlayerMusicInfo()
  const add = useRef<MusicAddModalType>(null)
  const desktopLyric = useRef<DesktopLyricEnableType>(null)
  const settings = useRef<SettingPopupType>(null)

  const showDesktopLyrics = () => {
    const enabled = settingState.setting['desktopLyric.enable']
    const locked = settingState.setting['desktopLyric.isLock']
    void ActionSheet.show({
      header: { title: t('setting_lyric_desktop') },
      items: [
        { id: 'toggle', label: t(enabled ? 'player_float_hide' : 'player_float_show'), icon: enabled ? 'lyric-on' : 'lyric-off' },
        { id: 'lock', label: t(locked ? 'player_float_unlock' : 'setting_lyric_desktop_lock'), icon: locked ? 'checkbox-marked' : 'checkbox-blank-outline' },
      ],
      onSelect(id) {
        if (id == 'toggle') desktopLyric.current?.setEnabled(!settingState.setting['desktopLyric.enable'])
        if (id == 'lock') {
          const next = !settingState.setting['desktopLyric.isLock']
          void toggleDesktopLyricLock(next).then(() => { updateSetting({ 'desktopLyric.isLock': next }) })
        }
      },
    })
  }
  const showMenu = () => {
    void ActionSheet.show({
      header: { title: name || t('phase1_queue_current'), subtitle: singer, cover: pic ?? undefined },
      items: [
        { id: 'add', label: t('phase1_add_to_list'), icon: 'add-music', disabled: !musicInfo },
        { id: 'settings', label: t('setting_player'), icon: 'slider' },
        { id: 'desktop', label: t('setting_lyric_desktop'), icon: settingState.setting['desktopLyric.enable'] ? 'lyric-on' : 'lyric-off' },
      ],
      onSelect(id) {
        if (id == 'add' && musicInfo) add.current?.show({ musicInfo: getTargetMusicInfo(musicInfo), listId: listId ?? '', isMove: false })
        if (id == 'settings') settings.current?.show()
        if (id == 'desktop') showDesktopLyrics()
      },
    })
  }
  return <>
    <IconButton icon="dots-vertical" accessibilityLabel={t('ui_song_more')} onPress={showMenu} />
    <MusicAddModal ref={add} />
    <DesktopLyricEnable ref={desktopLyric} />
    <SettingPopup ref={settings} section="playback" direction={horizontal ? 'horizontal' : 'vertical'} position={horizontal ? 'left' : 'bottom'} />
  </>
}
