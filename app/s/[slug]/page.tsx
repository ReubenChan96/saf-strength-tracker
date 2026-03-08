import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { SectionIcView } from './section-ic-view'

interface Props {
  params: Promise<{ slug: string }>
}

export default async function SectionPage({ params }: Props) {
  const { slug } = await params
  const supabase = await createClient()

  const { data: section } = await supabase
    .from('sections')
    .select(`
      id, name, total_strength,
      platoon:platoons (
        name,
        event:events (name, unit_name)
      ),
      soldiers (id, rank, full_name, sort_order, status),
      strength_reports (
        id, submitted_by, submitted_at, current_strength, ooc_count, mc_count,
        soldier_statuses (soldier_id, status, ooc_reason, mc_until_date)
      )
    `)
    .eq('access_slug', slug)
    .eq('soldiers.status', 'active')
    .eq('strength_reports.is_latest', true)
    .maybeSingle()

  if (!section) notFound()

  const soldiers = [...section.soldiers].sort(
    (a: any, b: any) => a.sort_order - b.sort_order
  )
  const latestReport = section.strength_reports[0] ?? null

  return (
    <SectionIcView
      section={{
        id: section.id,
        name: section.name,
        total_strength: section.total_strength,
        platoon_name: (section.platoon as any).name,
        unit_name: (section.platoon as any).event.unit_name,
        event_name: (section.platoon as any).event.name,
      }}
      soldiers={soldiers}
      latestReport={latestReport}
    />
  )
}
