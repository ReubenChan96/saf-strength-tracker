'use client'

import { SoldierStatus } from '@/lib/supabase/types'

interface SoldierRowProps {
  soldier: { id: string; rank: string; full_name: string }
  currentStatus: {
    status: SoldierStatus
    ooc_reason?: string
    mc_until_date?: string
  } | null
  onChange: (update: {
    soldier_id: string
    status: SoldierStatus
    ooc_reason?: string
    mc_until_date?: string
  }) => void
}

export function SoldierRow({ soldier, currentStatus, onChange }: SoldierRowProps) {
  const status = currentStatus?.status ?? null
  const oocReason = currentStatus?.ooc_reason ?? ''
  const mcDate = currentStatus?.mc_until_date ?? ''

  function setStatus(s: SoldierStatus) {
    onChange({
      soldier_id: soldier.id,
      status: s,
      ooc_reason: s === 'ooc' ? oocReason : undefined,
      mc_until_date: s === 'mc' ? mcDate : undefined,
    })
  }

  function setOocReason(reason: string) {
    onChange({ soldier_id: soldier.id, status: 'ooc', ooc_reason: reason })
  }

  function setMcDate(date: string) {
    onChange({ soldier_id: soldier.id, status: 'mc', mc_until_date: date })
  }

  const base = 'flex-1 py-3 text-sm font-semibold rounded transition-colors focus:outline-none'
  const active = (s: SoldierStatus) =>
    status === s
      ? s === 'present'
        ? 'bg-green-600 text-white'
        : s === 'ooc'
        ? 'bg-amber-500 text-white'
        : 'bg-red-500 text-white'
      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'

  return (
    <div className="border border-gray-200 rounded-lg p-3 space-y-2 bg-white">
      <div className="flex items-center justify-between">
        <span className="font-medium text-gray-900 text-sm">
          <span className="text-gray-500 mr-1">{soldier.rank}</span>
          {soldier.full_name}
        </span>
        {!status && (
          <span className="text-xs text-red-500 font-medium">Unset</span>
        )}
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setStatus('present')}
          className={`${base} ${active('present')}`}
        >
          Present
        </button>
        <button
          type="button"
          onClick={() => setStatus('ooc')}
          className={`${base} ${active('ooc')}`}
        >
          OOC
        </button>
        <button
          type="button"
          onClick={() => setStatus('mc')}
          className={`${base} ${active('mc')}`}
        >
          MC
        </button>
      </div>

      {status === 'ooc' && (
        <input
          type="text"
          placeholder="Reason (e.g. Medical appt)"
          value={oocReason}
          maxLength={100}
          onChange={(e) => setOocReason(e.target.value)}
          className="w-full border border-amber-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
        />
      )}

      {status === 'mc' && (
        <div className="space-y-1">
          <label className="text-xs text-gray-500">MC until</label>
          <input
            type="date"
            value={mcDate}
            min={new Date().toISOString().split('T')[0]}
            onChange={(e) => setMcDate(e.target.value)}
            className="w-full border border-red-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-400"
          />
        </div>
      )}
    </div>
  )
}
