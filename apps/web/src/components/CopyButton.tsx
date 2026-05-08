'use client'

import { useState } from 'react'

export default function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)

  function copy() {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  return (
    <button
      onClick={copy}
      className="ml-auto p-1 rounded hover:bg-overlay/10 transition-colors cursor-pointer"
      aria-label="Copy code"
    >
      {copied ? (
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={2} className="w-3.5 h-3.5 text-accent">
          <path d="M3 8.5l3.5 3.5 6.5-8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : (
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-3.5 h-3.5 text-dim hover:text-muted-2 transition-colors">
          <rect x={5} y={5} width={8} height={8} rx={1.5} />
          <path d="M3 11V3.5A1.5 1.5 0 014.5 2H11" strokeLinecap="round" />
        </svg>
      )}
    </button>
  )
}
