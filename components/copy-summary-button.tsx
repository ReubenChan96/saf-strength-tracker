'use client'

import { useState } from 'react'

interface CopySummaryButtonProps {
  getText: () => string
  label?: string
}

export function CopySummaryButton({ getText, label = 'Copy Summary Text' }: CopySummaryButtonProps) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(getText())
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      // Fallback for browsers that block clipboard API
      const text = getText()
      const el = document.createElement('textarea')
      el.value = text
      document.body.appendChild(el)
      el.select()
      document.execCommand('copy')
      document.body.removeChild(el)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="w-full py-3 rounded-lg border-2 border-gray-800 text-gray-800 font-semibold text-sm hover:bg-gray-800 hover:text-white transition-colors"
    >
      {copied ? '✓ Copied to clipboard' : label}
    </button>
  )
}
