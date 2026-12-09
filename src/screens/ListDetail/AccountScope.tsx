import { useEffect, useRef, useSyncExternalStore, type ReactElement } from 'react'
import { getPlatformStatus, subscribeAccounts, type Provider } from '@/core/platform'
import { pop } from '@/navigation/utils'

export function AccountScope({ provider, componentId, children }: { provider: Provider, componentId: string, children: ReactElement }) {
  const account = useSyncExternalStore(subscribeAccounts, () => getPlatformStatus(provider).profile?.id ?? 'public')
  const owner = useRef(account)
  const changed = owner.current != account
  useEffect(() => {
    if (changed) void pop(componentId)
  }, [changed, componentId])
  return changed ? null : children
}
