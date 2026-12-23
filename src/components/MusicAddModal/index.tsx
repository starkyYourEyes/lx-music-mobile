import { forwardRef, useImperativeHandle, useState } from 'react'
import AddToListSheet from '../AddToListSheet'

export interface SelectInfo {
  musicInfo: LX.Music.MusicInfo
  listId: string
  isMove: boolean
}
export interface MusicAddModalProps {
  onAdded?: () => void
}
export interface MusicAddModalType {
  show: (info: SelectInfo) => void
}

export default forwardRef<MusicAddModalType, MusicAddModalProps>(({ onAdded }, ref) => {
  const [selection, setSelection] = useState<{ songs: LX.Music.MusicInfo[], fromId: string, move: boolean } | null>(null)
  useImperativeHandle(ref, () => ({
    show({ musicInfo, listId, isMove }) { setSelection({ songs: [musicInfo], fromId: listId, move: isMove }) },
  }), [])
  return selection && <AddToListSheet {...selection} onAdded={onAdded} onClose={() => { setSelection(null) }} />
})
