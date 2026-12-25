import { useEffect, useMemo, useState } from 'react'
import { getListeningOverview, type ListeningOverview } from '@/core/listeningTimeSync'
import { useSettingValue } from '@/store/setting/hook'
import state from './state'

/** 播放时统计每秒都在变，合计只显示到分钟，不用跟得这么紧，毫秒 */
const TOTAL_INTERVAL = 5_000

const useListeningTimeStats = () => {
  const [value, update] = useState(state.listeningTimeStats)

  useEffect(() => {
    global.state_event.on('listeningTimeStatsUpdated', update)
    return () => {
      global.state_event.off('listeningTimeStatsUpdated', update)
    }
  }, [])

  return value
}

/** 开着同步时是所有设备的合计，否则只有本机的。合计还没算好时为 null */
export const useListeningOverview = (): ListeningOverview | null => {
  const isSyncing = useSettingValue('sync.enable')
  const stats = useListeningTimeStats()
  const own = useMemo(() => ({ ...stats, devices: [] }), [stats])
  const [total, setTotal] = useState<ListeningOverview | null>()

  useEffect(() => {
    if (!isSyncing) return
    let isActive = true
    let timer: ReturnType<typeof setTimeout> | null = null
    const read = () => {
      void getListeningOverview().then(overview => { if (isActive) setTotal(overview) })
    }
    const readLater = () => {
      timer ??= setTimeout(() => {
        timer = null
        read()
      }, TOTAL_INTERVAL)
    }
    read()
    global.state_event.on('listeningTimeStatsUpdated', readLater)
    global.state_event.on('listeningTimeSyncUpdated', read)
    return () => {
      isActive = false
      if (timer) clearTimeout(timer)
      global.state_event.off('listeningTimeStatsUpdated', readLater)
      global.state_event.off('listeningTimeSyncUpdated', read)
    }
  }, [isSyncing])

  if (!isSyncing) return own
  return total === undefined ? null : total ?? own
}
