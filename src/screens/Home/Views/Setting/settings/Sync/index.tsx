import { memo, useState } from 'react'
import IsEnable from './IsEnable'
import History from './History'

export default memo(() => {
  const [host, setHost] = useState('')
  return <>
    <IsEnable host={host} setHost={setHost} />
    <History setHost={setHost} />
  </>
})
