import { useSyncExternalStore } from 'react'
import { Image, StyleSheet, View } from 'react-native'
import { getAccountRevision, getPlatformStatus, subscribeAccounts } from '@/core/platform'
import { useNeteaseAccountStatus } from '@/store/netease/hook'
import Text from '@/components/common/Text'

export const platformNames = { netease: 'ui_netease', qq_music: 'ui_qq_music', kugou: 'ui_kugou' } as const

export function useDrawerAccounts() {
  const netease = useNeteaseAccountStatus()
  useSyncExternalStore(subscribeAccounts, getAccountRevision)
  return {
    netease: { loggedIn: netease.isLoggedIn, profile: netease.profile },
    qq_music: getPlatformStatus('qq_music'),
    kugou: getPlatformStatus('kugou'),
  }
}

export function AccountAvatar({ showName = false }: { showName?: boolean }) {
  const accounts = useDrawerAccounts()
  const profile = Object.values(accounts).find(account => account.loggedIn)?.profile
  return <View style={styles.row}>
    <Image source={profile?.avatarUrl ? { uri: profile.avatarUrl } : require('../../../../doc/images/icon.png')} style={styles.avatar} />
    {showName ? <Text numberOfLines={1} size={20} style={styles.name}>{profile?.nickname ?? 'LX Music'}</Text> : null}
  </View>
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 40, height: 40, borderRadius: 20 },
  name: { flexShrink: 1, fontWeight: '700' },
})
