import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { AdminSharePanel } from './admin-share-panel'

interface Props {
  params: Promise<{ eventId: string }>
}

export default async function AdminPage({ params }: Props) {
  const { eventId } = await params
  const supabase = await createClient()

  const { data: event } = await supabase
    .from('events')
    .select(`
      *,
      platoons (
        *,
        sections (
          id, name, access_slug, total_strength,
          soldiers (id, status)
        )
      )
    `)
    .eq('id', eventId)
    .single()

  if (!event) notFound()

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'

  return (
    <div className="min-h-screen p-6 space-y-6">
      <div className="pt-4">
        <div className="text-xs text-gray-400 uppercase tracking-wide font-medium">Admin</div>
        <h1 className="text-xl font-bold text-gray-900 mt-1">{event.name}</h1>
        <p className="text-sm text-gray-500">{event.unit_name} · {event.formation}</p>
        <p className="text-xs text-gray-400 mt-1">
          {event.start_date} → {event.end_date}
        </p>
      </div>

      <div className="space-y-3">
        <h2 className="font-bold text-gray-700 text-sm uppercase tracking-wide">Structure</h2>
        {event.platoons.map((platoon: any) => {
          const activeSoldiers = platoon.sections.reduce(
            (sum: number, s: any) => sum + s.soldiers.filter((sol: any) => sol.status === 'active').length,
            0
          )
          return (
            <div key={platoon.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
                <span className="font-bold text-gray-900">{platoon.name}</span>
                <span className="text-xs text-gray-500">{activeSoldiers} active soldiers</span>
              </div>
              <div className="divide-y divide-gray-100">
                {platoon.sections.map((section: any) => {
                  const active = section.soldiers.filter((s: any) => s.status === 'active').length
                  return (
                    <div key={section.id} className="px-4 py-3 flex items-center justify-between">
                      <div>
                        <span className="text-sm font-medium text-gray-800">{section.name}</span>
                        <span className="text-xs text-gray-400 ml-2">
                          {active === 0 ? (
                            <span className="text-amber-600 font-medium">No namelist — set up needed</span>
                          ) : (
                            `${active} soldiers`
                          )}
                        </span>
                      </div>
                      <Link
                        href={`/admin/${eventId}/namelist/${section.id}`}
                        className="text-xs font-medium text-gray-900 underline"
                      >
                        Manage
                      </Link>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      <AdminSharePanel event={event} baseUrl={baseUrl} />
    </div>
  )
}
