'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

interface Soldier {
  id: string
  rank: string
  full_name: string
  sort_order: number
  status: string
  rtu_at: string | null
  rtu_reason: string | null
}

interface NamelistManagerProps {
  sectionId: string
  activeSoldiers: Soldier[]
  rtuSoldiers: Soldier[]
}

function parseBulkInput(raw: string): { rank: string; full_name: string }[] {
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split(/\s+/)
      const rank = parts[0].toUpperCase()
      const full_name = parts.slice(1).join(' ').toUpperCase()
      return { rank, full_name }
    })
    .filter((s) => s.rank && s.full_name)
}

export function NamelistManager({ sectionId, activeSoldiers, rtuSoldiers }: NamelistManagerProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [bulkText, setBulkText] = useState('')
  const [preview, setPreview] = useState<{ rank: string; full_name: string }[]>([])
  const [saving, setSaving] = useState(false)
  const [rtuTarget, setRtuTarget] = useState<Soldier | null>(null)
  const [rtuReason, setRtuReason] = useState('')
  const [error, setError] = useState('')

  function handlePreview() {
    setPreview(parseBulkInput(bulkText))
  }

  async function handleBulkSave() {
    if (!preview.length) return
    setSaving(true)
    setError('')
    const supabase = createClient()
    try {
      const rows = preview.map((s, i) => ({
        section_id: sectionId,
        rank: s.rank,
        full_name: s.full_name,
        sort_order: activeSoldiers.length + i,
      }))
      const { error: err } = await supabase.from('soldiers').insert(rows)
      if (err) throw err
      setBulkText('')
      setPreview([])
      startTransition(() => router.refresh())
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save')
    } finally {
      setSaving(false)
    }
  }

  async function handleRtu() {
    if (!rtuTarget) return
    setSaving(true)
    setError('')
    const supabase = createClient()
    try {
      const { error: err } = await supabase.rpc('rtu_soldier', {
        p_soldier_id: rtuTarget.id,
        p_rtu_reason: rtuReason || null,
      })
      if (err) throw err
      setRtuTarget(null)
      setRtuReason('')
      startTransition(() => router.refresh())
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to RTU')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(soldierId: string) {
    const supabase = createClient()
    const { error: err } = await supabase.from('soldiers').delete().eq('id', soldierId)
    if (!err) startTransition(() => router.refresh())
  }

  return (
    <div className="space-y-6">
      {/* Active namelist */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-bold text-gray-800">Active Namelist ({activeSoldiers.length})</h2>
        </div>
        {activeSoldiers.length === 0 ? (
          <div className="px-4 py-6 text-center text-gray-400 text-sm">
            No soldiers yet. Add below.
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {activeSoldiers.map((s) => (
              <div key={s.id} className="px-4 py-2.5 flex items-center justify-between">
                <span className="text-sm text-gray-800">
                  <span className="text-gray-500 mr-1">{s.rank}</span>
                  {s.full_name}
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => setRtuTarget(s)}
                    className="text-xs text-amber-600 font-medium underline"
                  >
                    RTU
                  </button>
                  <button
                    onClick={() => handleDelete(s.id)}
                    className="text-xs text-red-500 font-medium underline"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bulk add */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
        <h2 className="font-bold text-gray-800">Add Soldiers</h2>
        <p className="text-xs text-gray-500">One per line: RANK FULL NAME (e.g. 3SG TAN AH KOW)</p>
        <textarea
          value={bulkText}
          onChange={(e) => setBulkText(e.target.value)}
          placeholder={'3SG TAN AH KOW\nCPL LEE BOON KENG\nPFC GOH WEI LIANG'}
          rows={6}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-gray-800"
        />
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handlePreview}
            className="flex-1 py-2.5 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Preview
          </button>
          <button
            type="button"
            onClick={handleBulkSave}
            disabled={!preview.length || saving}
            className="flex-1 py-2.5 bg-gray-900 rounded-lg text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-40"
          >
            {saving ? 'Saving...' : `Save ${preview.length} soldiers`}
          </button>
        </div>

        {preview.length > 0 && (
          <div className="bg-gray-50 rounded-lg p-3 space-y-1">
            <div className="text-xs font-medium text-gray-600 mb-2">Preview:</div>
            {preview.map((s, i) => (
              <div key={i} className="text-sm text-gray-700 font-mono">
                {s.rank} {s.full_name}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* RTU soldiers */}
      {rtuSoldiers.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100">
            <h2 className="font-bold text-gray-800">RTU&apos;d ({rtuSoldiers.length})</h2>
          </div>
          <div className="divide-y divide-gray-100">
            {rtuSoldiers.map((s) => (
              <div key={s.id} className="px-4 py-2.5">
                <div className="text-sm text-gray-500 line-through">
                  {s.rank} {s.full_name}
                </div>
                <div className="text-xs text-gray-400">
                  {s.rtu_at ? new Date(s.rtu_at).toLocaleDateString('en-SG') : ''}{' '}
                  {s.rtu_reason && `· ${s.rtu_reason}`}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* RTU confirmation modal */}
      {rtuTarget && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-6 z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-sm space-y-4">
            <h3 className="font-bold text-gray-900">RTU: {rtuTarget.rank} {rtuTarget.full_name}?</h3>
            <p className="text-sm text-gray-600">
              This soldier will be removed from active strength. This can be reversed by an admin.
            </p>
            <div>
              <label className="block text-sm text-gray-600 mb-1">Reason (optional)</label>
              <input
                type="text"
                value={rtuReason}
                onChange={(e) => setRtuReason(e.target.value)}
                placeholder="e.g. Personal, Medical, Family"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
              />
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => { setRtuTarget(null); setRtuReason('') }}
                className="flex-1 py-2.5 border border-gray-300 rounded-lg text-sm font-medium text-gray-700"
              >
                Cancel
              </button>
              <button
                onClick={handleRtu}
                disabled={saving}
                className="flex-1 py-2.5 bg-amber-500 text-white rounded-lg text-sm font-bold disabled:opacity-40"
              >
                {saving ? 'Processing...' : 'Confirm RTU'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
