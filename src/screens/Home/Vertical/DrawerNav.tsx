import { useEffect, useRef, useState } from 'react'
import { FlatList, StyleSheet, TouchableOpacity, View } from 'react-native'
import { useI18n } from '@/lang'
import { useStatusbarHeight } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import Dialog, { type DialogType } from '@/components/common/Dialog'
import PartyLauncher from '@/components/party/PartyLauncher'
import { confirmDialog, exitApp as backHome, toast } from '@/utils/tools'
import { DRAWER_ENTRIES } from '@/config/constant'
import { initPlatformAccount, logoutPlatform, type Provider } from '@/core/platform'
import { exitPlatformRadio } from '@/store/privateFm/action'
import { exitApp } from '@/core/common'
import { navigations } from '@/navigation'
import commonState from '@/store/common/state'
import { useSettingValue } from '@/store/setting/hook'
import { AccountAvatar, platformNames, useDrawerAccounts } from './DrawerAccount'
import { PlatformLogin } from '../Views/Recommend/components/PlatformHub'

const entries = {
  setting: ['setting', 'nav_setting'],
  listening_time: ['music_time', 'ui_listening_time'],
  sync: ['available_updates', 'setting_sync'],
  backup: ['sd-card', 'setting_backup'],
  about: ['help', 'setting_about'],
  back_home: ['home', 'back_home'],
  nav_exit: ['exit2', 'nav_exit'],
} as const

function DrawerItem({ icon, label, status, onPress }: { icon: string, label: string, status?: string, onPress: () => void }) {
  const theme = useTheme()
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={[label, status].filter(Boolean).join(', ')} style={styles.item} onPress={onPress}>
    <Icon name={icon} rawSize={20} style={styles.icon} color={theme['c-text-sub']} />
    <Text numberOfLines={1} size={16} style={styles.label}>{label}</Text>
    {status ? <Text numberOfLines={1} size={12} color={theme['c-text-sub']}>{status}</Text> : null}
  </TouchableOpacity>
}

export default function DrawerNav() {
  const theme = useTheme()
  const t = useI18n()
  const inset = useStatusbarHeight()
  const showBack = useSettingValue('common.showBackBtn')
  const showExit = useSettingValue('common.showExitBtn')
  const accounts = useDrawerAccounts()
  const dialog = useRef<DialogType>(null)
  const [provider, setProvider] = useState<Provider | null>(null)

  useEffect(() => {
    void Promise.all([initPlatformAccount('qq_music'), initPlatformAccount('kugou')]).catch(error => { toast(String(error)) })
  }, [])

  const close = () => { global.app_event.changeMenuVisible(false) }
  const openEntry = (id: keyof typeof entries) => {
    close()
    if (id == 'back_home') {
      backHome()
      return
    }
    if (id == 'nav_exit') {
      void confirmDialog({ message: t('exit_app_tip'), confirmButtonText: t('list_remove_tip_button') }).then(ok => { if (ok) exitApp('Exit Btn') })
      return
    }
    navigations.pushSettingScreen(commonState.componentIds.home!, id == 'setting' ? undefined : id)
  }
  return <View style={{ flex: 1, paddingTop: inset, backgroundColor: theme['c-bg'] }}>
    <View style={styles.header}><AccountAvatar showName /></View>
    <Text size={13} style={styles.group} color={theme['c-text-sub']}>{t('ui_platform_accounts')}</Text>
    <FlatList data={DRAWER_ENTRIES.filter(id => (id != 'nav_exit' || showExit) && (id != 'back_home' || showBack))}
      keyExtractor={id => id} getItemLayout={(_, index) => ({ index, length: 52, offset: index * 52 })}
      renderItem={({ item }) => {
        if (item == 'netease' || item == 'qq_music' || item == 'kugou') {
          return <DrawerItem icon="album" label={t(platformNames[item])} status={t(accounts[item].loggedIn ? 'ui_account_connected' : 'ui_account_disconnected')}
            onPress={() => { setProvider(item); dialog.current?.setVisible(true) }} />
        }
        if (item == 'party') {
          return <PartyLauncher buttonSize={44} iconSize={20} renderTrigger={(open, joined) =>
            <DrawerItem icon="share" label={t('ui_listen_together')} status={joined ? t('setting_sync_status_enabled') : undefined} onPress={() => { close(); open() }} />} />
        }
        const [icon, label] = entries[item]
        return <DrawerItem icon={icon} label={t(label)} onPress={() => { openEntry(item) }} />
      }} />
    <Dialog ref={dialog} title={provider ? t(platformNames[provider]) : ''} onHide={() => { setProvider(null) }}>
      {provider && (accounts[provider].loggedIn
        ? <DrawerItem icon="exit2" label={t('ui_logout')} onPress={() => {
          exitPlatformRadio(provider)
          void logoutPlatform(provider).catch(error => { toast(String(error)) })
          dialog.current?.setVisible(false)
        }} />
        : <PlatformLogin key={provider} provider={provider} onDone={() => { void initPlatformAccount(provider).catch(error => { toast(String(error)) }) }} />)}
    </Dialog>
  </View>
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingVertical: 20 },
  group: { marginHorizontal: 16, marginBottom: 4 },
  item: { height: 52, paddingHorizontal: 16, flexDirection: 'row', gap: 12, alignItems: 'center' },
  icon: { width: 24, textAlign: 'center' },
  label: { flex: 1 },
})
