import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { Modal, PixelRatio, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import Image from '@/components/common/Image'
import Text from '@/components/ui/Text'
import { BehindBars } from '@/components/ui/BehindBars'
import DialogActions from '@/components/common/DialogActions'
import { font, radius, space } from '@/components/ui/tokens'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import { cancelLoginQr, checkLoginQr, createLoginQr } from '@/core/netease'
import { setNeteaseAccountStatus } from '@/store/netease/action'
import { createLoginQrRenderSpec } from '@/core/netease/helpers'
import { isNeteaseQrAuthorized, shouldContinueNeteaseQrPolling } from '@/shared/platform-api/netease/account'
import { errorText } from '@/utils/errorText'

interface Props {
  visible: boolean
  onClose: () => void
}

const qrSize = 220

export const QrCodeMatrix = memo(({ value }: { value: string }) => {
  const theme = useTheme()
  // QR scanners expect dark modules on a light quiet zone in both modes.
  const qrLightColor = theme[theme.isDark ? 'c-text' : 'c-bg']
  const qrDarkColor = theme[theme.isDark ? 'c-bg' : 'c-text']
  const spec = useMemo(() => {
    try {
      return createLoginQrRenderSpec(value, { maxSize: qrSize, margin: 4, pixelRatio: PixelRatio.get() })
    } catch {
      return { modules: [], renderSize: 0, cellSize: 0 }
    }
  }, [value])

  if (!spec.modules.length) return <View style={[styles.qr, { backgroundColor: theme['c-surface-2'] }]} />

  return (
    <View style={[styles.qr, { backgroundColor: qrLightColor }]}>
      <View style={{ width: spec.renderSize, height: spec.renderSize }}>
        {spec.modules.map((row, rowIndex) => (
          <View key={rowIndex} style={styles.qrRow}>
            {row.map((dark, colIndex) => (
              <View
                key={`${rowIndex}-${colIndex}`}
                style={{
                  width: spec.cellSize,
                  height: spec.cellSize,
                  backgroundColor: dark ? qrDarkColor : qrLightColor,
                }}
              />
            ))}
          </View>
        ))}
      </View>
    </View>
  )
})

export function LoginQrCode({ value, image }: { value: string, image?: string }) {
  const [imageError, setImageError] = useState(false)
  useEffect(() => { setImageError(false) }, [image])

  return image && !imageError
    ? <Image url={image} cache={false} style={styles.qr} resizeMode="contain" onError={() => { setImageError(true) }} />
    : <QrCodeMatrix value={value} />
}

export function LoginQrPanel({ visible, title, message, children, onClose, onRefresh }: Props & {
  title: string
  message: string
  children: React.ReactNode
  onRefresh: () => void
}) {
  const theme = useTheme()
  const t = useI18n()
  return <Modal visible={visible} transparent statusBarTranslucent animationType="fade" onRequestClose={onClose}>
    <View style={[styles.mask, { backgroundColor: theme['c-scrim'] }]}>
      <BehindBars />
      <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel={t('close')} onPress={onClose} />
      <View style={[styles.panel, { backgroundColor: theme['c-surface-1'] }]}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.body}>
          <Text accessibilityRole="header" size={font.sectionTitle} style={styles.title}>{title}</Text>
          {children}
          <Text accessibilityLiveRegion="polite" size={font.secondary} color={theme['c-text-sub']} style={styles.message}>{message}</Text>
        </ScrollView>
        <DialogActions actions={[
          { label: t('close'), onPress: onClose },
          { label: t('ui_refresh_qr'), onPress: onRefresh },
        ]} />
      </View>
    </View>
  </Modal>
}

export default memo(({ visible, onClose }: Props) => {
  const t = useI18n()
  const timerRef = useRef<number | null>(null)
  const [qr, setQr] = useState<LX.Netease.LoginQr | null>(null)
  const [message, setMessage] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    if (visible) return
    setQr(null)
    setMessage('')
  }, [visible])

  useEffect(() => {
    if (!visible) return
    let canceled = false

    const clearTimer = () => {
      if (timerRef.current == null) return
      clearTimeout(timerRef.current)
      timerRef.current = null
    }

    const schedulePoll = (key: string) => {
      timerRef.current = setTimeout(() => {
        timerRef.current = null
        void checkLoginQr(key).then(result => {
          if (canceled) return
          setMessage(result.message ?? t('netease_qr_waiting'))
          if (isNeteaseQrAuthorized(result.code)) {
            setNeteaseAccountStatus({
              isLoggedIn: result.isLoggedIn,
              profile: result.profile,
            })
            closeRef.current()
            return
          }
          if (shouldContinueNeteaseQrPolling(result.code)) schedulePoll(key)
        }).catch((err: Error) => {
          if (canceled) return
          setMessage(errorText(err))
          schedulePoll(key)
        })
      }, 2000) as unknown as number
    }

    const start = async() => {
      clearTimer()
      setQr(null)
      setMessage(t('netease_qr_loading'))
      const nextQr = await createLoginQr()
      if (canceled) return
      setQr(nextQr)
      setMessage(t('netease_qr_waiting'))
      schedulePoll(nextQr.key)
    }

    void start().catch((err: Error) => {
      if (!canceled) setMessage(errorText(err))
    })

    return () => {
      canceled = true
      clearTimer()
      cancelLoginQr()
    }
  }, [t, visible, refreshKey])

  return <LoginQrPanel visible={visible} title={t('netease_login')} message={message} onClose={onClose}
    onRefresh={() => { setRefreshKey(value => value + 1) }}>
    <LoginQrCode value={qr?.qrurl ?? ''} image={qr?.qrimg} />
  </LoginQrPanel>
})

const styles = StyleSheet.create({
  mask: { flex: 1, padding: space.large, alignItems: 'center', justifyContent: 'center' },
  panel: { maxHeight: '100%', width: '100%', maxWidth: 360, borderRadius: radius.sheet, overflow: 'hidden' },
  scroll: { flexGrow: 0 },
  body: { alignItems: 'center', paddingTop: space.large, paddingHorizontal: space.panel, gap: space.gutter },
  title: { fontWeight: font.bold, textAlign: 'center' },
  qr: { width: qrSize, height: qrSize, borderRadius: radius.card, backgroundColor: '#FFFFFF', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  qrRow: { flexDirection: 'row' },
  message: { textAlign: 'center' },
})
