import log from '../../../log'
import { partyConnection } from '@/core/party'

const logInfo = (eventName: string) => {
  log.info(`[${eventName}] party sync action`)
}

const handler: LX.Sync.ClientSyncHandlerPartyActions<LX.Sync.Socket> = {
  async onPartySyncAction(socket, action) {
    logInfo(`party:${action.data.reason}`)
    partyConnection.handleAction(action.data)
  },

  async party_sync_set_room_state(socket, room) {
    logInfo('party:set_room_state')
    partyConnection.handleRoomState(room)
  },

  async party_sync_finished(socket) {
    logInfo('party:finished')
    socket.moduleReadys.party = true
    partyConnection.handleReady(socket)
  },
}

export default handler
