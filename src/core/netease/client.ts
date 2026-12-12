import BackgroundTimer from 'react-native-background-timer'
import { getDeviceProfile } from '@/core/platform/credentials'
import { isPlatformRequestError } from '@/shared/platform-api/errors'
import { deriveNeteaseDevice } from '@/shared/platform-api/netease/device'
import { createNeteaseClient, type NeteaseClient } from '@/shared/platform-api/netease/request'
import { asOptionalObject } from '@/shared/platform-api/netease/value'
import { requestMsg } from '@/utils/message'

export const neteaseClient: NeteaseClient = createNeteaseClient({
  getDevice: async() => deriveNeteaseDevice((await getDeviceProfile()).KUGOU_API_GUID),
  timeoutMs: 15000,
  setTimeoutImpl: BackgroundTimer.setTimeout.bind(BackgroundTimer) as typeof setTimeout,
  clearTimeoutImpl: BackgroundTimer.clearTimeout.bind(BackgroundTimer) as typeof clearTimeout,
})

export const callNetease = async<T>(call: () => Promise<T>): Promise<T> => {
  try {
    return await call()
  } catch (error) {
    if (isPlatformRequestError(error, 'timeout')) throw new Error(requestMsg.timeout)
    if (isPlatformRequestError(error, 'network')) throw new Error(requestMsg.notConnectNetwork)
    throw error
  }
}

// 登录日志区分缺少 code 和非数字 code，后者不能把原值写进日志。
export const getLoginErrorDiagnostics = (value: unknown, plainOnly: boolean) => {
  const object = asOptionalObject(value)
  const prototype: unknown = plainOnly && object ? Object.getPrototypeOf(object) : null
  const body = prototype == null || prototype === Object.prototype ? object : null
  const code = body?.code
  return {
    safeCode: typeof code == 'number' ? code : code === undefined ? 'unknown' : 'invalid',
    bodyIsObject: body != null,
  }
}
