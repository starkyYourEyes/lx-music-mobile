import { memo } from 'react'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import Slider from '../../components/Slider'

export default memo(() => {
  const t = useI18n()
  const sidebar = useSettingValue('list.myListSidebarScale')
  const profile = useSettingValue('list.playlistProfileScale')

  return <>
    <Slider title={t('list_sidebar_scale')} value={sidebar} minimumValue={80} maximumValue={140} step={5} unit="%"
      onCommit={next => { updateSetting({ 'list.myListSidebarScale': next }) }} />
    <Slider title={t('list_playlist_profile_scale')} value={profile} minimumValue={80} maximumValue={140} step={5} unit="%"
      onCommit={next => { updateSetting({ 'list.playlistProfileScale': next }) }} />
  </>
})
