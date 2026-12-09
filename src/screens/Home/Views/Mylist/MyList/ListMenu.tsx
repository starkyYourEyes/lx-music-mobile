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
  run: () => void
}

export function showListMenu(listInfo: LX.List.MyListInfo, title: string, actions: {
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
  const menus: MenuAction[] = [
    { action: 'new', label: 'list_create', icon: 'add_folder', run: actions.create },
  ]
  if (userList) {
    menus.push(
      { action: 'rename', label: 'list_rename', icon: 'lyric-on', run: () => { actions.rename(userList) } },
      { action: 'profile', label: 'phase1_profile_edit', icon: 'slider', run: () => { actions.profile(userList) } },
      { action: 'group', label: 'library_move_group', icon: 'add_folder', run: () => { actions.moveGroup(userList) } },
    )
    if (settingState.setting['list.librarySort'] == 'custom') {
      menus.push(
        { action: 'up', label: 'phase1_move_up', icon: 'list-order', run: () => { actions.move(-1) } },
        { action: 'down', label: 'phase1_move_down', icon: 'list-order', run: () => { actions.move(1) } },
      )
    }
    if (userList.source && musicSdk[userList.source]?.songList) {
      menus.push({ action: 'sync', disabled: busy, label: 'list_sync', icon: 'available_updates', run: () => { actions.sync(userList) } })
    }
  }
  menus.push(
    { action: 'sort', disabled: isWebDAVList, label: 'list_sort', icon: 'list-order', run: actions.sort },
    { action: 'duplicateMusic', disabled: isWebDAVList, label: 'lists__duplicate', icon: 'eraser', run: actions.duplicate },
    { action: 'import', disabled: isWebDAVList, label: 'list_import', icon: 'download-2', run: actions.importFile },
    { action: 'export', label: 'list_export', icon: 'share', run: actions.exportFile },
  )
  if (isWebDAVList) {
    menus.push({ action: 'refresh', disabled: busy, label: 'list_webdav_refresh', icon: 'available_updates', run: actions.refresh })
  } else {
    menus.push({ action: 'local', disabled: busy, label: 'list_select_local_file', icon: 'sd-card', run: actions.local })
  }
  if (userList) menus.push({ action: 'remove', label: 'list_remove', icon: 'remove', danger: true, run: () => { actions.remove(userList) } })
  void ActionSheet.show({
    header: { title },
    items: menus.map(({ action, icon, label, disabled, danger }): ActionItem => ({ id: action, icon, label, translateLabel: true, disabled, danger })),
    onSelect: id => menus.find(item => item.action == id && !item.disabled)?.run(),
  })
}
