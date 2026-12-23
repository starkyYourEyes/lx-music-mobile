import { forwardRef, useImperativeHandle, useState } from 'react'
import MetadataSheet, { type Metadata } from './MetadataSheet'

export type { Metadata }

export interface MetadataEditType {
  show: (filePath: string) => void
}
export interface MetadataEditProps {
  onUpdate: (info: Metadata) => void
}

export default forwardRef<MetadataEditType, MetadataEditProps>(({ onUpdate }, ref) => {
  const [path, setPath] = useState('')
  useImperativeHandle(ref, () => ({ show: setPath }), [])
  return path ? <MetadataSheet key={path} path={path} onUpdate={onUpdate} onClose={() => { setPath('') }} /> : null
})
