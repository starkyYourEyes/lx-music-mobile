import type { ReactNode } from 'react'
import { SectionHeader } from '@/components/ui/SectionHeader'

export default function Section({ title, children }: { title: string, children: ReactNode }) {
  return <><SectionHeader title={title} />{children}</>
}
