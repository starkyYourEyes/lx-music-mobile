import { useCallback, useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import commonState from '@/store/common/state'
import { useBackHandler } from '@/utils/hooks/useBackHandler'
import { useTheme } from '@/store/theme/hook'
import MusicList from './MusicList'
import MyList from './MyList'

export default function Library() {
  const theme = useTheme()
  const [showDetail, setShowDetail] = useState(global.lx.jumpMyListPosition)
  useBackHandler(useCallback(() => {
    if (Object.keys(commonState.componentIds).length > 1 || commonState.navActiveId != 'nav_library' || !showDetail) return false
    setShowDetail(false)
    return true
  }, [showDetail]))

  useEffect(() => {
    const showPlaying = () => { setShowDetail(true) }
    const showOverview = (visible: boolean) => { if (visible) setShowDetail(false) }
    global.app_event.on('jumpListPosition', showPlaying)
    global.app_event.on('changeLoveListVisible', showOverview)
    return () => {
      global.app_event.off('jumpListPosition', showPlaying)
      global.app_event.off('changeLoveListVisible', showOverview)
    }
  }, [])

  return <View style={[styles.page, { backgroundColor: theme['c-bg'] }]}>
    <View style={styles.page} pointerEvents={showDetail ? 'none' : 'auto'}
      importantForAccessibility={showDetail ? 'no-hide-descendants' : 'auto'}>
      <MyList visible={!showDetail} onSelectList={() => { setShowDetail(true) }} />
    </View>
    {showDetail && <View style={[StyleSheet.absoluteFill, { backgroundColor: theme['c-bg'] }]}>
      <MusicList onBack={() => { setShowDetail(false) }} />
    </View>}
  </View>
}
const styles = StyleSheet.create({ page: { flex: 1 } })
