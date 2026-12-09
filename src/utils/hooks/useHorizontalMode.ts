import { useWindowDimensions } from 'react-native'
import { isHorizontalMode } from '../common'

export default () => {
  const { width, height } = useWindowDimensions()
  return isHorizontalMode(width, height)
}
