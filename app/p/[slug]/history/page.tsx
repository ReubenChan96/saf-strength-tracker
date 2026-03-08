import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { formatTime, formatDate } from '@/lib/format'

interface Props {
  params: Promise<{ slug: string }>
}

export default async function PlatoonHistoryPage({ params }: Props) {
  const { slug } = await params
  const supabase = await createClient()

  const { data: platoon } = await supabase
    .from('platoons')
    .select('id, name, access_slug, event:events(unit_name)')
    .eq('access_slug', slug)
    .maybeSingle()

  if (!platoon) notFound()

  const { data: sections } = await supabase
    .from('sections')
    .select('id, name')
    .eq('platoon_id', platoon.id)

  const sectionIds = sections?.map((s) => s.id) ?? []
  const sectionMap = Object.fromEntries(sections?.map((s) => [s.id, s.name]) ?? [])

  const { data: reports } = await supabase
    .from('strength_reports')
    .select(`
      id, section_id, submitted_by, submitted_at,
      current_strength, ooc_count, mc_count, total_strength,
      soldier_statuses (
        status, ooc_reason, mc_until_date,
        soldier:soldiers (rank, full_name)
      )
    `)
    .in('section_id', sectionIds)
    .order('submitted_at', { ascending: false })
    .limit(100)

  // Group by date
  const grouped: Record<string, typeof reports> = {}
  for (const r of reports ?? []) {
    const date = new Date(r.submitted_at).toDateString()
    if (!grouped[date]) grouped[date] = []
    grouped[date]!.push(r)
  }

  return (
    <div className="min-h-screen p-6 space-y-6">
      <div className="pt-4">
        <Link href={`/p/${platoon.access_slug}`} className="text-sm text-gray-500 underline">
          ← Dashboard
        </Link>
        <h1 className="text-xl font-bold text-gray-900 mt-2">{platoon.name} — History</h1>
        <p className="text-sm text-gray-500">{(platoon.event as any).unit_name}</p>
      </div>

      {Object.entries(grouped).length === 0 && (
        <div className="text-center text-gray-400 py-12">No reports yet.</div>
      )}

      {Object.entries(grouped).map(([date, dateReports]) => (
        <div key={date}>
          <div className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">
            {new Date(date).toLocaleDateString('en-SG', {
              weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
            })}
          </div>
          <div className="space-y-2">
            {dateReports!.map((r) => {
              const oocSoldiers = r.soldier_statuses.filter((ss: any) => ss.status === 'ooc')
              const mcSoldiers = r.soldier_statuses.filter((ss: any) => ss.status === 'mc')
              return (
                <div key={r.id} className="bg-white rounded-xl border border-gray-200 p-4">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-gray-900 text-sm">
                      {sectionMap[r.section_id] ?? 'Unknown Section'}
                    </span>
                    <span className="text-xs text-gray-400">
                      {formatTime(r.submitted_at)}
                    </span>
                  </div>
                  <div className="text-xs text-gray-500 mb-2">by {r.submitted_by}</div>
                  <div className="text-sm text-gray-700">
                    Curr {r.current_strength} / OOC {r.ooc_count} / MC {r.mc_count}
                  </div>
                  {oocSoldiers.map((ss: any, i: number) => (
                    <div key={i} className="text-xs text-amber-700 mt-1">
                      OOC: {ss.soldier?.rank} {ss.soldier?.full_name}
                      {ss.ooc_reason && ` — ${ss.ooc_reason}`}
                    </div>
                  ))}
                  {mcSoldiers.map((ss: any, i: number) => (
                    <div key={i} className="text-xs text-red-700 mt-1">
                      MC: {ss.soldier?.rank} {ss.soldier?.full_name}
                      {ss.mc_until_date && ` — until ${ss.mc_until_date}`}
                    </div>
                  ))}
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
