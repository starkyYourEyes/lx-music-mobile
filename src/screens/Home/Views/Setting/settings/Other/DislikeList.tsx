import { memo, useRef } from 'react'
import { SettingRow } from '@/components/ui'
import { toast } from '@/utils/tools'
import { useI18n } from '@/lang'
import { state, useRuleNum } from '@/store/dislikeList'
import DislikeEditModal, { type DislikeEditModalType } from './DislikeEditModal'
import { overwirteDislikeInfo } from '@/core/dislikeList'

export default memo(() => {
  const t = useI18n()
  const modalRef = useRef<DislikeEditModalType>(null)
  const ruleNum = useRuleNum()

  const handleShow = () => {
    modalRef.current?.show(state.dislikeInfo.rules)
  }

  const handleSave = async(rules: string) => {
    if (state.dislikeInfo.rules.trim() == rules.trim()) return
    await overwirteDislikeInfo(rules)
    toast(t('setting__other_dislike_list_saved_tip'))
  }

  return <>
    <SettingRow title={t('setting__other_dislike_list')} description={t('setting__other_dislike_list_label', { num: ruleNum })}
      control={{ type: 'link', onPress: handleShow }} />
    <DislikeEditModal ref={modalRef} onSave={handleSave} />
  </>
})
