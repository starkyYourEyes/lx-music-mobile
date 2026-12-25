import state from './state'

export default {
  setParty({ room, selfClientId, isConnected }: LX.Party.StatePayload) {
    state.room = room
    state.selfClientId = selfClientId
    state.isConnected = isConnected
    global.state_event.partyUpdated({ ...state })
  },
}
