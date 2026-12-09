import { useEffect } from 'react'
import { useComponentIds } from '@/store/common/hook'
import { setActiveList } from '@/core/list'
import { navigations } from '@/navigation'
import playerState from '@/store/player/state'
import MyList from './MyList'

export default function Library() {
  const { home } = useComponentIds()
  useEffect(() => {
    if (!home) return
    const locate = () => {
      global.lx.jumpMyListPosition = false
      const id = playerState.playMusicInfo.listId
      if (!id) return
      setActiveList(id)
      navigations.pushListDetailScreen(home, { kind: 'my', listId: id, locateCurrent: true })
    }
    if (global.lx.jumpMyListPosition) locate()
    global.app_event.on('jumpListPosition', locate)
    return () => { global.app_event.off('jumpListPosition', locate) }
  }, [home])
  return <MyList />
}
