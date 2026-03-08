'use client'

import { useState } from 'react'

interface AdminSharePanelProps {
  event: any
  baseUrl: string
}

export function AdminSharePanel({ event, baseUrl }: AdminSharePanelProps) {
  const [copied, setCopied] = useState<string | null>(null)

  function copy(text: string, key: string) {
    navigator.clipboard.writeText(text)
    setCopied(key)
    setTimeout(() => setCopied(null), 2000)
  }

  function buildAllUrls() {
    const lines: string[] = [`*${event.name} — Access Links*`, '']
    lines.push(`OC (Company View): ${baseUrl}/c/${event.company_slug}`)
    lines.push('')
    for (const platoon of event.platoons) {
      lines.push(`*${platoon.name}*`)
      lines.push(`PS Dashboard: ${baseUrl}/p/${platoon.access_slug}`)
      for (const section of platoon.sections) {
        lines.push(`${section.name} (Sect IC): ${baseUrl}/s/${section.access_slug}`)
      }
      lines.push('')
    }
    return lines.join('\n')
  }

  return (
    <div className="space-y-3">
      <h2 className="font-bold text-gray-700 text-sm uppercase tracking-wide">Access URLs</h2>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
          <div>
            <div className="text-xs text-gray-500">Company OC (read-only)</div>
            <div className="text-sm font-mono text-gray-700 truncate max-w-[220px]">
              /c/{event.company_slug}
            </div>
          </div>
          <button
            onClick={() => copy(`${baseUrl}/c/${event.company_slug}`, 'oc')}
            className="text-xs font-medium text-gray-900 underline"
          >
            {copied === 'oc' ? 'Copied!' : 'Copy'}
          </button>
        </div>

        {event.platoons.map((platoon: any) => (
          <div key={platoon.id} className="border-b border-gray-100 last:border-0">
            <div className="px-4 py-3 bg-gray-50 flex items-center justify-between">
              <div>
                <div className="text-xs text-gray-500">{platoon.name} — PS Dashboard</div>
                <div className="text-sm font-mono text-gray-700 truncate max-w-[220px]">
                  /p/{platoon.access_slug}
                </div>
              </div>
              <button
                onClick={() => copy(`${baseUrl}/p/${platoon.access_slug}`, platoon.id)}
                className="text-xs font-medium text-gray-900 underline"
              >
                {copied === platoon.id ? 'Copied!' : 'Copy'}
              </button>
            </div>

            {platoon.sections.map((section: any) => (
              <div key={section.id} className="px-4 py-2.5 pl-8 flex items-center justify-between border-t border-gray-100">
                <div>
                  <div className="text-xs text-gray-500">{section.name} — Section IC</div>
                  <div className="text-sm font-mono text-gray-600 truncate max-w-[200px]">
                    /s/{section.access_slug}
                  </div>
                </div>
                <button
                  onClick={() => copy(`${baseUrl}/s/${section.access_slug}`, section.id)}
                  className="text-xs font-medium text-gray-900 underline"
                >
                  {copied === section.id ? 'Copied!' : 'Copy'}
                </button>
              </div>
            ))}
          </div>
        ))}
      </div>

      <button
        onClick={() => copy(buildAllUrls(), 'all')}
        className="w-full py-3 rounded-xl bg-gray-900 text-white font-semibold text-sm hover:bg-gray-800 transition-colors"
      >
        {copied === 'all' ? '✓ All URLs copied' : 'Copy All URLs (for WhatsApp/Signal)'}
      </button>
    </div>
  )
}
