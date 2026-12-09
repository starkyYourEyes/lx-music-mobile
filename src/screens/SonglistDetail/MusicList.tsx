import { useCallback, useEffect, useRef, useState } from 'react'
import OnlineList, { type OnlineListType } from '@/components/OnlineList'
import { getListDetail as getBoardDetail } from '@/core/leaderboard'
import { getListDetail as getSonglistDetail } from '@/core/songlist'
import { useI18n } from '@/lang'
import { type ListDetailInfo } from '@/store/songlist/state'
import { toast } from '@/utils/tools'
import { handleCollect as collectBoard, handlePlay as playBoard } from '../Home/Views/Leaderboard/listAction'
import Header from './Header'
import { handleCollect, handlePlay } from './listAction'
import { useListInfo } from './state'

export default function MusicList({ componentId }: { componentId: string }) {
  const t = useI18n()
  const info = useListInfo()
  const { id, source, kind } = info
  const tracks = useRef<LX.Music.MusicInfoOnline[]>([])
  const request = useRef<symbol>()
  const nextPage = useRef(1)
  const list = useRef<OnlineListType>(null)
  const [details, setDetails] = useState<ListDetailInfo['info']>({})

  const load = useCallback(async(refresh = false) => {
    if (request.current && !refresh) return
    const ticket = Symbol('detail page')
    request.current = ticket
    const page = refresh ? 1 : nextPage.current
    list.current?.setStatus(refresh ? 'refreshing' : 'loading')
    try {
      const result = kind == 'leaderboard'
        ? { ...await getBoardDetail(id, page, refresh), info: {} }
        : await getSonglistDetail(id, source, page, refresh)
      if (request.current != ticket) return
      if (page == 1) setDetails(result.info)
      tracks.current = page == 1 ? result.list : [...tracks.current, ...result.list]
      list.current?.setList(tracks.current, page > 1)
      nextPage.current = page + 1
      list.current?.setStatus(result.list.length && page * Math.max(1, result.limit) < result.total ? 'idle' : 'end')
    } catch {
      if (request.current == ticket) {
        nextPage.current = page
        list.current?.setStatus('error')
      }
    } finally {
      if (request.current == ticket) request.current = undefined
    }
  }, [id, kind, source])

  useEffect(() => {
    nextPage.current = 1
    tracks.current = []
    list.current?.setList([])
    void load()
    return () => { request.current = undefined }
  }, [load])

  const play = (index = 0) => {
    const operation = kind == 'leaderboard' ? playBoard(id, tracks.current, index) : handlePlay(id, source, tracks.current, index)
    void operation.catch(() => { toast(t('load_failed')) })
  }
  const name = info.name || (details.name ?? '')
  const collect = () => {
    if (!name) return
    const operation = kind == 'leaderboard' ? collectBoard(id, name, source) : handleCollect(id, source, name)
    void operation.catch(() => { toast(t('load_failed')) })
  }

  return <OnlineList ref={list} onPlayList={play} onRefresh={() => { void load(true) }} onLoadMore={() => { void load() }}
    ListHeaderComponent={<Header componentId={componentId} detailInfo={{
      name,
      desc: details.desc?.length ? details.desc : info.desc ?? '',
      playCount: info.play_count ?? details.play_count ?? '',
      imgUrl: info.img ?? details.img,
    }} onPlay={play} onCollect={collect} />} />
}
