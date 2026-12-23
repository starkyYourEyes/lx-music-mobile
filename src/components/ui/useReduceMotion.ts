import { useEffect, useState } from 'react'
import { AccessibilityInfo } from 'react-native'

/** Follows the system setting; starts without motion until the setting is known. */
export function useReduceMotion() {
  const [reduceMotion, setReduceMotion] = useState(true)
  useEffect(() => {
    let useInitialValue = true
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', enabled => {
      useInitialValue = false
      setReduceMotion(enabled)
    })
    void AccessibilityInfo.isReduceMotionEnabled().then(enabled => {
      if (useInitialValue) setReduceMotion(enabled)
    }).catch(() => {})
    return () => {
      useInitialValue = false
      subscription.remove()
    }
  }, [])
  return reduceMotion
}
