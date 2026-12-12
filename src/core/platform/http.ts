/** Never log URLs, cookies, request bodies, or upstream authentication responses. */
export const platformFetch: typeof fetch = async(input, init = {}) => {
  const controller = new AbortController()
  const cancel = () => { controller.abort() }
  const headers = new Headers(init.headers)
  if (init.signal?.aborted) controller.abort()
  init.signal?.addEventListener('abort', cancel)
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      fetch(input, { ...init, headers, credentials: 'omit', signal: controller.signal }),
      new Promise<never>((resolve, reject) => {
        timer = setTimeout(() => { controller.abort(); reject(new Error('平台请求超时，请重试')) }, 18000)
      }),
    ])
  } catch (error) {
    if (controller.signal.aborted) throw new Error('平台请求已取消或超时')
    throw new Error('平台网络请求失败，请重试')
  } finally {
    if (timer) clearTimeout(timer)
    init.signal?.removeEventListener('abort', cancel)
  }
}
