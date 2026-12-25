import { encryptMsg, decryptMsg } from './utils'
import { callObj } from './sync'
// import { action as commonAction } from '@/store/modules/common'
// import { getStore } from '@/store'
// import registerSyncListHandler from './syncList'
import log from '../log'
import { aesEncrypt } from '../utils'
import { setSyncStatus } from '@/core/sync'
import { dateFormat } from '@/utils/common'
import { createMsg2call } from 'message2call'
import { isActive, toast } from '@/utils/tools'
import { SYNC_CLOSE_CODE, SYNC_CODE } from '../constants'
import { AppState } from 'react-native'
import BackgroundTimer from 'react-native-background-timer'

let status: LX.Sync.Status = {
  status: false,
  message: '',
}

export const sendSyncStatus = (newStatus: Omit<LX.Sync.Status, 'address'>) => {
  status.status = newStatus.status
  status.message = newStatus.message
  setSyncStatus(status)
}

export const sendSyncMessage = (message: string) => {
  status.message = message
  setSyncStatus(status)
}

// 应用在后台时普通的定时器会停下，那时断线了也要重新连接：一起听的房间还在接着放
const heartbeatTools = {
  failedNum: 0,
  maxTryNum: 100000,
  stepMs: 3000,
  connectTimeout: null as number | null,
  pingTimeout: null as number | null,
  delayRetryTimeout: null as number | null,
  handleOpen() {
    console.log('open')
    // this.failedNum = 0
    this.heartbeat()
  },
  heartbeat() {
    if (this.pingTimeout) BackgroundTimer.clearTimeout(this.pingTimeout)

    // Use `WebSocket#terminate()`, which immediately destroys the connection,
    // instead of `WebSocket#close()`, which waits for the close timer.
    // Delay should be equal to the interval at which your server
    // sends out pings plus a conservative assumption of the latency.
    // 用移动网络时，消息晚到几秒很平常
    this.pingTimeout = BackgroundTimer.setTimeout(() => {
      client?.close(SYNC_CLOSE_CODE.timeout)
    }, 30000 + 15000)
  },
  reConnnect() {
    this.clearTimeout()
    // client = null
    if (!client) return

    if (++this.failedNum > this.maxTryNum) {
      this.failedNum = 0
      sendSyncStatus({
        status: false,
        message: SYNC_CODE.connectError,
      })
      throw new Error('connect error')
    }

    // 在后台很久都连不上，多半是离开了同步服务所在的网络。每试一次都要用到移动网络，少试几次省电
    const waitTime = this.failedNum > 20 && !isActive()
      ? 5 * 60 * 1000
      : Math.min(2000 + Math.floor(this.failedNum / 2) * this.stepMs, 30000)

    // sendSyncStatus({
    //   status: false,
    //   message: `Waiting ${waitTime / 1000}s reconnnect...`,
    // })

    this.delayRetryTimeout = BackgroundTimer.setTimeout(() => { this.retry() }, waitTime)
  },
  retry() {
    this.clearTimeout()
    if (!client) return
    console.log(dateFormat(new Date()), 'reconnnect...')
    sendSyncStatus({
      status: false,
      message: `${SYNC_CODE.reconnecting} (${this.failedNum})`,
    })
    connect(client.data.urlInfo, client.data.keyInfo)
  },
  clearTimeout() {
    if (this.connectTimeout) {
      BackgroundTimer.clearTimeout(this.connectTimeout)
      this.connectTimeout = null
    }
    if (this.delayRetryTimeout) {
      BackgroundTimer.clearTimeout(this.delayRetryTimeout)
      this.delayRetryTimeout = null
    }
    if (this.pingTimeout) {
      BackgroundTimer.clearTimeout(this.pingTimeout)
      this.pingTimeout = null
    }
  },
  connect(socket: LX.Sync.Socket) {
    console.log('heartbeatTools connect')
    this.connectTimeout = BackgroundTimer.setTimeout(() => {
      this.connectTimeout = null
      if (client) {
        try {
          client.close(SYNC_CLOSE_CODE.failed)
        } catch {}
      }
      if (++this.failedNum > this.maxTryNum) {
        this.failedNum = 0
        sendSyncStatus({
          status: false,
          message: SYNC_CODE.connectError,
        })
        throw new Error('connect error')
      }
      sendSyncStatus({
        status: false,
        message: SYNC_CODE.connectTimeout,
      })
      this.reConnnect()
    }, 2 * 60 * 1000)
    socket.addEventListener('open', () => {
      if (this.connectTimeout) {
        BackgroundTimer.clearTimeout(this.connectTimeout)
        this.connectTimeout = null
      }
      this.handleOpen()
    })
    socket.addEventListener('message', ({ data }) => {
      if (data == 'ping') this.heartbeat()
    })
    socket.addEventListener('close', (event) => {
      // console.log(event.code)
      switch (event.code) {
        case SYNC_CLOSE_CODE.normal:
        case SYNC_CLOSE_CODE.failed:
          return
      }
      this.reConnnect()
    })
  },
}

AppState.addEventListener('change', state => {
  if (state == 'active' && heartbeatTools.delayRetryTimeout) heartbeatTools.retry()
})

