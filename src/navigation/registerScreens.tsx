// @flow

import { Navigation } from 'react-native-navigation'

import {
  Home,
  PlayDetail,
  SonglistDetail,
  Comment,
} from '@/screens'
import SettingScreen from '@/screens/SettingScreen'
import BrowseScreen from '@/screens/BrowseScreen'
import ListDetail from '@/screens/ListDetail'
import RecentPlay from '@/screens/RecentPlay'
import { Provider } from '@/store/Provider'

import {
  HOME_SCREEN,
  PLAY_DETAIL_SCREEN,
  SONGLIST_DETAIL_SCREEN,
  LIST_DETAIL_SCREEN,
  COMMENT_SCREEN,
  ALERT_SCREEN,
  VERSION_MODAL,
  PACT_MODAL,
  SYNC_MODE_MODAL,
  SETTING_SCREEN,
  BROWSE_SCREEN,
  RECENT_PLAY_SCREEN,
} from './screenNames'
import FeedbackDialog from './components/FeedbackDialog'
import VersionModal from './components/VersionModal'
import PactModal from './components/PactModal'
import SyncModeModal from './components/SyncModeModal'

function WrappedComponent(Component: any) {
  return function inject(props: Record<string, any>) {
    const EnhancedComponent = () => (
      <Provider>
        <Component
          {...props}
        />
      </Provider>
    )

    return <EnhancedComponent />
  }
}

export default () => {
  Navigation.registerComponent(HOME_SCREEN, () => WrappedComponent(Home))
  Navigation.registerComponent(PLAY_DETAIL_SCREEN, () => WrappedComponent(PlayDetail))
  Navigation.registerComponent(LIST_DETAIL_SCREEN, () => WrappedComponent(ListDetail))
  Navigation.registerComponent(SONGLIST_DETAIL_SCREEN, () => WrappedComponent(SonglistDetail))
  Navigation.registerComponent(COMMENT_SCREEN, () => WrappedComponent(Comment))
  Navigation.registerComponent(ALERT_SCREEN, () => WrappedComponent(FeedbackDialog))
  Navigation.registerComponent(VERSION_MODAL, () => WrappedComponent(VersionModal))
  Navigation.registerComponent(PACT_MODAL, () => WrappedComponent(PactModal))
  Navigation.registerComponent(SYNC_MODE_MODAL, () => WrappedComponent(SyncModeModal))
  Navigation.registerComponent(SETTING_SCREEN, () => WrappedComponent(SettingScreen))
  Navigation.registerComponent(BROWSE_SCREEN, () => WrappedComponent(BrowseScreen))
  Navigation.registerComponent(RECENT_PLAY_SCREEN, () => WrappedComponent(RecentPlay))

  console.info('All screens have been registered...')
}
