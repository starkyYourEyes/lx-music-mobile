import { memo, useState } from 'react'
import { TouchableOpacity, View } from 'react-native'
import Image from '@/components/common/Image'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'
import { useI18n } from '@/lang'
import { useNeteaseAccountStatus } from '@/store/netease/hook'
import LoginQrModal from './LoginQrModal'

export default memo(() => {
  const theme = useTheme()
  const t = useI18n()
  const status = useNeteaseAccountStatus()
  const [loginVisible, setLoginVisible] = useState(false)
  const profile = status.profile

  return (
    <View style={styles.container}>
      <TouchableOpacity
        accessibilityRole="button" accessibilityLabel={t('netease_login')} disabled={status.isLoggedIn}
        style={{ ...styles.avatarBtn, backgroundColor: theme['c-primary-light-900-alpha-200'] }}
        onPress={() => { if (!status.isLoggedIn) setLoginVisible(true) }}
      >
        {profile?.avatarUrl
          ? <Image url={profile.avatarUrl} style={styles.avatar} />
          : <Text size={15} color={theme['c-primary-font']}>LX</Text>}
      </TouchableOpacity>
      <View style={styles.texts}>
        <Text size={21} numberOfLines={1} style={styles.name}>
          {profile?.nickname ?? t('ui_discover_title')}
        </Text>
        <Text size={12} numberOfLines={1} color={theme['c-font-label']}>
          {status.isLoggedIn ? t('netease_logged_in') : t('ui_sign_in_hint')}
        </Text>
      </View>
      <View style={styles.actions}>
        {!status.isLoggedIn
          ? <TouchableOpacity accessibilityRole="button" style={{ ...styles.loginBtn, borderColor: theme['c-border-background'] }} onPress={() => { setLoginVisible(true) }}>
              <Text size={12}>{t('netease_login')}</Text>
            </TouchableOpacity>
          : null}

      </View>
      <LoginQrModal visible={loginVisible} onClose={() => { setLoginVisible(false) }} />
    </View>
  )
})

const styles = createStyle({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 24,
  },
  avatarBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  texts: {
    flex: 1,
    paddingLeft: 10,
    paddingRight: 8,
    paddingTop: 1,
  },
  name: {
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 0,
  },
  loginBtn: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
