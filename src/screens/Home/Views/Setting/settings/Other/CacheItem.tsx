import { useCallback, useEffect, useRef, useState } from 'react'
import { SettingRow } from '@/components/ui/SettingRow'
import { useI18n } from '@/lang'
import { confirmDialog, toast } from '@/utils/tools'

export const useCacheStats = <T,>(read: () => Promise<T>) => {
  const [stats, setStats] = useState<T | null>()
  const pending = useRef<symbol>()
  const refresh = useCallback(async() => {
    const request = Symbol('cache statistics')
    pending.current = request
    try {
      const usage = await read()
      if (request === pending.current) setStats(usage)
    } catch {
      if (request === pending.current) setStats(null)
    }
  }, [read])
  useEffect(() => {
    void refresh()
    return () => { pending.current = undefined }
  }, [refresh])
  return { stats, refresh }
}

interface Props {
  title: string
  usage: string | null | undefined
  button: string
  confirmMessage?: string
  clear: () => Promise<void>
  refresh: () => Promise<void>
}

export default ({ title, usage, button, confirmMessage, clear, refresh }: Props) => {
  const t = useI18n()
  const [busy, setBusy] = useState(false)
  const clearing = useRef(false)
  const handleClear = async() => {
    if (clearing.current) return
    clearing.current = true
    setBusy(true)
    try {
      if (!await confirmDialog({ title, message: confirmMessage ?? t('confirm_tip'), confirmButtonText: button, danger: true })) return
      await clear()
      toast(t('setting_other_cache_clear_success_tip'))
      await refresh()
    } catch {
      toast(t('setting__other_cache_clear_failed'))
      await refresh()
    } finally {
      clearing.current = false
      setBusy(false)
    }
  }
  return <SettingRow title={title} description={usage === undefined ? t('setting_other_cache_getting') : usage ?? t('load_failed')}
    disabled={busy} control={{ type: 'button', label: t('setting_other_cache_clear_short'), onPress: () => { void handleClear() } }} />
}
