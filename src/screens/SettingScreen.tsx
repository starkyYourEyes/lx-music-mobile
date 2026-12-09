import { COMPONENT_IDS } from '@/config/constant'
import { useI18n } from '@/lang'
import Main from './Home/Views/Setting/Vertical/Main'
import StackPage from './StackPage'

export default function SettingScreen({ componentId, section }: { componentId: string, section?: string }) {
  const t = useI18n()
  return <StackPage componentId={componentId} name={COMPONENT_IDS.setting} title={t('nav_setting')}>
    <Main section={section} />
  </StackPage>
}
