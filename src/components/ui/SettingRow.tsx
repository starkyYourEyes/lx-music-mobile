import type { ReactNode } from 'react'
import { Pressable, StyleSheet, TouchableOpacity, View } from 'react-native'
import Text from './Text'
import { Icon } from '@/components/common/Icon'
import { useTheme } from '@/store/theme/hook'
import { ActionSheet } from './ActionSheet'
import { SegmentedRow } from './SegmentedRow'
import { ToggleSwitch } from './ToggleSwitch'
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
  | ({ type: 'segmented' } & Choice<T>)
  | ({ type: 'select', detailLines?: 1 | 2 } & Choice<T>)
  | { type: 'custom', content: ReactNode, detail?: string }
  /** `act`: the row does something here instead of opening a page. */
  | { type: 'link', onPress: () => void, detail?: string, act?: boolean }
  | { type: 'button', label: string, onPress: () => void }
}

export function SettingRow<T extends string = string>({ title, description, control, disabled = false }: Props<T>) {
  const theme = useTheme()
  if (control.type === 'segmented') {
    return <SegmentedRow title={title} description={description} disabled={disabled} options={control.options} value={control.value}
      onSelect={id => { if (id !== control.value || control.allowReselect) control.onChange(id as T) }} />
  }
  const style = [styles.row, disabled && styles.disabled]
  const isSwitch = control.type === 'switch'
  const textAccessibility = isSwitch ? { accessible: false, importantForAccessibility: 'no' as const } : {}
  const titleText = <Text {...textAccessibility} style={styles.title} size={font.title} color={theme['c-text']}>{title}</Text>
  const label = <View style={control.type === 'custom' ? undefined : styles.copy}>
    {isSwitch && control.help ? <View style={styles.inline}>{titleText}{control.help}</View> : titleText}
    {description ? <Text {...textAccessibility} size={font.secondary} color={theme['c-text-sub']}>{description}</Text> : null}
  </View>
  if (control.type === 'custom') {
    const heading = control.detail
      ? <View style={[styles.inline, styles.heading]}><View style={styles.copy}>{label}</View><Text size={font.secondary} color={theme['c-text-sub']}>{control.detail}</Text></View>
      : label
    return <View style={style}>{heading}{control.content}</View>
  }
  if (control.type === 'switch') {
    return <Pressable style={({ pressed }) => [style, styles.inline, styles.switchRow, pressed && styles.pressed]} disabled={disabled}
      accessible={false} focusable={false} importantForAccessibility="no" onPress={() => { control.onChange(!control.value) }}>
      {label}
      <ToggleSwitch accessibilityLabel={title} accessibilityHint={description} accessibilityState={{ checked: control.value, disabled }}
        disabled={disabled} value={control.value} onValueChange={control.onChange} />
    </Pressable>
  }
  if (control.type === 'button') {
    return <View style={[style, styles.inline, styles.linkRow]}>
      {label}
      <TouchableOpacity style={styles.button} accessibilityRole="button" accessibilityLabel={title + ' · ' + control.label} accessibilityState={{ disabled }} disabled={disabled} onPress={control.onPress}>
        <View style={[styles.pill, { backgroundColor: theme['c-surface-2'] }]}><Text size={font.secondary} color={theme['c-text']} style={styles.medium}>{control.label}</Text></View>
      </TouchableOpacity>
    </View>
  }
  const selection = control.type === 'select' ? control.options.find(option => option.id === control.value) : undefined
  const detail = control.type === 'link' ? control.detail : selection?.label
  const detailLines = control.type === 'select' ? control.detailLines ?? 1 : 1
  const onPress = () => {
    if (control.type === 'link') {
      control.onPress()
      return
    }
    void ActionSheet.show({
      header: { title, subtitle: description },
      items: control.options.map(option => ({ ...option, selected: option.id === control.value })),
      onSelect: id => {
        const option = control.options.find(option => option.id === id)
        if (option && (id !== control.value || control.allowReselect)) control.onChange(option.id)
      },
    })
  }
  return <TouchableOpacity style={[style, styles.inline, styles.linkRow]} accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled }} accessibilityLabel={[title, detail].filter(Boolean).join(' · ')}
    accessibilityHint={description} onPress={onPress}>
    {label}
    {detail ? <Text numberOfLines={detailLines} ellipsizeMode={detailLines > 1 ? 'tail' : selection?.ellipsizeMode} size={font.secondary} color={theme['c-text-sub']} style={styles.detail}>{detail}</Text> : null}
    {control.type === 'link' && control.act ? null : <Icon name="chevron-right" rawSize={size.iconSmall} color={theme['c-text-sub']} />}
  </TouchableOpacity>
}

const styles = StyleSheet.create({
  row: { minHeight: size.setting, justifyContent: 'center', paddingVertical: space.medium - 2, paddingHorizontal: space.gutter, gap: space.tiny },
  inline: { flexDirection: 'row', alignItems: 'center' },
  switchRow: { paddingVertical: space.small, gap: space.medium },
  linkRow: { gap: space.small },
  pressed: { opacity: 0.75 },
  title: { flexShrink: 1 },
  disabled: { opacity: 0.5 },
  copy: { flex: 1, minWidth: 0 },
  heading: { gap: space.medium },
  button: { minHeight: size.touch, minWidth: size.touch, justifyContent: 'center' },
  pill: { minHeight: size.chip, paddingHorizontal: space.gutter, borderRadius: radius.pill, justifyContent: 'center' },
  medium: { fontWeight: font.medium },
  detail: { maxWidth: '40%', textAlign: 'right' },
})
