import { useEffect, useMemo, useRef } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import Dialog, { type DialogType } from '@/components/common/Dialog'
import DialogActions from '@/components/common/DialogActions'
import Text from '@/components/ui/Text'
import { font, radius, space } from '@/components/ui/tokens'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { useVersionDownloadProgressUpdated, useVersionInfo, useVersionInfoIgnoreVersionUpdated } from '@/store/version/hook'
import { checkUpdate, downloadUpdate, installUpdate, setIgnoreVersion } from '@/core/version'
import { getChangelogSections, getVersionDialogView, type VersionActionId } from '@/core/versionPolicy'
import { sizeFormate } from '@/utils'

const PROGRESS_HEIGHT = 4

export default function VersionDialog({ dismiss, onClosed }: { dismiss: () => boolean, onClosed: () => void }) {
  const dialog = useRef<DialogType>(null)
  const t = useI18n()
  const theme = useTheme()
  const info = useVersionInfo()
  const progress = useVersionDownloadProgressUpdated()
  const ignoreVersion = useVersionInfoIgnoreVersionUpdated()
  const view = getVersionDialogView(info, ignoreVersion)
  const newVersion = info.newVersion
  const sections = useMemo(() => newVersion ? getChangelogSections(info.version, newVersion) : [], [info.version, newVersion])

  useEffect(() => {
    dialog.current?.setVisible(true)
  }, [])

  const close = () => { dialog.current?.setVisible(false) }
  const handlers: Record<VersionActionId, () => void> = {
    ignore() {
      if (newVersion) setIgnoreVersion(newVersion.version)
      close()
    },
    unignore() { setIgnoreVersion(null) },
    later: close,
    close,
    background: close,
    update() { void downloadUpdate() },
    retry_download() { void downloadUpdate() },
    downloading() {},
    install() { void installUpdate() },
    retry_check() { void checkUpdate(true) },
  }
  const percent = progress.total ? Math.min(100, progress.current / progress.total * 100) : 0

  return <Dialog ref={dialog} title={t(view.title)} closeBtn={false} onHide={() => {
    dismiss()
    onClosed()
  }}>
    <View style={styles.body}>
      {view.showChangelog && newVersion
        ? <View style={styles.versionBlock}>
            <View style={styles.versionLine}>
              <Text size={font.title} style={styles.bold}>{info.version} → </Text>
              <Text size={font.title} style={styles.bold} color={theme['c-accent']}>{newVersion.version}</Text>
            </View>
            {info.apkSize == null
              ? null
              : <Text size={font.secondary} color={theme['c-text-sub']}>{t('version_label_size', { size: sizeFormate(info.apkSize) })}</Text>}
          </View>
        : null}
      {view.tip ? <Text size={font.secondary} color={theme['c-text-sub']} style={styles.tip}>{t(view.tip)}</Text> : null}
      {view.showChangelog && sections.length
        ? <ScrollView style={styles.changelog}>
            {sections.map(section => <View key={section.version} style={styles.section}>
              <Text size={font.secondary} style={styles.bold} color={theme['c-text-sub']}>{section.version}</Text>
              <Text size={font.title} selectable>{section.desc}</Text>
            </View>)}
          </ScrollView>
        : null}
      {view.showProgress
        ? <View style={styles.progressRow}>
            <View style={[styles.track, { backgroundColor: theme['c-surface-2'] }]}>
              <View style={[styles.fill, { width: `${percent}%`, backgroundColor: theme['c-accent'] }]} />
            </View>
            <Text size={font.caption} color={theme['c-text-sub']}>{sizeFormate(progress.current)} / {sizeFormate(progress.total)}</Text>
          </View>
        : null}
    </View>
    <DialogActions actions={view.actions.map(action => ({
      label: t(action.label),
      primary: action.primary,
      disabled: action.disabled,
      onPress: handlers[action.id],
    }))} />
  </Dialog>
}

const styles = StyleSheet.create({
  body: { flexShrink: 1, margin: space.gutter, gap: space.medium },
  versionBlock: { gap: space.tiny },
  versionLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline' },
  bold: { fontWeight: font.bold },
  tip: { lineHeight: 18 },
  changelog: { flexGrow: 0 },
  section: { marginBottom: space.medium, gap: space.tiny },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: space.small },
  track: { flex: 1, height: PROGRESS_HEIGHT, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: PROGRESS_HEIGHT, borderRadius: radius.pill },
})
