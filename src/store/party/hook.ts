import { useEffect, useState } from 'react'
import state from './state'

export const useParty = () => {
  const [value, update] = useState(() => ({ ...state }))

  useEffect(() => {
    global.state_event.on('partyUpdated', update)
    return () => {
      global.state_event.off('partyUpdated', update)
    }
  }, [])

  return value
}
