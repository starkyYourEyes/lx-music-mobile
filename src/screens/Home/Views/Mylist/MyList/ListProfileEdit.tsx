import { forwardRef, useImperativeHandle, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { ChipBar, Cover, PillButton, Sheet, TextField, font, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { updateUserListPosition } from '@/core/list'
import { applyListProfiles, getListProfiles } from '@/core/listProfile'
import { isPortableCover, moveWithinGroup, resolveGroup } from '@/core/listProfile/helpers'
import { useI18n } from '@/lang'
import listState from '@/store/list/state'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { errorText } from '@/utils/errorText'
import { toast } from '@/utils/tools'

const coverSize = 76
const report = (error: any) => { toast(errorText(error)) }

interface Props {
  list: LX.List.UserListInfo
  initial: LX.List.UserListProfile
  onClose: () => void
}

function ProfileSheet({ list, initial, onClose }: Props) {
  const t = useI18n()
  const theme = useTheme()
  const customOrder = useSettingValue('list.librarySort') == 'custom'
  const [profile, setProfile] = useState(initial)
  const [busy, setBusy] = useState(false)
  const cover = profile.coverUrl ?? ''

  /** With an offset the playlist also moves among the others of its group, and the panel stays for the next step. */
  const save = async(offset?: number) => {
    if (busy) return
    if (!listState.userList.some(item => item.id == list.id)) { toast(t('phase1_queue_changed')); return }
    if (!isPortableCover(cover)) { toast(t('phase1_cover_invalid')); return }
    setBusy(true)
    try {
      await applyListProfiles({ [list.id]: profile })
      if (offset == null) onClose()
      else await updateUserListPosition(0, moveWithinGroup(listState.userList, await getListProfiles(), list.id, offset))
    } catch (error) { report(error) } finally { setBusy(false) }
  }

  return <Sheet form title={t('phase1_profile_edit')} onClose={onClose}
    header={<Text numberOfLines={1} size={font.secondary} color={theme['c-text-sub']} style={styles.name}>{list.name}</Text>}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
      <View style={styles.cover}>
        <Cover uri={cover && isPortableCover(cover) ? cover : undefined} size={coverSize} />
        <View style={styles.grow}>
          <TextField label={t('phase1_cover_url')} value={cover} maxLength={2048} inputMode="url" autoCorrect={false}
            onChangeText={coverUrl => { setProfile({ ...profile, coverUrl: coverUrl.trim() }) }} />
        </View>
      </View>
      <TextField label={t('phase1_description')} value={profile.description ?? ''} multiline maxLength={4000}
        onChangeText={description => { setProfile({ ...profile, description }) }} />
      <View>
        <Text size={font.secondary} color={theme['c-text-sub']}>{t('phase1_group')}</Text>
        <ChipBar wrap raised value={profile.group ?? 'mine'} onChange={group => { if (group) setProfile({ ...profile, group: group as LX.List.UserListGroup }) }}
          items={[{ id: 'mine', label: t('phase1_group_mine') }, { id: 'external', label: t('phase1_group_external') }]} />
      </View>
      {customOrder && <View style={styles.move}>
        <PillButton icon="chevron-up" label={t('phase1_move_up')} disabled={busy} onPress={() => { void save(-1) }} />
        <PillButton icon="chevron-down" label={t('phase1_move_down')} disabled={busy} onPress={() => { void save(1) }} />
      </View>}
    </ScrollView>
    <View style={styles.footer}>
      <PillButton label={t('cancel')} onPress={onClose} />
      <PillButton primary label={t('metadata_edit_modal_confirm')} disabled={busy} onPress={() => { void save() }} />
    </View>
  </Sheet>
}

export interface ListProfileEditType { show: (list: LX.List.UserListInfo) => void }

export default forwardRef<ListProfileEditType, {}>((_, ref) => {
  const [target, setTarget] = useState<Pick<Props, 'list' | 'initial'> | null>(null)
  useImperativeHandle(ref, () => ({
    show(list) {
      void getListProfiles().then(profiles => {
        setTarget({ list, initial: { ...profiles[list.id], group: resolveGroup(list, profiles[list.id]) } })
      }).catch(report)
    },
  }), [])
  return target && <ProfileSheet {...target} onClose={() => { setTarget(null) }} />
})

const styles = StyleSheet.create({
  name: { paddingHorizontal: space.gutter },
  body: { padding: space.gutter, gap: space.gutter },
  cover: { flexDirection: 'row', alignItems: 'flex-end', gap: space.medium },
  grow: { flex: 1 },
  move: { flexDirection: 'row', flexWrap: 'wrap', gap: space.small },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', gap: space.small, paddingHorizontal: space.gutter, paddingVertical: space.medium },
})
