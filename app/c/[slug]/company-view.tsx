'use client'

import { useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { CopySummaryButton } from '@/components/copy-summary-button'
import { formatCompanySummary, formatTime } from '@/lib/format'

interface SectionSummary {
  id: string
  name: string
  total_strength: number
  latest_report: {
    submitted_at: string
    current_strength: number
    ooc_count: number
    mc_count: number
    total_strength: number
  } | null
}

interface PlatoonSummary {
  id: string
  name: string
  access_slug: string
  sections: SectionSummary[]
}

interface CompanyViewProps {
  event: { name: string; unit_name: string; formation: string }
  platoons: PlatoonSummary[]
}

export function CompanyView({ event, platoons }: CompanyViewProps) {
  const router = useRouter()
  const refresh = useCallback(() => router.refresh(), [router])

  useEffect(() => {
    const supabase = createClient()
    const channel = supabase
      .channel('company-view')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'strength_reports' }, refresh)
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [refresh])

  const totalCurr = platoons.flatMap(p => p.sections).reduce((a, s) => a + (s.latest_report?.current_strength ?? 0), 0)
  const totalOoc = platoons.flatMap(p => p.sections).reduce((a, s) => a + (s.latest_report?.ooc_count ?? 0), 0)
  const totalMc = platoons.flatMap(p => p.sections).reduce((a, s) => a + (s.latest_report?.mc_count ?? 0), 0)
  const totalStr = platoons.flatMap(p => p.sections).reduce((a, s) => a + s.total_strength, 0)

  const lastUpdate = platoons
    .flatMap(p => p.sections)
    .flatMap(s => s.latest_report ? [new Date(s.latest_report.submitted_at)] : [])
    .sort((a, b) => b.getTime() - a.getTime())[0]

  return (
    <div className="min-h-screen pb-8">
      <div className="sticky top-0 bg-white border-b border-gray-200 px-4 py-3 z-10">
        <div className="text-xs text-gray-400 uppercase tracking-wide">{event.unit_name}</div>
        <div className="flex items-center justify-between">
          <h1 className="font-bold text-gray-900">{event.formation} — Strength State</h1>
          <span className="flex items-center gap-1 text-xs text-green-600 font-medium">
            <span className="inline-block w-2 h-2 rounded-full bg-green-500"></span>
            Live
          </span>
        </div>
        {lastUpdate && (
          <div className="text-xs text-gray-400 mt-0.5">Last updated: {formatTime(lastUpdate.toISOString())}</div>
        )}
      </div>

      {/* Company totals */}
      <div className="mx-4 mt-4 bg-gray-900 text-white rounded-xl p-4">
        <div className="text-xs uppercase tracking-wide text-gray-400 mb-3">Company Total</div>
        <div className="grid grid-cols-4 text-center">
          {[
            { label: 'CURR', value: totalCurr },
            { label: 'OOC', value: totalOoc },
            { label: 'MC', value: totalMc },
            { label: `/${totalStr}`, value: totalCurr + totalOoc + totalMc },
          ].map(item => (
            <div key={item.label}>
              <div className="text-2xl font-bold">{item.value}</div>
              <div className="text-xs text-gray-400">{item.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Platoon rows */}
      <div className="p-4 space-y-3">
        <div className="text-xs text-gray-500 font-medium uppercase tracking-wide">Platoons</div>
        {platoons.map((pl) => {
          const curr = pl.sections.reduce((a, s) => a + (s.latest_report?.current_strength ?? 0), 0)
          const ooc = pl.sections.reduce((a, s) => a + (s.latest_report?.ooc_count ?? 0), 0)
          const mc = pl.sections.reduce((a, s) => a + (s.latest_report?.mc_count ?? 0), 0)
          const str = pl.sections.reduce((a, s) => a + s.total_strength, 0)
          const sReported = pl.sections.filter(s => s.latest_report).length

          return (
            <div key={pl.id} className="bg-white rounded-xl border border-gray-200 p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="font-bold text-gray-900">{pl.name}</span>
                <span className="text-xs text-gray-400">{sReported}/{pl.sections.length} sections</span>
              </div>
              <div className="grid grid-cols-4 text-center">
                {[
                  { label: 'CURR', value: curr },
                  { label: 'OOC', value: ooc },
                  { label: 'MC', value: mc },
                  { label: `/${str}`, value: curr + ooc + mc },
                ].map(item => (
                  <div key={item.label}>
                    <div className="text-lg font-bold text-gray-900">{item.value}</div>
                    <div className="text-xs text-gray-400">{item.label}</div>
                  </div>
                ))}
              </div>
              <div className="mt-3 space-y-1">
                {pl.sections.map(s => (
                  <div key={s.id} className="flex justify-between text-xs text-gray-500">
                    <span>{s.name}</span>
                    {s.latest_report
                      ? <span>{s.latest_report.current_strength} / {s.latest_report.ooc_count} OOC / {s.latest_report.mc_count} MC</span>
                      : <span className="text-gray-300">No report</span>
                    }
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>

      <div className="px-4">
        <CopySummaryButton
          getText={() => formatCompanySummary(event.formation, platoons.map(p => ({ name: p.name, sections: p.sections as any })))}
          label="Copy Company Summary"
        />
      </div>
    </div>
  )
}
