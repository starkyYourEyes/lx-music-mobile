import { useRef } from 'react'
import TimeoutExitEditModal, { type TimeoutExitEditModalType, useTimeInfo } from '@/components/TimeoutExitEditModal'
import { IconButton } from '@/components/ui'
import { useI18n } from '@/lang'

export default function TimeoutExitBtn() {
  const t = useI18n()
  const modal = useRef<TimeoutExitEditModalType>(null)
  const timeInfo = useTimeInfo()
  return <>
    <IconButton icon="music_time" selected={timeInfo.active || timeInfo.isPlayedStop} accessibilityLabel={t('timeout_exit_tip_off')} onPress={() => { modal.current?.show() }} />
    <TimeoutExitEditModal ref={modal} timeInfo={timeInfo} />
  </>
}
