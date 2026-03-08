'use client'

import { useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { SectionCard } from '@/components/section-card'
import { CopySummaryButton } from '@/components/copy-summary-button'
import { formatPlatoonSummary, formatTime } from '@/lib/format'
import { SectionWithReport } from '@/lib/supabase/types'
import Link from 'next/link'

interface PlatoonDashboardProps {
  platoon: { id: string; name: string; event_name: string; unit_name: string }
  sections: SectionWithReport[]
  rtuSoldiers: {
    id: string
    rank: string
    full_name: string
    section_name: string
    rtu_at: string
    rtu_reason: string | null
  }[]
  sectionIds: string[]
}

export function PlatoonDashboard({ platoon, sections, rtuSoldiers, sectionIds }: PlatoonDashboardProps) {
  const router = useRouter()

  const refresh = useCallback(() => {
    router.refresh()
  }, [router])

  useEffect(() => {
    const supabase = createClient()
    const channel = supabase
      .channel(`platoon-${platoon.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'strength_reports',
        },
        (payload: any) => {
          if (sectionIds.includes(payload.new.section_id)) {
            refresh()
          }
        }
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [platoon.id, sectionIds, refresh])

  const totalCurr = sections.reduce((a, s) => a + (s.latest_report?.current_strength ?? 0), 0)
  const totalOoc = sections.reduce((a, s) => a + (s.latest_report?.ooc_count ?? 0), 0)
  const totalMc = sections.reduce((a, s) => a + (s.latest_report?.mc_count ?? 0), 0)
  const totalStr = sections.reduce((a, s) => a + s.total_strength, 0)
  const reported = sections.filter((s) => !!s.latest_report).length
  const lastUpdate = sections
    .flatMap((s) => (s.latest_report ? [new Date(s.latest_report.submitted_at)] : []))
    .sort((a, b) => b.getTime() - a.getTime())[0]

  return (
    <div className="min-h-screen pb-8">
      {/* Header */}
      <div className="sticky top-0 bg-white border-b border-gray-200 px-4 py-3 z-10">
        <div className="text-xs text-gray-400 uppercase tracking-wide">{platoon.unit_name}</div>
        <div className="flex items-center justify-between">
          <h1 className="font-bold text-gray-900">{platoon.name} — Strength State</h1>
          <span className="flex items-center gap-1 text-xs text-green-600 font-medium">
            <span className="inline-block w-2 h-2 rounded-full bg-green-500"></span>
            Live
          </span>
        </div>
        {lastUpdate && (
          <div className="text-xs text-gray-400 mt-0.5">
            Last updated: {formatTime(lastUpdate.toISOString())}
          </div>
        )}
      </div>

      {/* Platoon totals */}
      <div className="mx-4 mt-4 bg-gray-900 text-white rounded-xl p-4">
        <div className="text-xs uppercase tracking-wide text-gray-400 mb-3">Platoon Total</div>
        <div className="grid grid-cols-4 text-center">
          {[
            { label: 'CURR', value: totalCurr },
            { label: 'OOC', value: totalOoc },
            { label: 'MC', value: totalMc },
            { label: `/${totalStr}`, value: totalCurr + totalOoc + totalMc },
          ].map((item) => (
            <div key={item.label}>
              <div className="text-2xl font-bold">{item.value}</div>
              <div className="text-xs text-gray-400">{item.label}</div>
            </div>
          ))}
        </div>
        <div className="mt-3 text-center text-xs text-gray-400">
          {reported}/{sections.length} sections reported
        </div>
      </div>

      {/* Section cards */}
      <div className="p-4 space-y-2">
        <div className="text-xs text-gray-500 font-medium uppercase tracking-wide mb-3">Sections</div>
        {sections.map((section) => (
          <SectionCard key={section.id} section={section} />
        ))}
      </div>

      {/* RTU panel */}
      {rtuSoldiers.length > 0 && (
        <div className="mx-4 mb-4">
          <div className="text-xs text-gray-500 font-medium uppercase tracking-wide mb-2">
            RTU&apos;d During ICT ({rtuSoldiers.length})
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded-xl overflow-hidden">
            {rtuSoldiers.map((s) => (
              <div key={s.id} className="px-4 py-2.5 border-b border-amber-100 last:border-0">
                <div className="text-sm font-medium text-gray-800">
                  {s.rank} {s.full_name}
                  <span className="text-gray-500 font-normal ml-2">({s.section_name})</span>
                </div>
                <div className="text-xs text-gray-500">
                  {new Date(s.rtu_at).toLocaleDateString('en-SG', { day: 'numeric', month: 'short' })}
                  {s.rtu_reason && ` · ${s.rtu_reason}`}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="px-4 space-y-3">
        <CopySummaryButton
          getText={() => formatPlatoonSummary(platoon.name, sections)}
        />
        <Link
          href={`/p/${platoon.id}/history`}
          className="block text-center text-sm text-gray-500 underline"
        >
          View update history
        </Link>
      </div>
    </div>
  )
}
