import { memo, useState } from 'react'
import { SettingRow } from '@/components/ui'
import { toast } from '@/utils/tools'
import { useI18n } from '@/lang'
import { state, useRuleNum } from '@/store/dislikeList'
import SettingGroup from '../../components/Section'
import DislikeEditModal from './DislikeEditModal'
import { overwirteDislikeInfo } from '@/core/dislikeList'

export default memo(() => {
  const t = useI18n()
  const [rules, setRules] = useState<string | null>(null)
  const ruleNum = useRuleNum()

  const handleSave = async(rules: string) => {
    setRules(null)
    if (state.dislikeInfo.rules.trim() == rules.trim()) return
    await overwirteDislikeInfo(rules)
    toast(t('setting__other_dislike_list_saved_tip'))
  }

  return <SettingGroup>
    <SettingRow title={t('setting__other_dislike_list')} description={t('setting__other_dislike_list_label', { num: ruleNum })}
      control={{ type: 'link', onPress: () => { setRules(state.dislikeInfo.rules) } }} />
    {rules != null && <DislikeEditModal rules={rules} onSave={rules => { void handleSave(rules) }} onClose={() => { setRules(null) }} />}
  </SettingGroup>
})
