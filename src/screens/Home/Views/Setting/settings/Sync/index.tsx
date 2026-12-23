import { memo, useState } from 'react'
import SettingGroup from '../../components/Section'
import IsEnable from './IsEnable'
import History from './History'

export default memo(() => {
  const [host, setHost] = useState('')
  return <SettingGroup>
    <IsEnable host={host} setHost={setHost} />
    <History setHost={setHost} />
  </SettingGroup>
})
