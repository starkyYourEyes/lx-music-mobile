import { View } from 'react-native'
import Aside from './Aside'
import MiniPlayer from '@/components/player/PlayerBar'
import Content from '../Vertical/Content'
import Header from './Header'
import Main from './Main'
import { createStyle } from '@/utils/tools'

const styles = createStyle({
  container: {
    flex: 1,
    flexDirection: 'row',
  },
  content: {
    flex: 1,
    overflow: 'hidden',
  },
})

export default () => {
  return (
    <Content>
      <View style={styles.container}>
        <Aside />
        <View style={styles.content}>
          <Header />
          <Main />
        </View>
      </View>
      <MiniPlayer />
    </Content>
  )
}
