'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { SoldierRow } from '@/components/soldier-row'
import { StrengthSummaryBar } from '@/components/strength-summary-bar'
import { SoldierStatus } from '@/lib/supabase/types'
import { formatTime, formatDate } from '@/lib/format'

interface SectionProps {
  id: string
  name: string
  total_strength: number
  platoon_name: string
  unit_name: string
  event_name: string
}

interface SoldierData {
  id: string
  rank: string
  full_name: string
  sort_order: number
  status: string
}

interface ReportData {
  id: string
  submitted_by: string
  submitted_at: string
  soldier_statuses: {
    soldier_id: string
    status: string
    ooc_reason: string | null
    mc_until_date: string | null
  }[]
}

interface SectionIcViewProps {
  section: SectionProps
  soldiers: SoldierData[]
  latestReport: ReportData | null
}

type StatusMap = Map<
  string,
  { status: SoldierStatus; ooc_reason?: string; mc_until_date?: string }
>

function buildInitialStatuses(soldiers: SoldierData[], report: ReportData | null): StatusMap {
  const map: StatusMap = new Map()
  if (report) {
    for (const ss of report.soldier_statuses) {
      map.set(ss.soldier_id, {
        status: ss.status as SoldierStatus,
        ooc_reason: ss.ooc_reason ?? undefined,
        mc_until_date: ss.mc_until_date ?? undefined,
      })
    }
  }
  return map
}

export function SectionIcView({ section, soldiers, latestReport }: SectionIcViewProps) {
  const [statuses, setStatuses] = useState<StatusMap>(() =>
    buildInitialStatuses(soldiers, latestReport)
  )
  const [submitterName, setSubmitterName] = useState('')
  const [showNameModal, setShowNameModal] = useState(false)
  const [nameInput, setNameInput] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [successMsg, setSuccessMsg] = useState('')
  const [error, setError] = useState('')

  const storageKey = `saf_section_ic_name_${section.id}`

  useEffect(() => {
    const saved = localStorage.getItem(storageKey)
    if (saved) {
      setSubmitterName(saved)
    } else {
      setShowNameModal(true)
    }
  }, [storageKey])

  function saveName() {
    if (!nameInput.trim()) return
    const name = nameInput.trim()
    localStorage.setItem(storageKey, name)
    setSubmitterName(name)
    setShowNameModal(false)
  }

  function handleStatusChange(update: {
    soldier_id: string
    status: SoldierStatus
    ooc_reason?: string
    mc_until_date?: string
  }) {
    setStatuses((prev) => {
      const next = new Map(prev)
      next.set(update.soldier_id, {
        status: update.status,
        ooc_reason: update.ooc_reason,
        mc_until_date: update.mc_until_date,
      })
      return next
    })
  }

  const counts = { current: 0, ooc: 0, mc: 0 }
  for (const v of statuses.values()) {
    if (v.status === 'present') counts.current++
    else if (v.status === 'ooc') counts.ooc++
    else if (v.status === 'mc') counts.mc++
  }

  const allAccountedFor =
    statuses.size === soldiers.length &&
    soldiers.every((s) => {
      const st = statuses.get(s.id)
      if (!st) return false
      if (st.status === 'ooc' && !st.ooc_reason?.trim()) return false
      if (st.status === 'mc' && !st.mc_until_date) return false
      return true
    })

  async function handleSubmit() {
    if (!allAccountedFor || !submitterName) return
    setSubmitting(true)
    setError('')

    const payload = soldiers.map((s) => {
      const st = statuses.get(s.id)!
      return {
        soldier_id: s.id,
        status: st.status,
        ooc_reason: st.ooc_reason ?? null,
        mc_until_date: st.mc_until_date ?? null,
      }
    })

    const supabase = createClient()
    const { error: err } = await supabase.rpc('submit_strength_report', {
      p_section_id: section.id,
      p_submitted_by: submitterName,
      p_soldier_statuses: payload,
    })

    if (err) {
      setError(err.message)
    } else {
      const now = new Date()
      setSuccessMsg(`Updated at ${formatTime(now.toISOString())}, ${formatDate(now.toISOString())} — by ${submitterName}`)
      setTimeout(() => setSuccessMsg(''), 4000)
    }
    setSubmitting(false)
  }

  return (
    <div className="min-h-screen pb-44">
      {/* Header */}
      <div className="sticky top-0 bg-white border-b border-gray-200 px-4 py-3 z-10">
        <div className="text-xs text-gray-400 uppercase tracking-wide">{section.unit_name}</div>
        <div className="font-bold text-gray-900">
          {section.platoon_name} &middot; {section.name}
        </div>
        {latestReport && (
          <div className="text-xs text-gray-400 mt-0.5">
            Last updated {formatTime(latestReport.submitted_at)},{' '}
            {formatDate(latestReport.submitted_at)} by {latestReport.submitted_by}
          </div>
        )}
      </div>

      {/* Success message */}
      {successMsg && (
        <div className="mx-4 mt-3 bg-green-50 border border-green-200 rounded-lg p-3 text-sm text-green-800 font-medium">
          {successMsg}
        </div>
      )}

      {error && (
        <div className="mx-4 mt-3 bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Namelist */}
      <div className="p-4 space-y-2">
        <div className="text-xs text-gray-500 font-medium uppercase tracking-wide mb-3">
          Namelist — {soldiers.length} soldiers
        </div>
        {soldiers.map((soldier) => (
          <SoldierRow
            key={soldier.id}
            soldier={soldier}
            currentStatus={statuses.get(soldier.id) ?? null}
            onChange={handleStatusChange}
          />
        ))}
      </div>

      {/* Sticky footer */}
      <StrengthSummaryBar
        current={counts.current}
        ooc={counts.ooc}
        mc={counts.mc}
        total={section.total_strength}
        allAccountedFor={allAccountedFor}
        onSubmit={handleSubmit}
        submitting={submitting}
        submitterName={submitterName}
      />

      {/* Name modal */}
      {showNameModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-6 z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-sm space-y-4">
            <h3 className="font-bold text-gray-900">Who are you?</h3>
            <p className="text-sm text-gray-500">
              Your name will appear on submissions so the PS knows who reported.
            </p>
            <input
              type="text"
              placeholder="e.g. 3SG Tan Ah Kow"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && saveName()}
              className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
              autoFocus
            />
            <button
              onClick={saveName}
              disabled={!nameInput.trim()}
              className="w-full py-3 bg-gray-900 text-white rounded-lg font-bold disabled:opacity-40"
            >
              Confirm
            </button>
          </div>
        </div>
      )}

      {/* Change name link */}
      {submitterName && !showNameModal && (
        <div className="px-4 pb-2 text-center">
          <button
            onClick={() => { setNameInput(submitterName); setShowNameModal(true) }}
            className="text-xs text-gray-400 underline"
          >
            Change name
          </button>
        </div>
      )}
    </div>
  )
}
