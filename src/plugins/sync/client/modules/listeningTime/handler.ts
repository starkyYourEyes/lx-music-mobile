import { listeningSync } from '@/core/listeningTimeSync'

const handler: LX.Sync.ClientSyncHandlerListeningTimeActions<LX.Sync.Socket> = {
  async listening_sync_get_state() {
    return listeningSync.getState()
  },
  async listening_sync_apply(_socket, state) {
    return listeningSync.apply(state)
  },
  async listening_sync_finished(socket, revisions) {
    if (!socket.moduleReadys.listeningTime) {
      socket.moduleReadys.listeningTime = true
      global.state_event.on('listeningTimeStatsUpdated', listeningSync.onLocalChange)
      socket.onClose(() => {
        global.state_event.off('listeningTimeStatsUpdated', listeningSync.onLocalChange)
        listeningSync.disconnect(socket.remoteQueueListeningTime)
      })
    }
    listeningSync.finish(socket.remoteQueueListeningTime, revisions)
  },
  async onListeningSyncUpdate(_socket, updates) {
    await listeningSync.receive(updates)
  },
}

export default handler
