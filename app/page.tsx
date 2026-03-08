'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { generateSlug } from '@/lib/slugs'

export default function HomePage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [form, setForm] = useState({
    unit_name: '',
    formation: '',
    name: '',
    start_date: '',
    end_date: '',
    platoon_count: '1',
    sections_per_platoon: '3',
  })

  function update(field: string, value: string) {
    setForm((f) => ({ ...f, [field]: value }))
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    const supabase = createClient()

    try {
      const adminSlug = generateSlug()
      const companySlug = generateSlug()
      const eventName = form.name || `${form.formation} ICT`

      const { data: event, error: eventErr } = await supabase
        .from('events')
        .insert({
          name: eventName,
          unit_name: form.unit_name,
          formation: form.formation,
          start_date: form.start_date,
          end_date: form.end_date,
          admin_slug: adminSlug,
          company_slug: companySlug,
        })
        .select()
        .single()

      if (eventErr) throw eventErr

      const platoonCount = parseInt(form.platoon_count)
      const sectionCount = parseInt(form.sections_per_platoon)

      for (let p = 1; p <= platoonCount; p++) {
        const { data: platoon, error: platErr } = await supabase
          .from('platoons')
          .insert({
            event_id: event.id,
            name: `${p} Platoon`,
            access_slug: generateSlug(),
          })
          .select()
          .single()

        if (platErr) throw platErr

        for (let s = 1; s <= sectionCount; s++) {
          const { error: secErr } = await supabase.from('sections').insert({
            platoon_id: platoon.id,
            name: `${s} Section`,
            access_slug: generateSlug(),
          })
          if (secErr) throw secErr
        }
      }

      const stored = JSON.parse(localStorage.getItem('saf_admin_events') || '[]')
      stored.unshift({ id: event.id, name: eventName, admin_slug: adminSlug })
      localStorage.setItem('saf_admin_events', JSON.stringify(stored.slice(0, 10)))

      router.push(`/admin/${event.id}`)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create tracker. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen p-6 space-y-8">
      <div className="pt-8">
        <h1 className="text-2xl font-bold text-gray-900">SAF Strength Tracker</h1>
        <p className="text-gray-500 mt-1 text-sm">
          Create a standing strength tracker for your ICT
        </p>
      </div>

      <form onSubmit={handleCreate} className="space-y-4">
        <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-4">
          <h2 className="font-bold text-gray-700 text-sm uppercase tracking-wide">
            Unit Details
          </h2>
          <div className="space-y-3">
            <div>
              <label className="block text-sm text-gray-600 mb-1">Unit Name</label>
              <input
                type="text"
                required
                placeholder="e.g. 45 SIR"
                value={form.unit_name}
                onChange={(e) => update('unit_name', e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
              />
            </div>
            <div>
              <label className="block text-sm text-gray-600 mb-1">Formation / Company</label>
              <input
                type="text"
                required
                placeholder="e.g. A Company"
                value={form.formation}
                onChange={(e) => update('formation', e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
              />
            </div>
            <div>
              <label className="block text-sm text-gray-600 mb-1">
                Event Name <span className="text-gray-400">(optional)</span>
              </label>
              <input
                type="text"
                placeholder="e.g. A Coy ICT Mar 2026"
                value={form.name}
                onChange={(e) => update('name', e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm text-gray-600 mb-1">Start Date</label>
                <input
                  type="date"
                  required
                  value={form.start_date}
                  onChange={(e) => update('start_date', e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">End Date</label>
                <input
                  type="date"
                  required
                  value={form.end_date}
                  onChange={(e) => update('end_date', e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-4">
          <h2 className="font-bold text-gray-700 text-sm uppercase tracking-wide">Structure</h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm text-gray-600 mb-1">Platoons</label>
              <select
                value={form.platoon_count}
                onChange={(e) => update('platoon_count', e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
              >
                {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm text-gray-600 mb-1">Sections each</label>
              <select
                value={form.sections_per_platoon}
                onChange={(e) => update('sections_per_platoon', e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
              >
                {[2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
          </div>
          <p className="text-xs text-gray-400">
            You can rename platoons/sections and add more after creation.
          </p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-4 bg-gray-900 text-white rounded-xl font-bold text-base hover:bg-gray-800 transition-colors disabled:opacity-50"
        >
          {loading ? 'Creating...' : 'Create Tracker'}
        </button>
      </form>
    </div>
  )
}
