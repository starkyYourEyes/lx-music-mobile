import { memo } from 'react'
import Part from './Part'
import Full from './Full'

export default memo(() => <>
  <Part />
  <Full />
</>)
