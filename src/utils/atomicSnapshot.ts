import AsyncStorage from '@react-native-async-storage/async-storage'
import { getData, removeData, saveData } from '@/plugins/storage'

// Write an unused generation first. A failed write never removes the committed snapshot.
export const createAtomicSnapshot = <T>(key: string) => {
  let tail: Promise<unknown> = Promise.resolve()
  return {
    async read(): Promise<T | null> {
      const generation = await AsyncStorage.getItem(key)
      if (!generation) return null
      const value = await getData<T>(generation)
      if (value == null) throw new Error(`Missing committed snapshot: ${key}`)
      return value
    },
    async write(value: T) {
      const serialized = JSON.stringify(value)
      const operation = tail.catch(() => {}).then(async() => {
        const previous = await AsyncStorage.getItem(key)
        const generation = `${key}:${Date.now()}:${Math.random().toString(36).slice(2)}`
        try {
          await saveData(generation, JSON.parse(serialized))
          await AsyncStorage.setItem(key, generation)
        } catch (error) {
          await removeData(generation).catch(() => {})
          throw error
        }
        if (previous) await removeData(previous).catch(() => {})
      })
      tail = operation
      await operation
    },
  }
}
