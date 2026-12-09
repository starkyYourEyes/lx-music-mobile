import { memo, useEffect, useState } from 'react'
import { View } from 'react-native'
import CheckBox from '@/components/common/CheckBox'
import ButtonPrimary from '@/components/common/ButtonPrimary'
import Text from '@/components/common/Text'
import { recoverArchiveFolder } from '@/core/music/audioArchive'
import { updateSetting } from '@/core/common'
import { AUDIO_CACHE_SIZE_TIERS_MB } from '@/core/music/audioCacheSetting'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { selectManagedFolder, stat } from '@/utils/fs'
import { toast } from '@/utils/tools'
import SubTitle from '../../components/SubTitle'

export default memo(() => {
  const t = useI18n()
  const enabled = useSettingValue('player.audioCache.enable')
  const size = useSettingValue('player.audioCache.maxSizeMb')
  const onlyMyLists = useSettingValue('player.audioCache.onlyMyLists')

  const autoArchive = useSettingValue('player.audioCache.autoArchive')
  const dir = useSettingValue('player.audioCache.archiveDir')
  const [folderName, setFolderName] = useState('')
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
    try {
      const folder = await selectManagedFolder(true)
      if (!folder) return
      await recoverArchiveFolder(folder.path)
      updateSetting({ 'player.audioCache.archiveDir': folder.path })
    } catch (error: any) {
      toast(t('open_storage_select_managed_folder_failed_tip', { msg: error.message }))
    }
  }

  return (
    <SubTitle title={t('setting__play_audio_cache')}>
      <CheckBox check={enabled} label={t('setting__play_audio_cache_enable')}
        onChange={enable => { updateSetting({ 'player.audioCache.enable': enable }) }} />
      <Text style={{ marginTop: 8 }}>{t('setting__play_audio_cache_max_size')}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {AUDIO_CACHE_SIZE_TIERS_MB.map(tier => (
          <CheckBox key={tier} need disabled={!enabled} check={size == tier} label={`${tier / 1024} GB`}
            onChange={() => { updateSetting({ 'player.audioCache.maxSizeMb': tier }) }} />
        ))}
      </View>
      <Text size={12} style={{ marginBottom: 8 }}>{t('setting__play_audio_cache_max_size_tip')}</Text>
      <CheckBox disabled={!enabled} check={onlyMyLists} label={t('setting__play_audio_cache_only_my_lists')}
        onChange={value => { updateSetting({ 'player.audioCache.onlyMyLists': value }) }} />
      <CheckBox disabled={!enabled || !dir} check={!!dir && autoArchive} label={t('setting__play_audio_cache_auto_archive')}
        onChange={value => { updateSetting({ 'player.audioCache.autoArchive': value }) }} />
      <ButtonPrimary onPress={() => { void chooseFolder() }}>{t('setting__play_audio_cache_archive_dir')}</ButtonPrimary>
      {dir ? <Text size={12}>{folderName || dir}</Text> : null}
    </SubTitle>
  )
})
