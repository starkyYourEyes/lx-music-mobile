import { useEffect, useState, useSyncExternalStore } from 'react'
import { Image, StyleSheet, TouchableOpacity, View } from 'react-native'
import { getAccountRevision, getPlatformStatus, initPlatformAccount, subscribeAccounts, type Provider } from '@/core/platform'
import { useNeteaseAccountStatus } from '@/store/netease/hook'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { usePicture } from '@/utils/hooks/usePicture'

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

interface AccountProfile { id?: string | number, userId?: string | number, nickname?: string, avatarUrl?: string | null }
type Accounts = Record<Provider, { loggedIn: boolean, profile?: AccountProfile | null }>
const order: Provider[] = ['netease', 'qq_music', 'kugou']

// QQ 登录只拿到 QQ 号，头像按 QQ 号从 qlogo 取
export const qqAvatarUrl = (uin?: string | number) => {
  const id = String(uin ?? '').trim().replace(/^o0*/i, '')
  return /^[1-9]\d*$/.test(id) ? `https://q.qlogo.cn/g?b=qq&nk=${id}&s=140` : ''
}
const avatarOf = (provider: Provider, profile?: AccountProfile | null) => {
  const url = typeof profile?.avatarUrl == 'string' ? profile.avatarUrl.trim() : ''
  if (provider == 'qq_music') return url || qqAvatarUrl(profile?.id)
  return provider == 'kugou' ? url.replace(/\{size\}/g, '240') : url
}
// 按 网易云 → QQ → 酷狗 的顺序，用第一个已登录且头像能加载的账号；都没有头像时用第一个已登录账号的昵称
export const pickAccountAvatar = (accounts: Accounts, failed: ReadonlySet<string> = new Set()) => {
  const candidates = order.filter(provider => accounts[provider].loggedIn).map(provider => {
    const nickname = accounts[provider].profile?.nickname?.trim()
    return { avatarUrl: avatarOf(provider, accounts[provider].profile), nickname: nickname === '' ? undefined : nickname }
  })
  const chosen = candidates.find(item => item.avatarUrl && !failed.has(item.avatarUrl))
  return { avatarUrl: chosen?.avatarUrl, nickname: (chosen ?? candidates[0])?.nickname }
}

export function AccountAvatar({ showName = false }: { showName?: boolean }) {
  const accounts = useDrawerAccounts()
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set())
  // QQ 和酷狗的登录状态要从存储读出来；只读一次，之后立即返回。横屏没有侧边菜单，也要在这里读
  useEffect(() => {
    for (const provider of ['qq_music', 'kugou'] as const) void initPlatformAccount(provider).catch(() => {})
  }, [])
  const { avatarUrl, nickname } = pickAccountAvatar(accounts, failed)
  const { picture, fail } = usePicture(avatarUrl, styles.avatar.width)
  return <View style={styles.row}>
    <Image source={picture ? { uri: picture } : require('../../../../doc/images/icon.png')} resizeMethod="resize" style={[styles.avatar, !picture && styles.logo]}
      onError={() => { if (fail() && avatarUrl) setFailed(current => new Set([...current, avatarUrl])) }} />
    {showName ? <Text numberOfLines={1} size={20} style={styles.name}>{nickname ?? 'LX Music'}</Text> : null}
  </View>
}
/** Starts every main page: opens the side menu. */
export function AccountButton() {
  const t = useI18n()
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('ui_open_menu')} style={styles.button}
    onPress={() => { global.app_event.changeMenuVisible(true) }}><AccountAvatar /></TouchableOpacity>
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 40, height: 40, borderRadius: 20 },
  // The app icon brings its own round corners; a circle would cut into them.
  logo: { borderRadius: 11 },
  name: { flexShrink: 1, fontWeight: '700' },
})
