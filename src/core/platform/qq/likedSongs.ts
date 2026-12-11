import { getCookieValue } from './auth'
import { createMusicuComm } from './feedback'
import { normalizeQQMusicTracks, QQMusicAuthError } from './song'

const MUSICU_URL = 'https://u.y.qq.com/cgi-bin/musicu.fcg'
const REQUEST_KEY = 'req_1'
const LIKED_SONGS_ERROR = 'QQ Music liked songs request failed'
const LIKED_INCOMPLETE_ERROR = 'QQ 音乐"我喜欢"未能完整加载，请稍后重试'
const LIKED_DIRID = 201
const PAGE_SIZE = 300
const MAX_PAGES = 200 // 6 万首，只是防止死循环的上限
const RESOLVE_CHUNK = 100

const positiveId = (value: unknown) => typeof value == 'number' && Number.isSafeInteger(value) && value > 0 ? value : null

export const createQQMusicLikedSongService = ({
  fetchImpl = fetch,
  getCookie,
}: {
  fetchImpl?: typeof fetch
  getCookie: () => string
}) => {
  const request = async(module: string, method: string, param: Record<string, unknown>): Promise<any> => {
    const cookie = getCookie()
    if (!cookie) throw new QQMusicAuthError('QQ Music account is not logged in')
    const uin = (getCookieValue(cookie, 'uin') || getCookieValue(cookie, 'qqmusic_uin')).replace(/^o/, '')
    const key = getCookieValue(cookie, 'qqmusic_key') || getCookieValue(cookie, 'qm_keyst')
    if (!uin || !key) throw new QQMusicAuthError('QQ Music account is not logged in')
    const body = JSON.stringify({
      comm: createMusicuComm(cookie, uin, key),
      [REQUEST_KEY]: { module, method, param },
    })
    const controller = new AbortController()
    const timer = setTimeout(() => {
      controller.abort()
    }, 10_000)
    try {
      const response = await fetchImpl(new URL(MUSICU_URL), {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Referer: 'https://y.qq.com/',
          Origin: 'https://y.qq.com',
          Cookie: cookie,
        },
        body,
      })
      if (!response.ok) throw new Error(LIKED_SONGS_ERROR)
      const payload = await response.json()
      const result = payload?.[REQUEST_KEY]
      if (payload?.code == 1000 || result?.code == 1000) throw new QQMusicAuthError()
      if (payload?.code !== 0 || result?.code !== 0 || !result?.data) throw new Error(LIKED_SONGS_ERROR)
      return result.data
    } catch (error) {
      if ((error as Error | null)?.name == 'QQMusicAuthError') throw error
      throw new Error(LIKED_SONGS_ERROR)
    } finally {
      clearTimeout(timer)
    }
  }

  const getLikedPage = async(page: number) => {
    const data = await request('music.srfDissInfo.DissInfo', 'CgiGetDiss', {
      disstid: 0,
      dirid: LIKED_DIRID,
      tag: 1,
      song_begin: page * PAGE_SIZE,
      song_num: PAGE_SIZE,
      userinfo: 1,
      orderlist: 1,
      enc_host_uin: '',
    })
    const songlist: unknown = data.songlist ?? []
    if (!Array.isArray(songlist)) throw new Error(LIKED_SONGS_ERROR)
    return { data, songlist: songlist as unknown[] }
  }

  // "我喜欢"（dirid 201）按 hasmore 分页拉完。还应有歌（已取数少于 total_song_num，或上一页 hasmore 为 1）
  // 却拿到空页时重试一次，仍为空就报错：残缺列表会让同步把平台上的歌当成缺失，进而误删本地
  const getLikedSongs = async(): Promise<LX.Music.MusicInfo_tx[]> => {
    const rows: unknown[] = []
    for (let page = 0; ; page++) {
      if (page >= MAX_PAGES) throw new Error(LIKED_SONGS_ERROR)
      let { data, songlist } = await getLikedPage(page)
      // page > 0 说明上一页 hasmore 为 1
      const expectsMore = () => rows.length < Number(data.total_song_num) || page > 0 || Number(data.hasmore) == 1
      if (!songlist.length && expectsMore()) {
        ({ data, songlist } = await getLikedPage(page))
        if (!songlist.length && expectsMore()) throw new Error(LIKED_INCOMPLETE_ERROR)
      }
      rows.push(...songlist)
      if (!songlist.length || Number(data.hasmore) != 1) break
    }
    return normalizeQQMusicTracks(rows)
  }

  // 参数只能有 mids 和 types，多带字段服务端会返回 103901
  const resolveSongIds = async(mids: string[]): Promise<Map<string, { songId: number, songType: number }>> => {
    const unique = [...new Set(mids.filter(Boolean))]
    const resolved = new Map<string, { songId: number, songType: number }>()
    for (let start = 0; start < unique.length; start += RESOLVE_CHUNK) {
      const chunk = unique.slice(start, start + RESOLVE_CHUNK)
      const data = await request('music.trackInfo.UniformRuleCtrl', 'CgiGetTrackInfo', {
        mids: chunk,
        types: chunk.map(() => 0),
      })
      if (!Array.isArray(data.tracks)) throw new Error(LIKED_SONGS_ERROR)
      for (const track of data.tracks) {
        const mid: string = typeof track?.mid == 'string' ? track.mid : ''
        const songId = positiveId(track?.id)
        if (!mid || !songId || resolved.has(mid)) continue
        resolved.set(mid, { songId, songType: Number.isInteger(track?.type) ? track.type : 0 })
      }
    }
    return resolved
  }

  return { getLikedSongs, resolveSongIds }
}
