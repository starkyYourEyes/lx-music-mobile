import SettingGroup from '../../components/Section'
import ResourceCache from './ResourceCache'
import MetaCache from './MetaCache'

export default function Storage() {
  return <>
    <SettingGroup><ResourceCache /></SettingGroup>
    <SettingGroup><MetaCache /></SettingGroup>
  </>
}
