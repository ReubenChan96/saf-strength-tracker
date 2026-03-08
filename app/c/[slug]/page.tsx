import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { CompanyView } from './company-view'

interface Props {
  params: Promise<{ slug: string }>
}

export default async function CompanyPage({ params }: Props) {
  const { slug } = await params
  const supabase = await createClient()

  const { data: event } = await supabase
    .from('events')
    .select(`
      id, name, unit_name, formation,
      platoons (
        id, name, access_slug,
        sections (
          id, name, total_strength,
          strength_reports (
            submitted_at, current_strength, ooc_count, mc_count, total_strength
          ),
          soldiers (id, status)
        )
      )
    `)
    .eq('company_slug', slug)
    .eq('platoons.sections.strength_reports.is_latest', true)
    .maybeSingle()

  if (!event) notFound()

  const platoons = event.platoons.map((pl: any) => ({
    id: pl.id,
    name: pl.name,
    access_slug: pl.access_slug,
    sections: pl.sections.map((s: any) => ({
      id: s.id,
      name: s.name,
      total_strength: s.total_strength,
      latest_report: s.strength_reports[0] ?? null,
      sections_reported: s.strength_reports.length > 0 ? 1 : 0,
    })),
  }))

  return (
    <CompanyView
      event={{ name: event.name, unit_name: event.unit_name, formation: event.formation }}
      platoons={platoons}
    />
  )
}
