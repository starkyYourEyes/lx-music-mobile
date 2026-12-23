import { createUserList } from '@/core/list'
import listState from '@/store/list/state'
import { confirmDialog } from '@/utils/tools'
import { applyListProfiles } from '.'

/** Creates a playlist and returns its ID, or null if the user does not want a second one with this name. */
export const createNamedList = async(name: string, position: number) => {
  if (listState.userList.some(list => list.name == name) && !await confirmDialog({
    message: global.i18n.t('list_duplicate_tip'),
    confirmButtonText: global.i18n.t('list_create_done'),
  })) return null
  const now = Date.now()
  const id = `userlist_${now}`
  await createUserList(position, [{ id, name, locationUpdateTime: now }])
  await applyListProfiles({ [id]: { createdAt: now } })
  return id
}
