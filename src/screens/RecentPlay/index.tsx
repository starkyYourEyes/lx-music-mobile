import ListDetail from '../ListDetail'

export default function RecentPlay({ componentId }: { componentId: string }) {
  return <ListDetail componentId={componentId} params={{ kind: 'virtual', id: 'recent' }} />
}