let client: LX.Sync.Socket | null
// let listSyncPromise: Promise<void>
export const connect = (urlInfo: LX.Sync.UrlInfo, keyInfo: LX.Sync.KeyInfo) => {
  client = new WebSocket(`${urlInfo.wsProtocol}//${urlInfo.hostPath}/socket?i=${encodeURIComponent(keyInfo.clientId)}&t=${encodeURIComponent(aesEncrypt(SYNC_CODE.msgConnect, keyInfo.key))}`) as LX.Sync.Socket
  client.data = {
    keyInfo,
    urlInfo,
  }
  heartbeatTools.connect(client)

  let closeEvents: Array<(err: Error) => (void | Promise<void>)> = []
  let disconnected = true

  const message2read = createMsg2call<LX.Sync.ServerSyncActions>({
    funcsObj: {
      ...callObj,
      finished() {
        // 在后台时会弹在别的应用上面
        if (isActive()) toast(global.i18n.t('sync_connected'))
        client!.isReady = true
        sendSyncStatus({
          status: true,
          message: '',
        })
        heartbeatTools.failedNum = 0
      },
    },
    timeout: 120 * 1000,
    sendMessage(data) {
      if (disconnected) throw new Error('disconnected')
      void encryptMsg(keyInfo, JSON.stringify(data)).then((data) => {
        client?.send(data)
      }).catch((err) => {
        log.error('encrypt msg error: ', err)
        client?.close(SYNC_CLOSE_CODE.failed)
      })
    },
    onCallBeforeParams(rawArgs) {
      return [client, ...rawArgs]
    },
    onError(error, path, groupName) {
      const name = groupName ?? ''
      log.r_error(`sync call ${name} ${path.join('.')} error:`, error)
      // if (groupName == null) return
      // client?.close(SYNC_CLOSE_CODE.failed)
      // sendSyncStatus({
      //   status: false,
      //   message: error.message,
      // })
    },
  })

  /**
   * 一起听的操作一个一个发，服务端收到的顺序才不会乱。
   * message2call 的队列里只要有一个没有成功，排在后面的就都不发了。一起听的操作互不相干，不能用它
   */
  const createPartyQueue = () => {
    const remote = message2read.remote as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>
    let last: Promise<unknown> = Promise.resolve()
    return new Proxy({}, {
      get: (_, name: string) => async(...args: unknown[]) => {
        const result = last.then(async() => {
          // 排队的时候断线了
          if (disconnected) throw new Error('disconnected')
          // 展开参数的调用会编译成 .apply，在 remote 上那是另一个方法
          return Reflect.apply(remote[name], undefined, args)
        })
        last = result.catch(() => {})
        return result
      },
    }) as LX.Sync.ServerSyncPartyActions
  }

  client.remote = message2read.remote
  client.remoteQueueList = message2read.createQueueRemote('list')
  client.remoteQueueDislike = message2read.createQueueRemote('dislike')
  client.remoteQueueParty = createPartyQueue()
  client.remoteQueueListProfile = message2read.createQueueRemote('listProfile')
  client.remoteQueueListeningTime = message2read.createQueueRemote('listeningTime')

  client.addEventListener('message', ({ data }) => {
    if (data == 'ping') return
    if (typeof data === 'string') {
      void decryptMsg(keyInfo, data).then((data) => {
        let syncData: LX.Sync.ServerSyncActions
        try {
          syncData = JSON.parse(data)
        } catch (err) {
          log.error('parse msg error: ', err)
          client?.close(SYNC_CLOSE_CODE.failed)
          return
        }
        message2read.message(syncData)
      }).catch((error) => {
        log.error('decrypt msg error: ', error)
        client?.close(SYNC_CLOSE_CODE.failed)
      })
    }
  })
  client.onClose = function(handler: typeof closeEvents[number]) {
    closeEvents.push(handler)
    return () => {
      closeEvents.splice(closeEvents.indexOf(handler), 1)
    }
  }

  const initMessage = SYNC_CODE.syncing
  client.addEventListener('open', () => {
    log.info('connect')
    // const store = getStore()
    // global.lx.syncKeyInfo = keyInfo
    client!.isReady = false
    client!.moduleReadys = {
      list: false,
      dislike: false,
      party: false,
      listProfile: false,
      listeningTime: false,
    }
    disconnected = false
    sendSyncStatus({
      status: false,
      message: initMessage,
    })
  })
  client.addEventListener('close', ({ code }) => {
    const err = new Error('closed')
    try {
      for (const handler of closeEvents) void handler(err)
    } catch (err: any) {
      log.error(err?.message)
    }
    closeEvents = []
    disconnected = true
    message2read.destroy()
    switch (code) {
      case SYNC_CLOSE_CODE.normal:
      // case SYNC_CLOSE_CODE.failed:
        sendSyncStatus({
          status: false,
          message: '',
        })
        break
      case SYNC_CLOSE_CODE.failed:
        if (!status.message || status.message == initMessage) {
          sendSyncStatus({
            status: false,
            message: SYNC_CODE.syncFailed,
          })
        }
        break
    }
  })
  client.addEventListener('error', ({ message }) => {
    log.warn('sync socket error: ', message)
    sendSyncStatus({
      status: false,
      message,
    })
  })
}

export const disconnect = async() => {
  if (!client) return
  log.info('disconnecting...')
  client.close(SYNC_CLOSE_CODE.normal)
  client = null
  heartbeatTools.clearTimeout()
  heartbeatTools.failedNum = 0
}

export const getStatus = (): LX.Sync.Status => status
