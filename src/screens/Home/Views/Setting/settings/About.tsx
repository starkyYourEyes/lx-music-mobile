import { memo } from 'react'
import { StyleSheet } from 'react-native'
import { SettingRow, font, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { showPactModal } from '@/core/common'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { openUrl } from '@/utils/tools'
import { RELEASES_BASE } from '@/utils/version'
import { UPDATE_REPO } from '@/config/constant'
import SettingGroup from '../components/Section'

const repo = `https://github.com/${UPDATE_REPO}`

export default memo(() => {
  const t = useI18n()
  const theme = useTheme()
  return <>
    <SettingGroup>
      <SettingRow title={t('setting_about_project')} description={t('setting_about_project_desc')}
        control={{ type: 'link', detail: 'GitHub', onPress: () => { void openUrl(repo + '#readme') } }} />
      <SettingRow title={t('setting_about_releases')}
        control={{ type: 'link', detail: 'GitHub Releases', onPress: () => { void openUrl(RELEASES_BASE) } }} />
    </SettingGroup>
    <SettingGroup>
      <SettingRow title={t('setting_about_faq')}
        control={{ type: 'link', onPress: () => { void openUrl('https://lyswhut.github.io/lx-music-doc/mobile/faq') } }} />
      <SettingRow title={t('setting_about_issue')} description={t('setting_about_issue_desc')}
        control={{ type: 'link', onPress: () => { void openUrl(repo + '/issues?q=is%3Aissue+') } }} />
      <SettingRow title={t('setting_about_pact')} control={{ type: 'link', onPress: showPactModal }} />
      <SettingRow title={t('setting_about_online_pact')}
        control={{ type: 'link', onPress: () => { void openUrl(repo + '#%E9%A1%B9%E7%9B%AE%E5%8D%8F%E8%AE%AE') } }} />
    </SettingGroup>
    <Text size={font.caption} color={theme['c-text-sub']} style={styles.notice}>{t('setting_about_notice')}</Text>
  </>
})

const styles = StyleSheet.create({
  notice: { paddingHorizontal: space.gutter * 2 },
})
