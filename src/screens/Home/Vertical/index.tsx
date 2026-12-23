import Content from './Content'
import Header from '../Horizontal/Header'
import Main from './Main'
import MiniPlayer from '@/components/player/PlayerBar'
import BottomNav from './BottomNav'

export default () => (
  <Content>
    <Header />
    <Main />
    <MiniPlayer />
    <BottomNav />
  </Content>
)
