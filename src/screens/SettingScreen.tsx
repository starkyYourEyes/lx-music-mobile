import { useLayoutEffect, useRef, useState } from 'react'
import { Navigation } from 'react-native-navigation'
import { COMPONENT_IDS } from '@/config/constant'
import { useI18n } from '@/lang'
import { pop } from '@/navigation/utils'
import { parentSettingPage, resolveSettingPage, SETTING_SECTIONS } from './Home/Views/Setting/sections'
import Main, { Diagnostics } from './Home/Views/Setting/Vertical/Main'
import StackPage from './StackPage'

export default function SettingScreen({ componentId, section }: { componentId: string, section?: string }) {
  const t = useI18n()
  const [page, setPage] = useState(() => resolveSettingPage(section))
  const homeScrollY = useRef(0)
  const selected = SETTING_SECTIONS.find(item => item.id === page)
  const goBack = () => {
    if (page) setPage(parentSettingPage(page))
    else void pop(componentId)
  }
  useLayoutEffect(() => {
    Navigation.mergeOptions(componentId, { hardwareBackButton: { popStackOnPress: !page } })
    if (!page) return
    const subscription = Navigation.events().registerComponentListener({
      navigationButtonPressed: ({ buttonId }) => {
        if (buttonId === 'RNN.hardwareBackButton') setPage(parentSettingPage(page))
      },
    }, componentId)
    return () => { subscription.remove() }
  }, [componentId, page])

  const title = page === 'diagnostics' ? 'setting_diagnostics' : selected?.titleKey ?? 'nav_setting'
  return <StackPage componentId={componentId} name={COMPONENT_IDS.setting} title={t(title)} onBack={goBack}>
    {page === 'diagnostics' ? <Diagnostics /> : <Main section={selected} onOpen={setPage}
      homeScrollY={homeScrollY.current} onHomeScroll={y => { homeScrollY.current = y }} />}
  </StackPage>
}
