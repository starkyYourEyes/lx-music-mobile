import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import PagerView from 'react-native-pager-view'
import { NAV_MENUS } from '@/config/constant'
import { setNavActiveId } from '@/core/common'
import commonState from '@/store/common/state'
import { useNavActiveId } from '@/store/common/hook'
import { useSettingValue } from '@/store/setting/hook'
import Recommend from '../Views/Recommend'
import Search from '../Views/Search'
import Mylist from '../Views/Mylist'

const views = { nav_home: Recommend, nav_search: Search, nav_library: Mylist }
type TabId = keyof typeof views

function TabPage({ id, active }: { id: TabId, active: boolean }) {
  const [visited, setVisited] = useState(active)
  useEffect(() => { if (active) setVisited(true) }, [active])
  const Screen = views[id]
  return active || visited ? <Screen /> : null
}

export default function Main() {
  const pager = useRef<PagerView>(null)
  const active = useNavActiveId()
  const scrollEnabled = useSettingValue('common.homePageScroll')
  const index = NAV_MENUS.findIndex(tab => tab.id == active)
  const initial = useRef(index)
  const selected = useRef(index)

  useEffect(() => {
    if (selected.current == index) return
    selected.current = index
    pager.current?.setPageWithoutAnimation(index)
  }, [index])

  return (
    <PagerView style={{ flex: 1 }} ref={pager} initialPage={initial.current} offscreenPageLimit={2}
      scrollEnabled={scrollEnabled}
      onPageScrollStateChanged={({ nativeEvent }) => { global.lx.homePagerIdle = nativeEvent.pageScrollState == 'idle' }}
      onPageSelected={({ nativeEvent }) => {
        selected.current = nativeEvent.position
        const id = NAV_MENUS[nativeEvent.position].id
        if (id != commonState.navActiveId) setNavActiveId(id)
      }}>
      {NAV_MENUS.map(({ id }) => (
        <View key={id} collapsable={false} style={{ flex: 1 }}>
          <TabPage id={id} active={id == active} />
        </View>
      ))}
    </PagerView>
  )
}
