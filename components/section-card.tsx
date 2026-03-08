'use client'

import { useState } from 'react'
import { SectionWithReport } from '@/lib/supabase/types'
import { formatDate, formatTime } from '@/lib/format'

interface SectionCardProps {
  section: SectionWithReport
  staleThresholdHours?: number
}

function isStale(submittedAt: string, hours: number): boolean {
  const diff = Date.now() - new Date(submittedAt).getTime()
  return diff > hours * 60 * 60 * 1000
}

export function SectionCard({ section, staleThresholdHours = 2 }: SectionCardProps) {
  const [expanded, setExpanded] = useState(false)
  const r = section.latest_report

  const hasReport = !!r
  const stale = hasReport && isStale(r!.submitted_at, staleThresholdHours)

  return (
    <div className="border border-gray-200 rounded-lg bg-white overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-4 py-3 flex items-center justify-between text-left"
      >
        <div>
          <div className="font-bold text-gray-900">{section.name.toUpperCase()}</div>
          {hasReport ? (
            <div className="text-sm text-gray-600 mt-0.5">
              Curr: {r!.current_strength} &middot; OOC: {r!.ooc_count} &middot; MC:{' '}
              {r!.mc_count}
            </div>
          ) : (
            <div className="text-sm text-gray-400 mt-0.5">No report yet</div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {hasReport ? (
            <span
              className={`text-xs font-semibold px-2 py-1 rounded-full ${
                stale
                  ? 'bg-amber-100 text-amber-700'
                  : 'bg-green-100 text-green-700'
              }`}
            >
              {stale ? '⏳' : '✓'}{' '}
              {formatTime(r!.submitted_at)}
            </span>
          ) : (
            <span className="text-xs font-semibold px-2 py-1 rounded-full bg-gray-100 text-gray-500">
              Pending
            </span>
          )}
          <span className="text-gray-400">{expanded ? '▲' : '▼'}</span>
        </div>
      </button>

      {expanded && hasReport && (
        <div className="border-t border-gray-100 px-4 py-3 space-y-3 bg-gray-50">
          <div className="text-xs text-gray-500">
            Submitted by {r!.submitted_by} at {formatTime(r!.submitted_at)},{' '}
            {formatDate(r!.submitted_at)}
          </div>

          {r!.soldier_statuses.filter((s) => s.status === 'present').length > 0 && (
            <div>
              <div className="text-xs font-bold text-green-700 mb-1">
                PRESENT ({r!.current_strength})
              </div>
              <div className="space-y-0.5">
                {r!.soldier_statuses
                  .filter((s) => s.status === 'present')
                  .map((s) => (
                    <div key={s.soldier_id} className="text-sm text-gray-700">
                      {s.rank} {s.full_name}
                    </div>
                  ))}
              </div>
            </div>
          )}

          {r!.soldier_statuses.filter((s) => s.status === 'ooc').length > 0 && (
            <div>
              <div className="text-xs font-bold text-amber-700 mb-1">
                OUT OF CAMP ({r!.ooc_count})
              </div>
              <div className="space-y-1">
                {r!.soldier_statuses
                  .filter((s) => s.status === 'ooc')
                  .map((s) => (
                    <div key={s.soldier_id} className="text-sm">
                      <span className="text-gray-700">
                        {s.rank} {s.full_name}
                      </span>
                      {s.ooc_reason && (
                        <span className="text-gray-500 ml-2">— {s.ooc_reason}</span>
                      )}
                    </div>
                  ))}
              </div>
            </div>
          )}

          {r!.soldier_statuses.filter((s) => s.status === 'mc').length > 0 && (
            <div>
              <div className="text-xs font-bold text-red-700 mb-1">
                MC / ATTEND C ({r!.mc_count})
              </div>
              <div className="space-y-1">
                {r!.soldier_statuses
                  .filter((s) => s.status === 'mc')
                  .map((s) => (
                    <div key={s.soldier_id} className="text-sm">
                      <span className="text-gray-700">
                        {s.rank} {s.full_name}
                      </span>
                      {s.mc_until_date && (
                        <span className="text-gray-500 ml-2">
                          — MC until {s.mc_until_date}
                        </span>
                      )}
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
