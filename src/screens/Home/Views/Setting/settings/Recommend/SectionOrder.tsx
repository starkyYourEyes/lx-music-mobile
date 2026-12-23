import { memo } from 'react'
import { StyleSheet, View } from 'react-native'
import Text from '@/components/ui/Text'
import { IconButton, SettingRow, font, size, space } from '@/components/ui'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import type { Message } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { moveRecommendHomeSection, normalizeRecommendHomeSectionOrder } from '@/core/netease/helpers'
import { RECOMMEND_HOME_SECTION_IDS } from '@/config/constant'
import SettingGroup from '../../components/Section'

const sectionNameKey: Record<LX.RecommendHomeSectionId, keyof Message> = {
  radarPlaylists: 'recommend_radar',
  styleSongs: 'recommend_style_songs',
  dailySongCategories: 'recommend_daily_categories',
  similarSongs: 'recommend_similar_songs',
  recommendPlaylists: 'recommend_playlists',
  charts: 'recommend_charts',
}

export function OrderRow({ title, index, count, onMove, onRemove }: { title: string, index: number, count: number, onMove: (direction: number) => void, onRemove?: () => void }) {
  const theme = useTheme()
  const t = useI18n()
  return <View style={styles.row}>
    <Text size={font.secondary} color={theme['c-text-sub']} style={styles.number}>{index + 1}</Text>
    <Text numberOfLines={1} size={font.title} color={theme['c-text']} style={styles.name}>{title}</Text>
    <IconButton icon="chevron-up" disabled={index == 0} accessibilityLabel={title + ' · ' + t('recommend_move_up')} onPress={() => { onMove(-1) }} />
    <IconButton icon="chevron-down" disabled={index == count - 1} accessibilityLabel={title + ' · ' + t('recommend_move_down')} onPress={() => { onMove(1) }} />
    {onRemove && <IconButton quiet icon="close" accessibilityLabel={title + ' · ' + t('source_sync_remove')} onPress={onRemove} />}
  </View>
}

export default memo(() => {
  const t = useI18n()
  const order = normalizeRecommendHomeSectionOrder(useSettingValue('recommend.homeSectionOrder')) as LX.RecommendHomeSectionId[]
  const move = (section: LX.RecommendHomeSectionId, direction: number) => {
    updateSetting({ 'recommend.homeSectionOrder': moveRecommendHomeSection(order, section, direction) })
  }

  return <SettingGroup title={t('setting_recommend_order')} description={t('setting_recommend_order_tip')}>
    {order.map((item, index) => <OrderRow key={item} index={index} count={order.length}
      title={t(sectionNameKey[item])} onMove={direction => { move(item, direction) }} />)}
    <SettingRow title={t('recommend_reset')} control={{
      type: 'link',
      act: true,
      onPress() {
        updateSetting({ 'recommend.homeSectionOrder': [...RECOMMEND_HOME_SECTION_IDS] })
      },
    }} />
  </SettingGroup>
})

const styles = StyleSheet.create({
  row: { height: size.action, flexDirection: 'row', alignItems: 'center', paddingLeft: space.gutter, paddingRight: space.gutter - (size.touch - size.icon) / 2 },
  number: { width: 24 },
  name: { flex: 1 },
})
