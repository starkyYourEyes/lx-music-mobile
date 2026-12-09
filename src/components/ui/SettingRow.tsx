import { StyleSheet, Switch, TouchableOpacity, View } from 'react-native'
import Text from './Text'
import { Icon } from '@/components/common/Icon'
import { useTheme } from '@/store/theme/hook'
import { ActionSheet } from './ActionSheet'
import { font, radius, size, space } from './tokens'

interface Choice {
  value: string
  options: Array<{ id: string, label: string }>
  onChange: (id: string) => void
}

interface Props {
  title: string
  description?: string
  control: { type: 'switch', value: boolean, onChange: (value: boolean) => void }
  | ({ type: 'segmented' | 'select' } & Choice)
  | { type: 'link', onPress: () => void, detail?: string }
}

export function SettingRow({ title, description, control }: Props) {
  const theme = useTheme()
  const style = [styles.row, { borderBottomColor: theme['c-divider'] }]
  const label = <View style={styles.copy}>
    <Text size={font.title} color={theme['c-text']}>{title}</Text>
    {description ? <Text size={font.secondary} color={theme['c-text-sub']}>{description}</Text> : null}
  </View>
  if (control.type === 'segmented') {
    return <View style={style}>
      {label}
      <View style={styles.segments}>
        {control.options.map(option => {
          const selected = control.value === option.id
          return <TouchableOpacity key={option.id} accessibilityRole="radio" accessibilityState={{ checked: selected }}
            accessibilityLabel={title + ' · ' + option.label} onPress={() => { control.onChange(option.id) }}
            style={[styles.segment, { backgroundColor: theme[selected ? 'c-accent' : 'c-surface-2'] }]}>
            <Text size={font.secondary} color={theme[selected ? 'c-on-accent' : 'c-text']}>{option.label}</Text>
          </TouchableOpacity>
        })}
      </View>
    </View>
  }
  if (control.type === 'switch') {
    return <TouchableOpacity style={[style, styles.inline]} accessibilityRole="switch" accessibilityState={{ checked: control.value }}
      accessibilityLabel={title} accessibilityHint={description} onPress={() => { control.onChange(!control.value) }}>
      {label}
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
        <Switch value={control.value} trackColor={{ false: theme['c-surface-2'], true: theme['c-accent'] }}
          thumbColor={theme[control.value ? 'c-on-accent' : 'c-text-sub']} />
      </View>
    </TouchableOpacity>
  }
  const detail = control.type === 'link' ? control.detail : control.options.find(option => option.id === control.value)?.label
  const onPress = () => {
    if (control.type === 'link') {
      control.onPress()
      return
    }
    void ActionSheet.show({
      header: { title, subtitle: description },
      items: control.options.map(option => ({ ...option, icon: option.id === control.value ? 'checkbox-marked' : 'checkbox-blank-outline' })),
      onSelect: control.onChange,
    })
  }
  return <TouchableOpacity style={[style, styles.inline]} accessibilityRole="button" accessibilityLabel={[title, detail].filter(Boolean).join(' · ')}
    accessibilityHint={description} onPress={onPress}>
    {label}
    {detail ? <Text numberOfLines={1} size={font.secondary} color={theme['c-text-sub']} style={styles.detail}>{detail}</Text> : null}
    <Icon name="chevron-right" rawSize={size.iconSmall} color={theme['c-text-sub']} />
  </TouchableOpacity>
}

const styles = StyleSheet.create({
  row: { minHeight: size.row, justifyContent: 'center', paddingVertical: space.medium, paddingHorizontal: space.gutter, gap: space.small, borderBottomWidth: StyleSheet.hairlineWidth },
  inline: { flexDirection: 'row', alignItems: 'center' },
  copy: { flexGrow: 1, flexShrink: 1 },
  detail: { maxWidth: '40%' },
  segments: { flexDirection: 'row', flexWrap: 'wrap', gap: space.tiny },
  segment: { minWidth: size.touch, minHeight: size.touch, paddingHorizontal: space.medium, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
})
