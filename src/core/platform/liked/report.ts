import type { LikedReport, Provider } from '@/shared/platform-api/liked/types'

type Report = LikedReport<LX.Music.MusicInfo>
type Translate = (key: string, vars?: Record<string, string | number>) => string

const MAX_NAMES = 5
// 与 src/screens/Home/Vertical/DrawerAccount.tsx 的 platformNames 一致；core 不引用 screens
const platformNames: Record<Provider, string> = { netease: 'ui_netease', qq_music: 'ui_qq_music', kugou: 'ui_kugou' }
const actionKeys = { add: 'liked_sync_add_failed', remove: 'liked_sync_remove_failed' } as const

const formatNames = (failed: Report['failed'], t: Translate) => {
  const names = failed.slice(0, MAX_NAMES).map(item => t('liked_sync_name', { name: item.song.name })).join(t('liked_sync_separator'))
  return failed.length > MAX_NAMES ? names + t('liked_sync_more', { count: failed.length - MAX_NAMES }) : names
}

export const formatLikedReports = (reports: Report[], t: Translate): { title: string, message: string } => {
  const groups = new Map<string, Report>()
  for (const report of reports) {
    const id = `${report.provider}:${report.action}`
    const group = groups.get(id)
    if (group) group.failed.push(...report.failed)
    else groups.set(id, { ...report, failed: [...report.failed] })
  }
  const lines = [...groups.values()].filter(group => group.failed.length).map(group => t(actionKeys[group.action], {
    platform: t(platformNames[group.provider]),
    names: formatNames(group.failed, t),
    error: group.failed[0].error,
  }))
  return { title: t('liked_sync_failed_title'), message: lines.join('\n') }
}

// 短时间内的报告合并成一个框；框还开着时来的报告等它关掉后再合并弹出，不叠加。
// 框一直不回调（例如弹框宿主已卸载）时，最多等 showTimeoutMs 就当它已关掉，免得之后的报告全被扣住
export const createLikedReporter = (show: (title: string, message: string) => Promise<void>, t: Translate, windowMs = 800, showTimeoutMs = 60_000) => {
  const pending: Report[] = []
  let timer: ReturnType<typeof setTimeout> | null = null
  let showing = false

  const schedule = () => {
    if (!showing && !timer && pending.length) timer = setTimeout(flush, windowMs)
  }
  const flush = () => {
    timer = null
    const { title, message } = formatLikedReports(pending.splice(0), t)
    showing = true
    // 关闭和超时谁先到算谁，只放行一次；迟到的那个不会提前放行后面的框
    let closed = false
    const close = () => {
      if (closed) return
      closed = true
      clearTimeout(safety)
      showing = false
      schedule()
    }
    const safety = setTimeout(close, showTimeoutMs)
    void Promise.resolve().then(async() => { await show(title, message) }).catch(() => {}).finally(close)
  }

  return (report: Report) => {
    if (!report.failed.length) return
    pending.push(report)
    schedule()
  }
}
