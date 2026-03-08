import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { PlatoonDashboard } from './platoon-dashboard'

interface Props {
  params: Promise<{ slug: string }>
}

export default async function PlatoonPage({ params }: Props) {
  const { slug } = await params
  const supabase = await createClient()

  const { data: platoon } = await supabase
    .from('platoons')
    .select(`
      id, name, access_slug,
      event:events (name, unit_name, formation),
      sections (
        id, name, access_slug, total_strength,
        soldiers (id, rank, full_name, status, rtu_at, rtu_reason),
        strength_reports (
          id, submitted_by, submitted_at,
          current_strength, ooc_count, mc_count, total_strength,
          soldier_statuses (
            soldier_id, status, ooc_reason, mc_until_date,
            soldier:soldiers (rank, full_name)
          )
        )
      )
    `)
    .eq('access_slug', slug)
    .eq('sections.strength_reports.is_latest', true)
    .maybeSingle()

  if (!platoon) notFound()

  // Shape sections with RTU panel
  const sections = platoon.sections.map((s: any) => ({
    id: s.id,
    name: s.name,
    access_slug: s.access_slug,
    total_strength: s.total_strength,
    latest_report: s.strength_reports[0]
      ? {
          ...s.strength_reports[0],
          soldier_statuses: s.strength_reports[0].soldier_statuses.map((ss: any) => ({
            ...ss,
            rank: ss.soldier?.rank ?? '',
            full_name: ss.soldier?.full_name ?? '',
          })),
        }
      : null,
    rtu_soldiers: s.soldiers
      .filter((sol: any) => sol.status === 'rtu')
      .map((sol: any) => ({
        id: sol.id,
        rank: sol.rank,
        full_name: sol.full_name,
        rtu_at: sol.rtu_at,
        rtu_reason: sol.rtu_reason,
      })),
  }))

  const allRtu = sections.flatMap((s: any) =>
    s.rtu_soldiers.map((sol: any) => ({ ...sol, section_name: s.name }))
  )

  return (
    <PlatoonDashboard
      platoon={{
        id: platoon.id,
        name: platoon.name,
        event_name: (platoon.event as any).name,
        unit_name: (platoon.event as any).unit_name,
      }}
      sections={sections}
      rtuSoldiers={allRtu}
      sectionIds={sections.map((s: any) => s.id)}
    />
  )
}
