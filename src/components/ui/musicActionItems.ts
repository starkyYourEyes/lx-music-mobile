import type { Message } from '@/lang'

export type ActionItem = {
  id: string
  icon: string
  ellipsizeMode?: 'middle'
  danger?: boolean
  disabled?: boolean
} & ({ label: string, translateLabel?: false } | { label: keyof Message, translateLabel: true })

interface MusicActionContext {
  inMyList: boolean
  isLocal: boolean
  canComment: boolean
  canDislike: boolean
  listEditable: boolean
}

// The legacy list also checks the track source and local file before opening its menu.
export function buildMusicActionItems(ctx: MusicActionContext, availability: { isWebDAV?: boolean, isCloudList?: boolean, localFileExists?: boolean } = {}): ActionItem[] {
  const items: ActionItem[] = []
  const add = (id: string, icon: string, label: keyof Message, options?: Pick<ActionItem, 'disabled' | 'danger'>) => {
    items.push({ id, icon, label, translateLabel: true, ...options })
  }
  const editable = ctx.inMyList && ctx.listEditable
  const online = !ctx.isLocal && !availability.isWebDAV
  add('play', 'play', 'play')
  add('playLater', 'music_time', 'play_later')
  add('add', 'add-music', 'add_to')
  if (editable) {
    add('move', 'add_folder', 'move_to')
    add('changePosition', 'list-order', 'change_position')
  }
  if (ctx.inMyList && ctx.isLocal && !availability.isWebDAV) {
    add('editMetadata', 'slider', 'edit_metadata', { disabled: !availability.localFileExists })
  }
  if (editable && !availability.isWebDAV && !availability.isCloudList) add('toggleSource', 'available_updates', 'toggle_source')
  add('copyName', 'share', 'copy_name')
  if (online) {
    add('musicSourceDetail', 'album', 'music_source_detail')
    if (ctx.canComment) add('comment', 'comment', 'ui_song_comments')
  }
  add('dislike', 'minus-box', 'dislike', { disabled: !ctx.canDislike })
  if (editable) add('remove', 'remove', 'delete', { danger: true })
  return items
}
