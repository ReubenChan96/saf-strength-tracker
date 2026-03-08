import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { NamelistManager } from './namelist-manager'

interface Props {
  params: Promise<{ eventId: string; sectionId: string }>
}

export default async function NamelistPage({ params }: Props) {
  const { eventId, sectionId } = await params
  const supabase = await createClient()

  const { data: section } = await supabase
    .from('sections')
    .select(`
      id, name, total_strength,
      platoon:platoons (name, event:events (id, name, unit_name)),
      soldiers (id, rank, full_name, sort_order, status, rtu_at, rtu_reason)
    `)
    .eq('id', sectionId)
    .single()

  if (!section) notFound()

  const activeSoldiers = section.soldiers
    .filter((s: any) => s.status === 'active')
    .sort((a: any, b: any) => a.sort_order - b.sort_order)

  const rtuSoldiers = section.soldiers.filter((s: any) => s.status === 'rtu')

  return (
    <div className="min-h-screen p-6 space-y-6">
      <div className="pt-4">
        <Link href={`/admin/${eventId}`} className="text-sm text-gray-500 underline">
          ← Admin
        </Link>
        <h1 className="text-xl font-bold text-gray-900 mt-2">{section.name}</h1>
        <p className="text-sm text-gray-500">{(section.platoon as any).name}</p>
      </div>

      <NamelistManager
        sectionId={sectionId}
        activeSoldiers={activeSoldiers}
        rtuSoldiers={rtuSoldiers}
      />
    </div>
  )
}
