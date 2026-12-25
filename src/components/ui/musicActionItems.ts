import type { Message } from '@/lang'

export type ActionItem = {
  id: string
  icon?: string
  /** The choice in use: a tick at the end of its row. */
  selected?: boolean
  ellipsizeMode?: 'middle'
  danger?: boolean
  disabled?: boolean
  /** Starts a new group: a line above it. */
  group?: boolean
} & ({ label: string, translateLabel?: false } | { label: keyof Message, translateLabel: true })

interface MusicActionContext {
  inMyList: boolean
  isLocal: boolean
  canComment: boolean
  canDislike: boolean
  listEditable: boolean
  /** Whether the song is one of the liked songs. Left out where that is not the question. */
  favorite?: boolean
  /** Whether the song can go into the shared queue. Left out when not listening together. */
  canAddToParty?: boolean
}

/** `extra` holds the actions of the page. They stand in front of the last group, which hides or removes the song. */
export function buildMusicActionItems(ctx: MusicActionContext, availability: { isWebDAV?: boolean, isCloudList?: boolean, localFileExists?: boolean } = {}, extra: ActionItem[] = []): ActionItem[] {
  const items: ActionItem[] = []
  const add = (id: string, icon: string, label: keyof Message, options?: Pick<ActionItem, 'disabled' | 'danger' | 'group'>) => {
    items.push({ id, icon, label, translateLabel: true, ...options })
  }
  const editable = ctx.inMyList && ctx.listEditable
  const online = !ctx.isLocal && !availability.isWebDAV
  add('play', 'play', 'play')
  add('playLater', 'play-next', 'play_later')
  if (ctx.canAddToParty != null) add('addToParty', 'headphones', 'party_queue_add_song', { disabled: !ctx.canAddToParty })
  const canFavorite = ctx.favorite != null
  if (canFavorite) add('favorite', ctx.favorite ? 'love-fill' : 'love', ctx.favorite ? 'ui_unfavorite_song' : 'ui_favorite_song', { group: true })
  add('add', 'add_folder', 'add_to', { group: !canFavorite })
  if (editable) {
    add('move', 'move', 'move_to')
    add('changePosition', 'sort', 'change_position')
  }
  if (ctx.inMyList && ctx.isLocal && !availability.isWebDAV) {
    add('editMetadata', 'pencil', 'edit_metadata', { disabled: !availability.localFileExists })
  }
  if (editable && !availability.isWebDAV && !availability.isCloudList) add('toggleSource', 'swap', 'toggle_source')
  add('copyName', 'copy', 'copy_name', { group: true })
  if (online) {
    add('musicSourceDetail', 'external', 'music_source_detail')
    if (ctx.canComment) add('comment', 'comment', 'ui_song_comments')
  }
  items.push(...extra)
  add('dislike', 'ban', 'dislike', { disabled: !ctx.canDislike, group: true })
  if (editable) add('remove', 'remove', 'delete', { danger: true })
  return items
}
