import Btn from './Btn'
import { navigations } from '@/navigation'
import commonState from '@/store/common/state'


export default () => {
  const handleShowCommentScreen = () => {
    navigations.pushCommentScreen(commonState.componentIds.playDetail!)
  }

  return <Btn accessibilityLabel={global.i18n.t('ui_song_comments')} icon="comment" onPress={handleShowCommentScreen} />
}
