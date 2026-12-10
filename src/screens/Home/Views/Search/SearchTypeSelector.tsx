import { ChipBar, space } from '@/components/ui'
import { useI18n } from '@/lang'
import type { SearchType } from '@/store/search/state'

export default function SearchTypeSelector({ type, onChange }: { type: SearchType, onChange: (type: SearchType) => void }) {
  const t = useI18n()
  return <ChipBar endPadding={space.small} value={type} items={[
    { id: 'music', label: t('search_type_music') },
    { id: 'songlist', label: t('search_type_songlist') },
  ]} onChange={id => { if (id == 'music' || id == 'songlist') onChange(id) }} />
}
