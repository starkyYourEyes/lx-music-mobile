export interface InitState {
  room: LX.Party.RoomSnapshot | null
  selfClientId: string | null
  /** 断线时房间还显示着最后的样子 */
  isConnected: boolean
}

const state: InitState = {
  room: null,
  selfClientId: null,
  isConnected: false,
}

export default state
