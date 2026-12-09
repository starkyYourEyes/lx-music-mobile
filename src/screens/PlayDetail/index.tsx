import { useCallback, useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { useNavigationComponentDidAppear, useNavigationComponentDidDisappear } from '@/navigation'
// import { View, StyleSheet } from 'react-native'
import { useHorizontalMode } from '@/utils/hooks'

import Vertical from './Vertical'
import Horizontal from './Horizontal'
import PageContent from '@/components/PageContent'
import StatusBar from '@/components/common/StatusBar'
import { setComponentId } from '@/core/common'
import { COMPONENT_IDS } from '@/config/constant'

export default ({ componentId }: { componentId: string }) => {
  const isHorizontalMode = useHorizontalMode()
  const [focused, setFocused] = useState(true)
  const [foreground, setForeground] = useState(AppState.currentState == 'active')
  const visible = focused && foreground

  useNavigationComponentDidAppear(componentId, useCallback(() => { setFocused(true) }, []))
  useNavigationComponentDidDisappear(componentId, useCallback(() => { setFocused(false) }, []))
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => { setForeground(state == 'active') })
    return () => { sub.remove() }
  }, [])

  useEffect(() => {
    setComponentId(COMPONENT_IDS.playDetail, componentId)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <PageContent>
      <StatusBar />
      {
        isHorizontalMode
          ? <Horizontal componentId={componentId} visible={visible} />
          : <Vertical componentId={componentId} visible={visible} />
      }
    </PageContent>
  )
}
