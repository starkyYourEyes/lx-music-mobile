import { memo } from 'react'
import { FlatList, StyleSheet, TouchableOpacity, View } from 'react-native'
import Text from '@/components/ui/Text'
import { SettingRow, font, size, space } from '@/components/ui'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import type { Message } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { moveRecommendHomeSection, normalizeRecommendHomeSectionOrder } from '@/core/netease/helpers'
import { RECOMMEND_HOME_SECTION_IDS } from '@/config/constant'

const sectionNameKey: Record<LX.RecommendHomeSectionId, keyof Message> = {
  radarPlaylists: 'recommend_radar',
  styleSongs: 'recommend_style_songs',
  dailySongCategories: 'recommend_daily_categories',
  similarSongs: 'recommend_similar_songs',
  recommendPlaylists: 'recommend_playlists',
  charts: 'recommend_charts',
}

export function OrderRow({ title, index, count, onMove }: { title: string, index: number, count: number, onMove: (direction: number) => void }) {
  const theme = useTheme()
  const t = useI18n()
  return <View style={[styles.row, { borderBottomColor: theme['c-divider'] }]}>
    <Text numberOfLines={1} size={font.title} color={theme['c-text']} style={styles.name}>{title}</Text>
    {([-1, 1] as const).map(direction => {
      const label = t(direction == -1 ? 'recommend_move_up' : 'recommend_move_down')
      const disabled = direction == -1 ? index == 0 : index == count - 1
      return <TouchableOpacity key={direction} style={styles.action} accessibilityRole="button" disabled={disabled}
        accessibilityState={{ disabled }} accessibilityLabel={title + ' · ' + label} onPress={() => { onMove(direction) }}>
        <Text size={font.secondary} color={theme[disabled ? 'c-text-sub' : 'c-accent']}>{label}</Text>
      </TouchableOpacity>
    })}
  </View>
}

export default memo(() => {
  const t = useI18n()
  const order = normalizeRecommendHomeSectionOrder(useSettingValue('recommend.homeSectionOrder')) as LX.RecommendHomeSectionId[]
  const move = (section: LX.RecommendHomeSectionId, direction: number) => {
    updateSetting({ 'recommend.homeSectionOrder': moveRecommendHomeSection(order, section, direction) })
  }

  return <FlatList data={order} keyExtractor={section => section}
    getItemLayout={(_, index) => ({ index, length: size.row, offset: size.row * index })}
    renderItem={({ item, index }) => <OrderRow index={index} count={order.length}
      title={t(sectionNameKey[item])} onMove={direction => { move(item, direction) }} />}
    ListFooterComponent={<SettingRow title={t('recommend_reset')} control={{
      type: 'link',
      onPress() {
        updateSetting({ 'recommend.homeSectionOrder': [...RECOMMEND_HOME_SECTION_IDS] })
      },
    }} />} />
})

const styles = StyleSheet.create({
  row: { height: size.row, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.gutter, gap: space.tiny, borderBottomWidth: StyleSheet.hairlineWidth },
  name: { flex: 1 },
  action: { minWidth: size.touch, minHeight: size.touch, justifyContent: 'center', alignItems: 'center', paddingHorizontal: space.tiny },
})
