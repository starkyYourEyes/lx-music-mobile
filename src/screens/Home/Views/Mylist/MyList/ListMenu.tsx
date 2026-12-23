import { ActionSheet, type ActionItem } from '@/components/ui'
import { LIST_IDS } from '@/config/constant'
import listState from '@/store/list/state'
import settingState from '@/store/setting/state'
import musicSdk from '@/utils/musicSdk'
import type { Message } from '@/lang'

interface MenuAction {
  action: string
  label: keyof Message
  icon: string
  disabled?: boolean
  danger?: boolean
  /** Starts a new group in the menu. */
  group?: boolean
  run: () => void
}

export function showListMenu(listInfo: LX.List.MyListInfo, header: { title: string, cover?: string, subtitle?: string }, actions: {
  create: () => void
  rename: (list: LX.List.UserListInfo) => void
  profile: (list: LX.List.UserListInfo) => void
  sort: () => void
  duplicate: () => void
  importFile: () => void
  exportFile: () => void
  local: () => void
  refresh: () => void
  sync: (list: LX.List.UserListInfo) => void
  remove: (list: LX.List.UserListInfo) => void
  moveGroup: (list: LX.List.UserListInfo) => void
  move: (offset: number) => void
}) {
  const isWebDAVList = listInfo.id == LIST_IDS.WEBDAV
  const userList = listState.userList.find(item => item.id == listInfo.id)
  const busy = !!listState.fetchingListStatus[listInfo.id]
  const menus: MenuAction[] = []
  if (userList) {
    menus.push(
      { action: 'rename', label: 'list_rename', icon: 'pencil', run: () => { actions.rename(userList) } },
      { action: 'profile', label: 'phase1_profile_edit', icon: 'info', run: () => { actions.profile(userList) } },
      { action: 'group', label: 'library_move_group', icon: 'move', run: () => { actions.moveGroup(userList) } },
    )
    if (settingState.setting['list.librarySort'] == 'custom') {
      menus.push(
        { action: 'up', group: true, label: 'list_move_up', icon: 'chevron-up', run: () => { actions.move(-1) } },
        { action: 'down', label: 'list_move_down', icon: 'chevron-down', run: () => { actions.move(1) } },
      )
    }
    if (userList.source && musicSdk[userList.source]?.songList) {
      menus.push({ action: 'sync', disabled: busy, label: 'list_sync', icon: 'available_updates', run: () => { actions.sync(userList) } })
    }
  }
  menus.push(
    { action: 'new', label: 'list_create', icon: 'plus', run: actions.create },
    { action: 'sort', group: true, disabled: isWebDAVList, label: 'list_sort', icon: 'sort', run: actions.sort },
    { action: 'duplicateMusic', disabled: isWebDAVList, label: 'lists__duplicate', icon: 'copy', run: actions.duplicate },
    { action: 'import', group: true, disabled: isWebDAVList, label: 'list_import', icon: 'import', run: actions.importFile },
    { action: 'export', label: 'list_export', icon: 'export', run: actions.exportFile },
  )
  if (isWebDAVList) {
    menus.push({ action: 'refresh', disabled: busy, label: 'list_webdav_refresh', icon: 'available_updates', run: actions.refresh })
  } else {
    menus.push({ action: 'local', disabled: busy, label: 'list_select_local_file', icon: 'music-folder', run: actions.local })
  }
  if (userList) menus.push({ action: 'remove', group: true, label: 'list_remove', icon: 'remove', danger: true, run: () => { actions.remove(userList) } })
  void ActionSheet.show({
    header,
    items: menus.map(({ action, run, ...item }): ActionItem => ({ ...item, id: action, translateLabel: true })),
    onSelect: id => menus.find(item => item.action == id && !item.disabled)?.run(),
  })
}
