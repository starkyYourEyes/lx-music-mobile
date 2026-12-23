import { forwardRef, useImperativeHandle, useState } from 'react'
import AddToListSheet from '../AddToListSheet'

export interface SelectInfo {
  selectedList: LX.Music.MusicInfo[]
  listId: string
  isMove: boolean
}
export interface MusicAddModalProps {
  onAdded?: () => void
}
export interface MusicMultiAddModalType {
  show: (info: SelectInfo) => void
}

export default forwardRef<MusicMultiAddModalType, MusicAddModalProps>(({ onAdded }, ref) => {
  const [selection, setSelection] = useState<{ songs: LX.Music.MusicInfo[], fromId: string, move: boolean } | null>(null)
  useImperativeHandle(ref, () => ({
    show({ selectedList, listId, isMove }) { setSelection({ songs: selectedList, fromId: listId, move: isMove }) },
  }), [])
  return selection && <AddToListSheet {...selection} onAdded={onAdded} onClose={() => { setSelection(null) }} />
})
