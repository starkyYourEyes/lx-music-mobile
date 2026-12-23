import { FlatList, StyleSheet, View } from 'react-native'
import { ChipBar, EmptyState, Sheet, Skeleton, font, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'

export interface CategoryGroup {
  name: string
  tags: Array<{ id: string, label: string }>
}

interface Props {
  groups: CategoryGroup[]
  value: string
  status: 'loading' | 'ready' | 'error'
  onSelect: (id: string) => void
  onRetry: () => void
  onClose: () => void
}

/** Every category of the platform at a glance, group by group. */
export default function CategorySheet({ groups, value, status, onSelect, onRetry, onClose }: Props) {
  const t = useI18n()
  const theme = useTheme()
  return <Sheet height={0.72} onClose={onClose} title={t('ui_all_categories')}>
    <FlatList data={groups} keyExtractor={(group, index) => index + group.name} initialNumToRender={3} windowSize={5} contentContainerStyle={styles.list}
      renderItem={({ item }) => <View style={styles.group}>
        {item.name ? <Text size={font.secondary} color={theme['c-text-sub']} style={styles.heading}>{item.name}</Text> : null}
        <ChipBar wrap raised items={item.tags} value={value} onChange={id => { onSelect(id ?? value) }} />
      </View>}
      ListFooterComponent={status == 'error' ? <EmptyState icon="warning" title={t('ui_load_failed')} action={{ label: t('ui_retry'), onPress: onRetry }} />
        : status == 'loading' ? <Skeleton variant="row" /> : null} />
  </Sheet>
}

const styles = StyleSheet.create({
  list: { paddingBottom: space.large },
  group: { paddingHorizontal: space.gutter, paddingBottom: space.medium },
  heading: { paddingVertical: space.tiny, fontWeight: font.medium },
})
