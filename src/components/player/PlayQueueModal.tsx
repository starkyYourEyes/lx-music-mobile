import { memo, useEffect, useState } from 'react'
import { Modal, ScrollView, TouchableOpacity, TouchableWithoutFeedback, View } from 'react-native'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'
import playerState from '@/store/player/state'
import { clearTempPlayeList, removeTempPlayList } from '@/core/player/tempPlayList'

interface Props {
  visible: boolean
  onClose: () => void
}

const getDisplayMusicInfo = (musicInfo: LX.Player.PlayMusic) => {
  return 'progress' in musicInfo ? musicInfo.metadata.musicInfo : musicInfo
}

export default memo(({ visible, onClose }: Props) => {
  const t = useI18n()
  const theme = useTheme()
  const [tempList, setTempList] = useState(playerState.tempPlayList)
  const [playedList, setPlayedList] = useState(playerState.playedList)
  const queueList = [...tempList, ...playedList].slice(0, 80)

  useEffect(() => {
    global.state_event.on('playTempPlayListChanged', setTempList)
    global.state_event.on('playPlayedListChanged', setPlayedList)
    return () => {
      global.state_event.off('playTempPlayListChanged', setTempList)
      global.state_event.off('playPlayedListChanged', setPlayedList)
    }
  }, [])

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.mask}>
          <TouchableWithoutFeedback>
            <View style={{ ...styles.panel, backgroundColor: theme['c-content-background'] }}>
              <View style={styles.header}>
                <Text size={16} style={styles.title}>{t('queue_title')}</Text>
                <TouchableOpacity style={styles.headerBtn} onPress={() => { clearTempPlayeList() }}>
                  <Icon name="eraser" size={17} color={theme['c-font-label']} />
                </TouchableOpacity>
              </View>
              {queueList.length
                ? (
                    <ScrollView style={styles.list}>
                      {queueList.map((item, index) => {
                        const isTemp = index < tempList.length
                        const musicInfo = getDisplayMusicInfo(item.musicInfo)
                        return (
                          <View key={`${item.musicInfo.id}_${index}`} style={styles.row}>
                            <Text style={styles.songName} numberOfLines={1}>{musicInfo.name}</Text>
                            <Text size={11} color={theme['c-font-label']} numberOfLines={1}>{musicInfo.singer}</Text>
                            {isTemp
                              ? <TouchableOpacity style={styles.removeBtn} onPress={() => { removeTempPlayList(index) }}>
                                  <Icon name="remove" size={13} color={theme['c-font-label']} />
                                </TouchableOpacity>
                              : null}
                          </View>
                        )
                      })}
                    </ScrollView>
                  )
                : <View style={styles.empty}><Text size={13} color={theme['c-font-label']}>{t('queue_empty')}</Text></View>}
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  )
})

const styles = createStyle({
  mask: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  panel: {
    maxHeight: '72%',
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 38,
  },
  title: {
    flex: 1,
    fontWeight: '700',
  },
  list: {
    maxHeight: 430,
  },
  empty: {
    minHeight: 96,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    minHeight: 42,
    justifyContent: 'center',
    paddingRight: 36,
  },
  songName: {
    fontWeight: '600',
  },
  removeBtn: {
    position: 'absolute',
    right: 0,
    top: 2,
    width: 34,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
