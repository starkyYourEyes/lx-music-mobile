import { memo, useState } from 'react'
import { FlatList, StyleSheet, TouchableOpacity, View } from 'react-native'

import { EmptyState, IconButton, SettingRow, Sheet, font, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { getSyncHostHistory, removeSyncHostHistory, setSyncHost } from '@/plugins/sync/data'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'

type SyncHistoryItem = Awaited<ReturnType<typeof getSyncHostHistory>>[number]

export default memo(({ setHost }: {
  setHost: (host: string) => void
}) => {
  const t = useI18n()
  const isEnableSync = useSettingValue('sync.enable')
  const [list, setList] = useState<SyncHistoryItem[] | null>(null)

  const open = () => {
    void getSyncHostHistory().then(history => { setList([...history]) })
  }
  const select = (item: SyncHistoryItem) => {
    setList(null)
    setHost(item)
    void setSyncHost(item)
  }
  const remove = (index: number) => {
    void removeSyncHostHistory(index)
    setList(previous => previous?.filter((_, i) => i != index) ?? null)
  }

  return (
    <>
      <SettingRow disabled={isEnableSync} title={t('setting_sync_history')} control={{ type: 'link', onPress: open }} />
      {list && <Sheet title={t('setting_sync_history_title')} onClose={() => { setList(null) }}>
        <FlatList style={styles.list} data={list} keyExtractor={item => item}
          getItemLayout={(_, index) => ({ index, length: size.action, offset: size.action * index })}
          renderItem={({ item, index }) => <View style={styles.item}>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel={item} style={styles.name} onPress={() => { select(item) }}>
              <Text size={font.title} numberOfLines={1}>{item}</Text>
            </TouchableOpacity>
            <IconButton quiet icon="close" accessibilityLabel={t('list_remove') + ' · ' + item} onPress={() => { remove(index) }} />
          </View>}
          ListEmptyComponent={<EmptyState icon="sync" title={t('setting_sync_history_empty')} />} />
      </Sheet>}
    </>
  )
})

const styles = StyleSheet.create({
  list: { flexGrow: 0, marginBottom: space.medium },
  item: { height: size.action, flexDirection: 'row', alignItems: 'center', paddingRight: space.gutter - (size.touch - size.icon) / 2 },
  name: { flex: 1, height: size.action, justifyContent: 'center', paddingHorizontal: space.gutter },
})
