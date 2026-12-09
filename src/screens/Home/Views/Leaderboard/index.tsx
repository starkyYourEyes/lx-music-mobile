import { useHorizontalMode } from '@/utils/hooks'
import Vertical from './Vertical'
import Horizontal from './Horizontal'
// import { AppColors } from '@/theme'

export default ({ initialSource }: { initialSource?: LX.OnlineSource }) => {
  const isHorizontalMode = useHorizontalMode()

  return isHorizontalMode
    ? <Horizontal initialSource={initialSource} />
    : <Vertical initialSource={initialSource} />
}
