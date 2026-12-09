import { useEffect, useState } from 'react'
import { LIST_IDS } from '@/config/constant'
import { useI18n } from '@/lang'
import { getTempListName } from '@/screens/PlayDetail/Vertical/tempListName'
import { useMyList } from '@/store/list/hook'
import listState from '@/store/list/state'

export function usePlaybackListName(listId: string | null) {
  const t = useI18n()
  const lists = useMyList()
  const tempId = listId == LIST_IDS.TEMP ? listState.tempListMeta.id : null
  const [temp, setTemp] = useState<{ id: string, name: string }>()
  useEffect(() => {
    if (!tempId) return
    let active = true
    void getTempListName(tempId, t).catch(() => t('list_name_temp')).then(name => {
      if (active) setTemp({ id: tempId, name })
    })
    return () => { active = false }
  }, [tempId, t])

  if (listId == LIST_IDS.TEMP) return temp && temp.id == tempId ? temp.name : t('list_name_temp')
  if (listId == LIST_IDS.DOWNLOAD) return t('player_download_list')
  return lists.find(list => list.id == listId)?.name
}
