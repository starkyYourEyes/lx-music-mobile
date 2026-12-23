import { useState, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { IconButton, radius, size, space } from '@/components/ui'
import { ensurePartyRoomLoaded } from '@/core/party'
import { useI18n } from '@/lang'
import { usePartyRoom } from '@/store/party/hook'
import { useTheme } from '@/store/theme/hook'
import PartySheet from './PartySheet'

/** The way into listening together: an icon button, or whatever the owner draws. */
export default function PartyLauncher({ renderTrigger }: { renderTrigger?: (open: () => void, joined: boolean) => ReactNode }) {
  const theme = useTheme()
  const t = useI18n()
  const room = usePartyRoom()
  const [visible, setVisible] = useState(false)
  const open = () => {
    void ensurePartyRoomLoaded()
    setVisible(true)
  }
  return <>
    {renderTrigger ? renderTrigger(open, !!room) : <View>
      <IconButton icon="headphones" selected={!!room} onPress={open}
        accessibilityLabel={room ? t('player_room_active', { name: room.name }) : t('player_listen_together')} />
      {room && <View pointerEvents="none" style={[styles.dot, { backgroundColor: theme['c-accent'] }]} />}
    </View>}
    {visible && <PartySheet onClose={() => { setVisible(false) }} />}
  </>
}

const styles = StyleSheet.create({
  dot: { position: 'absolute', right: (size.touch - size.icon) / 2 - space.tiny, top: (size.touch - size.icon) / 2 - space.tiny, width: 7, height: 7, borderRadius: radius.pill },
})
