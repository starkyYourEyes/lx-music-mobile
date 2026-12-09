import { memo, useEffect, useState } from 'react'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { SettingRow } from '@/components/ui/SettingRow'
import { updateSetting } from '@/core/common'
import { recoverArchiveFolder } from '@/core/music/audioArchive'
import { AUDIO_CACHE_SIZE_TIERS_MB } from '@/core/music/audioCacheSetting'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { selectManagedFolder, stat } from '@/utils/fs'
import { toast } from '@/utils/tools'

const sizeOptions = AUDIO_CACHE_SIZE_TIERS_MB.map(tier => ({ id: String(tier), label: `${tier / 1024} GB` }))

export default memo(() => {
  const t = useI18n()
  const enabled = useSettingValue('player.audioCache.enable')
  const size = useSettingValue('player.audioCache.maxSizeMb')
  const onlyMyLists = useSettingValue('player.audioCache.onlyMyLists')
  const autoArchive = useSettingValue('player.audioCache.autoArchive')
  const dir = useSettingValue('player.audioCache.archiveDir')
  const [folderName, setFolderName] = useState('')
  const [choosing, setChoosing] = useState(false)
  useEffect(() => {
    let active = true
    setFolderName('')
    if (dir) {
      void stat(dir).then(folder => {
        if (active) setFolderName(folder.name)
      }).catch(() => {})
    }
    return () => { active = false }
  }, [dir])

  const chooseFolder = async() => {
    setChoosing(true)
    try {
      const folder = await selectManagedFolder(true)
      if (!folder) return
      await recoverArchiveFolder(folder.path)
      updateSetting({ 'player.audioCache.archiveDir': folder.path })
    } catch (error: any) {
      toast(t('open_storage_select_managed_folder_failed_tip', { msg: error.message }))
    } finally {
      setChoosing(false)
    }
  }

  return <>
    <SectionHeader title={t('setting__play_audio_cache')} />
    <SettingRow title={t('setting__play_audio_cache_enable')} control={{
      type: 'switch', value: enabled, onChange: enable => { updateSetting({ 'player.audioCache.enable': enable }) },
    }} />
    <SettingRow title={t('setting__play_audio_cache_max_size')} description={t('setting__play_audio_cache_max_size_tip')}
      disabled={!enabled} control={{
        type: 'segmented',
        value: String(size),
        options: sizeOptions,
        onChange: value => {
          updateSetting({ 'player.audioCache.maxSizeMb': Number(value) })
        },
      }} />
    <SettingRow title={t('setting__play_audio_cache_only_my_lists')} disabled={!enabled} control={{
      type: 'switch', value: onlyMyLists, onChange: value => { updateSetting({ 'player.audioCache.onlyMyLists': value }) },
    }} />
    <SettingRow title={t('setting__play_audio_cache_archive_dir')} description={folderName || dir} disabled={choosing}
      control={{ type: 'link', onPress: () => { void chooseFolder() } }} />
    <SettingRow title={t('setting__play_audio_cache_auto_archive')} disabled={!enabled || !dir} control={{
      type: 'switch', value: !!dir && autoArchive, onChange: value => { updateSetting({ 'player.audioCache.autoArchive': value }) },
    }} />
  </>
})
