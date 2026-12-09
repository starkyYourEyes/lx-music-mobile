import { useState, useRef, useCallback, useMemo, forwardRef, useImperativeHandle } from 'react'
import { Animated, View, TouchableOpacity, StyleSheet } from 'react-native'

import Text from '@/components/common/Text'
import Button from '@/components/common/Button'
import UiText from '@/components/ui/Text'
import { font, size, space } from '@/components/ui/tokens'
import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'
import { BorderWidths } from '@/theme'
import { scaleSizeH } from '@/utils/pixelRatio'

export type SelectMode = 'single' | 'range'

export const MULTI_SELECT_BAR_HEIGHT = scaleSizeH(40)

export interface MultipleModeBarProps {
  searchResults?: boolean
  onSwitchMode: (mode: SelectMode) => void
  onSelectAll: (isAll: boolean) => void
  onExitSelectMode: () => void
}
export interface MultipleModeBarType {
  show: () => void
  setIsSelectAll: (isAll: boolean) => void
  setSwitchMode: (mode: SelectMode) => void
  exitSelectMode: () => void
}

export default forwardRef<MultipleModeBarType, MultipleModeBarProps>(({ onSelectAll, onSwitchMode, onExitSelectMode, searchResults }, ref) => {
  // const isGetDetailFailedRef = useRef(false)
  const [visible, setVisible] = useState(false)
  const [animatePlayed, setAnimatPlayed] = useState(true)
  const animFade = useRef(new Animated.Value(0)).current
  const animTranslateY = useRef(new Animated.Value(0)).current
  const [selectMode, setSelectMode] = useState<SelectMode>('single')
  const [isSelectAll, setIsSelectAll] = useState(false)
  const theme = useTheme()

  useImperativeHandle(ref, () => ({
    show() {
      handleShow()
    },
    setIsSelectAll(isAll) {
      setIsSelectAll(isAll)
    },
    setSwitchMode(mode: SelectMode) {
      setSelectMode(mode)
    },
    exitSelectMode() {
      handleHide()
    },
  }))

  const handleShow = useCallback(() => {
    // console.log('show List')
    setVisible(true)
    setAnimatPlayed(false)
    requestAnimationFrame(() => {
      animTranslateY.setValue(20)

      Animated.parallel([
        Animated.timing(animFade, {
          toValue: 0.92,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(animTranslateY, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start(() => {
        setAnimatPlayed(true)
      })
    })
  }, [animFade, animTranslateY])

  const handleHide = useCallback(() => {
    setAnimatPlayed(false)
    Animated.parallel([
      Animated.timing(animFade, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(animTranslateY, {
        toValue: 20,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(finished => {
      if (!finished) return
      setVisible(false)
      setAnimatPlayed(true)
    })
  }, [animFade, animTranslateY])


  const animaStyle = useMemo(() => ({
    ...(searchResults ? { ...searchStyles.bar, backgroundColor: theme['c-surface-1'] } : { ...styles.container, height: MULTI_SELECT_BAR_HEIGHT }),
    // backgroundColor: theme['c-content-background'],
    borderBottomColor: theme['c-border-background'],
    opacity: animFade, // Bind opacity to animated value
    transform: [
      { translateY: animTranslateY },
    ],
  }), [animFade, animTranslateY, searchResults, theme])

  const handleSelectAll = useCallback(() => {
    const selectAll = !isSelectAll
    setIsSelectAll(selectAll)
    onSelectAll(selectAll)
  }, [isSelectAll, onSelectAll])

  const component = useMemo(() => {
    const button = searchResults ? searchStyles.button : styles.btn
    const label = (text: string) => searchResults
      ? <UiText style={searchStyles.label} size={font.secondary} color={theme['c-text']}>{text}</UiText>
      : <Text color={theme['c-button-font']}>{text}</Text>
    return (
      <Animated.View style={animaStyle}>
        <View style={searchResults ? searchStyles.modes : styles.switchBtn}>
          <Button accessibilityState={{ selected: selectMode == 'single' }} onPress={() => { onSwitchMode('single') }} style={[button, { backgroundColor: selectMode == 'single' ? theme['c-button-background'] : 'rgba(0,0,0,0)' }]}>
            {label(global.i18n.t('list_select_single'))}
          </Button>
          <Button accessibilityState={{ selected: selectMode == 'range' }} onPress={() => { onSwitchMode('range') }} style={[button, { backgroundColor: selectMode == 'range' ? theme['c-button-background'] : 'rgba(0,0,0,0)' }]}>
            {label(global.i18n.t('list_select_range'))}
          </Button>
        </View>
        <TouchableOpacity accessibilityRole="button" onPress={handleSelectAll} style={button}>
          {label(global.i18n.t(isSelectAll ? 'list_select_unall' : 'list_select_all'))}
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" onPress={onExitSelectMode} style={button}>
          {label(global.i18n.t('list_select_cancel'))}
        </TouchableOpacity>
      </Animated.View>
    )
  }, [animaStyle, selectMode, theme, handleSelectAll, isSelectAll, onExitSelectMode, onSwitchMode, searchResults])

  return !visible && animatePlayed ? null : component
})

const searchStyles = StyleSheet.create({
  bar: { flexDirection: 'row', flexShrink: 0, borderBottomWidth: StyleSheet.hairlineWidth },
  modes: { flex: 2, flexDirection: 'row' },
  button: { flex: 1, minWidth: size.touch, minHeight: size.touch, paddingHorizontal: space.tiny, paddingVertical: space.tiny, alignItems: 'center', justifyContent: 'center' },
  label: { textAlign: 'center' },
})

const styles = createStyle({
  container: {
    flex: 1,
    position: 'absolute',
    left: 0,
    bottom: 0,
    width: '100%',
    // height: 40,
    flexDirection: 'row',
    borderBottomWidth: BorderWidths.normal,
  },
  switchBtn: {
    flexDirection: 'row',
    flex: 1,
  },
  btn: {
    // flex: 1,
    paddingLeft: 18,
    paddingRight: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
