import type { ReactNode } from 'react'
import { Platform, Pressable, StyleSheet, Switch, TouchableOpacity, View } from 'react-native'
import Text from './Text'
import { Icon } from '@/components/common/Icon'
import { useTheme } from '@/store/theme/hook'
import { ActionSheet } from './ActionSheet'
import { font, radius, size, space } from './tokens'

interface Choice<T extends string> {
  value: T
  allowReselect?: boolean
  options: ReadonlyArray<{ id: T, label: string, ellipsizeMode?: 'middle' }>
  onChange: (id: T) => void
}

interface Props<T extends string> {
  disabled?: boolean
  title: string
  description?: string
  control: { type: 'switch', value: boolean, onChange: (value: boolean) => void, help?: ReactNode }
  | ({ type: 'segmented' | 'select' } & Choice<T>)
  | { type: 'custom', content: ReactNode }
  | { type: 'link', onPress: () => void, detail?: string }
}

export function SettingRow<T extends string = string>({ title, description, control, disabled = false }: Props<T>) {
  const theme = useTheme()
  const style = [styles.row, disabled && styles.disabled, { borderBottomColor: theme['c-divider'] }]
  const isSwitch = control.type === 'switch'
  const textAccessibility = isSwitch ? { accessible: false, importantForAccessibility: 'no' as const } : {}
  const titleText = <Text {...textAccessibility} style={styles.title} size={font.title} color={theme['c-text']}>{title}</Text>
  const label = <View style={control.type === 'custom' ? undefined : control.type === 'segmented' ? styles.segmentLabel : styles.copy}>
    {isSwitch && control.help ? <View style={styles.inline}>{titleText}{control.help}</View> : titleText}
    {description ? <Text {...textAccessibility} size={font.secondary} color={theme['c-text-sub']}>{description}</Text> : null}
  </View>
  if (control.type === 'custom') {
    return <View style={style}>{label}{control.content}</View>
  }
  if (control.type === 'segmented') {
    return <View style={[style, styles.segmented]}>
      {label}
      <View style={styles.segments}>
        {control.options.map(option => {
          const selected = control.value === option.id
          return <TouchableOpacity key={option.id} accessibilityRole="radio" disabled={disabled} accessibilityState={{ checked: selected, disabled }}
            accessibilityLabel={title + ' · ' + option.label} onPress={() => { if (!selected || control.allowReselect) control.onChange(option.id) }}
            style={[styles.segment, { backgroundColor: theme[selected ? 'c-accent' : 'c-surface-2'] }]}>
            <Text size={font.secondary} color={theme[selected ? 'c-on-accent' : 'c-text']}>{option.label}</Text>
          </TouchableOpacity>
        })}
      </View>
    </View>
  }
  if (control.type === 'switch') {
    // The default iOS thumb is white and keeps its native shadow while untinted.
    const whiteThumb = Platform.OS === 'ios' ? undefined : '#FFFFFF'
    return <Pressable style={({ pressed }) => [style, styles.inline, styles.switchRow, pressed && styles.pressed]} disabled={disabled}
      accessible={false} focusable={false} importantForAccessibility="no" onPress={() => { control.onChange(!control.value) }}>
      {label}
      <Switch accessibilityLabel={title} accessibilityHint={description} accessibilityState={{ checked: control.value, disabled }}
        disabled={disabled} value={control.value} onValueChange={control.onChange}
        trackColor={{ false: theme['c-surface-2'], true: theme['c-accent'] }} ios_backgroundColor={theme['c-surface-2']}
        thumbColor={!control.value && theme.isDark ? '#B3B3B3' : whiteThumb} />
    </Pressable>
  }
  const selection = control.type === 'select' ? control.options.find(option => option.id === control.value) : undefined
  const detail = control.type === 'link' ? control.detail : selection?.label
  const onPress = () => {
    if (control.type === 'link') {
      control.onPress()
      return
    }
    void ActionSheet.show({
      header: { title, subtitle: description },
      items: control.options.map(option => ({ ...option, icon: option.id === control.value ? 'checkbox-marked' : 'checkbox-blank-outline' })),
      onSelect: id => {
        const option = control.options.find(option => option.id === id)
        if (option && (id !== control.value || control.allowReselect)) control.onChange(option.id)
      },
    })
  }
  return <TouchableOpacity style={[style, styles.inline]} accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled }} accessibilityLabel={[title, detail].filter(Boolean).join(' · ')}
    accessibilityHint={description} onPress={onPress}>
    {label}
    {detail ? <Text numberOfLines={1} ellipsizeMode={selection?.ellipsizeMode} size={font.secondary} color={theme['c-text-sub']} style={styles.detail}>{detail}</Text> : null}
    <Icon name="chevron-right" rawSize={size.iconSmall} color={theme['c-text-sub']} />
  </TouchableOpacity>
}

const styles = StyleSheet.create({
  row: { minHeight: size.row, justifyContent: 'center', paddingVertical: space.medium, paddingHorizontal: space.gutter, gap: space.small, borderBottomWidth: StyleSheet.hairlineWidth },
  inline: { flexDirection: 'row', alignItems: 'center' },
  switchRow: { paddingVertical: space.small },
  pressed: { opacity: 0.75 },
  title: { flexShrink: 1 },
  disabled: { opacity: 0.5 },
  copy: { flex: 1, minWidth: 0 },
  detail: { maxWidth: '40%' },
  segmented: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' },
  segmentLabel: { flexBasis: 120, flexGrow: 1, flexShrink: 1 },
  segments: { flexShrink: 1, maxWidth: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: space.tiny },
  segment: { maxWidth: '100%', minWidth: size.touch, minHeight: size.touch, paddingHorizontal: space.medium, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
})
