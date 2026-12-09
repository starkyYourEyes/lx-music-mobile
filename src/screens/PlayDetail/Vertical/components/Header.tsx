import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { pop } from '@/navigation'
import PartyLauncher from '@/components/party/PartyLauncher'
import { font, IconButton, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { LIST_IDS, NAV_SHEAR_NATIVE_IDS } from '@/config/constant'
import { useI18n } from '@/lang'
import { useMyList } from '@/store/list/hook'
import listState from '@/store/list/state'
import { getTempListName } from '../tempListName'
import { usePlayMusicInfo } from '@/store/player/hook'
import MoreBtn from '../Player/components/MoreBtn'

export default function Header({ componentId }: { componentId: string }) {
  const t = useI18n()
  const lists = useMyList()
  const { listId, isTempPlay } = usePlayMusicInfo()
  const tempId = listId == LIST_IDS.TEMP ? listState.tempListMeta.id : null
  const [temp, setTemp] = useState<{ id: string, name: string }>()
  useEffect(() => {
    if (!tempId) return
    let active = true
    void getTempListName(tempId, t).catch(() => t('list_name_temp')).then(name => {
      if (active) setTemp({ id: tempId, name })
    })
    return () => { active = false }
  }, [tempId, t])
  let name = lists.find(list => list.id == listId)?.name
  if (listId == LIST_IDS.TEMP) name = temp && temp.id == tempId ? temp.name : t('list_name_temp')
  else if (listId == LIST_IDS.DOWNLOAD) name = t('player_download_list')
  else if (isTempPlay && !name) name = t('phase1_queue_later')

  return <View style={styles.header} nativeID={NAV_SHEAR_NATIVE_IDS.playDetail_header}>
    <View style={styles.down}><IconButton icon="chevron-right" accessibilityLabel={t('player_collapse')} onPress={() => { void pop(componentId) }} /></View>
    <Text size={font.secondary} numberOfLines={1} style={styles.title}>{name ? t('player_now_from', { name }) : t('phase1_queue_current')}</Text>
    <PartyLauncher buttonSize={size.touch} iconSize={size.icon} />
    <MoreBtn />
  </View>
}

const styles = StyleSheet.create({
  header: { height: size.header, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.small },
  down: { transform: [{ rotate: '90deg' }] },
  title: { flex: 1, textAlign: 'center', fontWeight: font.bold },
})
