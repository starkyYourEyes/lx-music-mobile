import { useState, useRef, useCallback, useMemo, forwardRef, useImperativeHandle } from 'react'
import { Animated, View, TouchableOpacity } from 'react-native'

import Text from '@/components/common/Text'
import Button from '@/components/common/Button'
import { SelectionBar } from '@/components/ui/SelectionBar'
import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'
import { BorderWidths } from '@/theme'
import { scaleSizeH } from '@/utils/pixelRatio'

export type SelectMode = 'single' | 'range'

export const MULTI_SELECT_BAR_HEIGHT = scaleSizeH(40)

export interface MultipleModeBarProps {
  /** Opens the actions for the selected songs; with it the bar looks like the one of the list pages. */
  onMore?: () => void
  onSwitchMode: (mode: SelectMode) => void
  onSelectAll: (isAll: boolean) => void
  onExitSelectMode: () => void
}
export interface MultipleModeBarType {
  show: () => void
  setIsSelectAll: (isAll: boolean, count?: number) => void
  setSwitchMode: (mode: SelectMode) => void
  exitSelectMode: () => void
}

export default forwardRef<MultipleModeBarType, MultipleModeBarProps>(({ onSelectAll, onSwitchMode, onExitSelectMode, onMore }, ref) => {
  // const isGetDetailFailedRef = useRef(false)
  const [visible, setVisible] = useState(false)
  const [animatePlayed, setAnimatPlayed] = useState(true)
  const animFade = useRef(new Animated.Value(0)).current
  const animTranslateY = useRef(new Animated.Value(0)).current
  const [selectMode, setSelectMode] = useState<SelectMode>('single')
  const [isSelectAll, setIsSelectAll] = useState(false)
  const [count, setCount] = useState(0)
  const theme = useTheme()

  useImperativeHandle(ref, () => ({
    show() {
      handleShow()
    },
    setIsSelectAll(isAll, count = 0) {
      setIsSelectAll(isAll)
      setCount(count)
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

  const hideNow = onMore != null
  const handleHide = useCallback(() => {
    if (hideNow) {
      setVisible(false)
      return
    }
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
  }, [animFade, animTranslateY, hideNow])


  const animaStyle = useMemo(() => ({
    ...styles.container,
    height: MULTI_SELECT_BAR_HEIGHT,
    // backgroundColor: theme['c-content-background'],
    borderBottomColor: theme['c-divider'],
    opacity: animFade, // Bind opacity to animated value
    transform: [
      { translateY: animTranslateY },
    ],
  }), [animFade, animTranslateY, theme])

  const handleSelectAll = useCallback(() => {
    const selectAll = !isSelectAll
    setIsSelectAll(selectAll)
    onSelectAll(selectAll)
  }, [isSelectAll, onSelectAll])

  const component = useMemo(() => {
    const label = (text: string) => <Text color={theme['c-text']}>{text}</Text>
    return (
      <Animated.View style={animaStyle}>
        <View style={styles.switchBtn}>
          <Button accessibilityState={{ selected: selectMode == 'single' }} onPress={() => { onSwitchMode('single') }} style={[styles.btn, { backgroundColor: selectMode == 'single' ? theme['c-surface-2'] : 'rgba(0,0,0,0)' }]}>
            {label(global.i18n.t('list_select_single'))}
          </Button>
          <Button accessibilityState={{ selected: selectMode == 'range' }} onPress={() => { onSwitchMode('range') }} style={[styles.btn, { backgroundColor: selectMode == 'range' ? theme['c-surface-2'] : 'rgba(0,0,0,0)' }]}>
            {label(global.i18n.t('list_select_range'))}
          </Button>
        </View>
        <TouchableOpacity accessibilityRole="button" onPress={handleSelectAll} style={styles.btn}>
          {label(global.i18n.t(isSelectAll ? 'list_select_unall' : 'list_select_all'))}
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" onPress={onExitSelectMode} style={styles.btn}>
          {label(global.i18n.t('list_select_cancel'))}
        </TouchableOpacity>
      </Animated.View>
    )
  }, [animaStyle, selectMode, theme, handleSelectAll, isSelectAll, onExitSelectMode, onSwitchMode])

  if (onMore) {
    return visible
      ? <SelectionBar count={count} range={selectMode == 'range'} allSelected={isSelectAll} onRange={range => { onSwitchMode(range ? 'range' : 'single') }}
          onAll={handleSelectAll} onClose={onExitSelectMode} onMore={onMore} />
      : null
  }
  return !visible && animatePlayed ? null : component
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
