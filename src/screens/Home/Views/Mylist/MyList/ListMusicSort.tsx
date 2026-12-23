import { forwardRef, useImperativeHandle, useState } from 'react'
import { InteractionManager, StyleSheet, View } from 'react-native'
import { ChipBar, PillButton, Sheet, font, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { getListMusics, setFetchingListStatus, updateListMusicPosition } from '@/core/list'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { sortListMusicInfo } from './utils'

const fields = ['name', 'singer', 'album', 'time', 'source'] as const
const orders = ['up', 'down', 'random'] as const
type Field = typeof fields[number]
type Order = typeof orders[number]

const sort = async(id: string, order: Order, field: Field) => {
  const list = [...await getListMusics(id)]
  setFetchingListStatus(id, true)
  requestAnimationFrame(() => {
    void InteractionManager.runAfterInteractions(() => {
      const sorted = sortListMusicInfo(list, order, field, global.i18n.locale)
      void updateListMusicPosition(id, 0, sorted.map(m => m.id))
      setFetchingListStatus(id, false)
    })
  })
}

function SortSheet({ info, onClose }: { info: LX.List.MyListInfo, onClose: () => void }) {
  const t = useI18n()
  const theme = useTheme()
  const [field, setField] = useState<Field>('name')
  const [order, setOrder] = useState<Order>('up')
  const heading = (label: string) => <Text size={font.secondary} color={theme['c-text-sub']}>{label}</Text>
  return <Sheet title={t('list_sort')} onClose={onClose}
    header={<Text numberOfLines={1} size={font.secondary} color={theme['c-text-sub']} style={styles.name}>{info.name}</Text>}>
    <View style={styles.body}>
      <View>
        {heading(t('list_sort_modal_by_type'))}
        <ChipBar wrap raised value={order} onChange={id => { if (id) setOrder(id as Order) }}
          items={orders.map(id => ({ id, label: t(`list_sort_modal_by_${id}`) }))} />
      </View>
      {/* Chance needs no field to go by. */}
      <View style={order == 'random' && styles.idle} pointerEvents={order == 'random' ? 'none' : 'auto'}
        importantForAccessibility={order == 'random' ? 'no-hide-descendants' : 'auto'}>
        {heading(t('list_sort_modal_by_field'))}
        <ChipBar wrap raised value={field} onChange={id => { if (id) setField(id as Field) }}
          items={fields.map(id => ({ id, label: t(`list_sort_modal_by_${id}`) }))} />
      </View>
      <PillButton primary label={t('list_sort')} onPress={() => {
        onClose()
        void sort(info.id, order, field)
      }} />
    </View>
  </Sheet>
}

export interface ListMusicSortType {
  show: (listInfo: LX.List.MyListInfo) => void
}

export default forwardRef<ListMusicSortType, {}>((props, ref) => {
  const [info, setInfo] = useState<LX.List.MyListInfo | null>(null)
  useImperativeHandle(ref, () => ({ show: setInfo }), [])
  return info && <SortSheet info={info} onClose={() => { setInfo(null) }} />
})

const styles = StyleSheet.create({
  name: { paddingHorizontal: space.gutter },
  body: { padding: space.gutter, gap: space.gutter },
  idle: { opacity: 0.4 },
})
