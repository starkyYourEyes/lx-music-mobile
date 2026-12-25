import { useEffect, useState, type ReactNode } from 'react'
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'
import { useI18n } from '@/lang'
import { useStatusbarHeight } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import { Icon } from '@/components/common/Icon'
import { ActionSheet, font, PlatformMark, radius, Sheet, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import PartyLauncher from '@/components/party/PartyLauncher'
import { confirmDialog, exitApp as backHome, toast } from '@/utils/tools'
import { DRAWER_ENTRIES } from '@/config/constant'
import { initPlatformAccount, logoutPlatform, type Provider } from '@/core/platform'
import { exitPlatformRadio } from '@/store/privateFm/action'
import { exitApp } from '@/core/common'
import { navigations } from '@/navigation'
import commonState from '@/store/common/state'
import { useSettingValue } from '@/store/setting/hook'
import { errorText } from '@/utils/errorText'
import { AccountAvatar, platformNames, useDrawerAccounts } from './DrawerAccount'
import { PlatformLogin } from '../Views/Recommend/components/PlatformHub'

const entries = {
  setting: ['setting', 'nav_setting'],
  listening_time: ['music_time', 'ui_listening_time'],
  sync: ['sync', 'setting_sync'],
  backup: ['export', 'setting_backup'],
  about: ['info', 'setting_about'],
  back_home: ['phone', 'back_home'],
  nav_exit: ['exit2', 'nav_exit'],
} as const
type Entry = typeof DRAWER_ENTRIES[number]
const isPlatform = (id: Entry): id is Provider => id in platformNames
const isLeaving = (id: Entry) => id == 'back_home' || id == 'nav_exit'

function DrawerItem({ icon, label, status, on, onPress }: {
  icon: string | ReactNode
  label: string
  status?: string
  /** The status is a good one, such as a connected account. */
  on?: boolean
  onPress: () => void
}) {
  const theme = useTheme()
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={[label, status].filter(Boolean).join(', ')} style={styles.item} onPress={onPress}>
    <View style={styles.icon}>{typeof icon == 'string' ? <Icon name={icon} rawSize={size.icon} color={theme['c-text']} /> : icon}</View>
    <Text numberOfLines={1} size={15} style={styles.label}>{label}</Text>
    {on && <View style={[styles.dot, { backgroundColor: theme['c-accent'] }]} />}
    {status ? <Text numberOfLines={1} size={font.caption} color={theme['c-text-sub']}>{status}</Text> : null}
  </TouchableOpacity>
}

export default function DrawerNav() {
  const theme = useTheme()
  const t = useI18n()
  const inset = useStatusbarHeight()
  const showBack = useSettingValue('common.showBackBtn')
  const showExit = useSettingValue('common.showExitBtn')
  const accounts = useDrawerAccounts()
  const [login, setLogin] = useState<Provider | null>(null)
  const connected = login != null && accounts[login].loggedIn
  useEffect(() => { if (connected) setLogin(null) }, [connected])

  useEffect(() => {
    void Promise.all([initPlatformAccount('qq_music'), initPlatformAccount('kugou')]).catch(error => { toast(errorText(error)) })
  }, [])

  const close = () => { global.app_event.changeMenuVisible(false) }
  const openEntry = (id: keyof typeof entries) => {
    close()
    if (id == 'back_home') {
      backHome()
      return
    }
    if (id == 'nav_exit') {
      void confirmDialog({ message: t('exit_app_tip'), confirmButtonText: t('nav_exit') }).then(ok => { if (ok) exitApp('Exit Btn') })
      return
    }
    navigations.pushSettingScreen(commonState.componentIds.home!, id == 'setting' ? undefined : id)
  }
  const openAccount = (id: Provider) => {
    const { loggedIn, profile } = accounts[id]
    if (!loggedIn) { setLogin(id); return }
    void ActionSheet.show({
      header: { title: t(platformNames[id]), subtitle: profile?.nickname ?? t('ui_account_connected') },
      items: [{ id: 'logout', label: t('ui_logout'), icon: 'exit2', danger: true }],
      onSelect: () => {
        exitPlatformRadio(id)
        void logoutPlatform(id).catch(error => { toast(errorText(error)) })
      },
    })
  }
  const renderEntry = (id: Entry) => {
    if (isPlatform(id)) {
      const { loggedIn } = accounts[id]
      return <DrawerItem key={id} icon={<PlatformMark provider={id} />} label={t(platformNames[id])} on={loggedIn} status={t(loggedIn ? 'ui_account_connected' : 'ui_account_disconnected')}
        onPress={() => { openAccount(id) }} />
    }
    if (id == 'party') {
      return <PartyLauncher key={id} renderTrigger={(open, joined, isConnected) =>
        <DrawerItem icon="headphones" label={t('ui_listen_together')} on={joined && isConnected} status={joined ? t(isConnected ? 'setting_sync_status_enabled' : 'sync_status_disabled') : undefined} onPress={() => { close(); open() }} />} />
    }
    const [icon, label] = entries[id]
    return <DrawerItem key={id} icon={icon} label={t(label)} onPress={() => { openEntry(id) }} />
  }
  const group = { ...styles.group, backgroundColor: theme['c-surface-1'] }
  const leaving = DRAWER_ENTRIES.filter(id => (id == 'nav_exit' && showExit) || (id == 'back_home' && showBack))
  return <View style={{ flex: 1, paddingTop: inset, backgroundColor: theme['c-bg'] }}>
    {/* The party sheet inside has text fields: without this the first tap after typing only closes the keyboard. */}
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.header}><AccountAvatar showName /></View>
      <Text size={font.secondary} style={styles.heading} color={theme['c-text-sub']}>{t('ui_platform_accounts')}</Text>
      <View style={group}>{DRAWER_ENTRIES.filter(isPlatform).map(renderEntry)}</View>
      <View style={group}>{DRAWER_ENTRIES.filter(id => !isPlatform(id) && !isLeaving(id)).map(renderEntry)}</View>
      {leaving.length > 0 && <View style={group}>{leaving.map(renderEntry)}</View>}
    </ScrollView>
    {login && <Sheet title={t(platformNames[login])} onClose={() => { setLogin(null) }}>
      <View style={styles.login}>
        <Text size={font.secondary} color={theme['c-text-sub']}>{t('ui_sign_in_hint')}</Text>
        <PlatformLogin provider={login} onDone={() => { void initPlatformAccount(login).catch(error => { toast(errorText(error)) }) }} />
      </View>
    </Sheet>}
  </View>
}

const styles = StyleSheet.create({
  content: { paddingBottom: space.large },
  header: { paddingHorizontal: space.gutter, paddingTop: space.gutter, paddingBottom: space.large },
  heading: { marginHorizontal: space.gutter + space.tiny, marginBottom: space.small },
  group: { marginHorizontal: space.medium, marginBottom: space.medium, borderRadius: radius.card, paddingVertical: space.tiny },
  item: { minHeight: 48, paddingHorizontal: space.medium, flexDirection: 'row', gap: space.medium, alignItems: 'center' },
  icon: { width: 24, alignItems: 'center' },
  label: { flex: 1 },
  login: { paddingHorizontal: space.gutter, paddingBottom: space.large, gap: space.gutter },
  dot: { width: 6, height: 6, borderRadius: 3, marginRight: -space.small },
})
