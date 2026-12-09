import { useCallback, useEffect, useState } from 'react'
import { View } from 'react-native'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { confirmDialog, toast } from '@/utils/tools'
import SubTitle from '../../components/SubTitle'
import Button from '../../components/Button'

export const useCacheStats = <T,>(read: () => Promise<T>) => {
  const [stats, setStats] = useState<T | null>()
  const refresh = useCallback(async() => {
    try { setStats(await read()) } catch { setStats(null) }
  }, [read])
  useEffect(() => { void refresh() }, [refresh])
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
  const handleClear = async() => {
    setBusy(true)
    try {
      if (!await confirmDialog({ title: button, message: confirmMessage ?? t('confirm_tip'), confirmButtonText: button })) return
      await clear()
      toast(t('setting_other_cache_clear_success_tip'))
      await refresh()
    } catch {
      toast(t('setting__other_cache_clear_failed'))
      await refresh()
    } finally {
      setBusy(false)
    }
  }
  return (
    <SubTitle title={title}>
      <Text style={{ marginBottom: 5 }}>{usage === undefined ? t('setting_other_cache_getting') : usage ?? t('load_failed')}</Text>
      <View style={{ flexDirection: 'row' }}>
        <Button disabled={busy} onPress={() => { void handleClear() }}>{button}</Button>
      </View>
    </SubTitle>
  )
}
