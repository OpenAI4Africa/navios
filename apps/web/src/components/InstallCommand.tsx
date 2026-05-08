'use client'

import { useState } from 'react'

export default function InstallCommand() {
  const [copied, setCopied] = useState(false)
  const cmd = 'npm install @navios-sdk/web'

  function copy() {
    navigator.clipboard.writeText(cmd).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  return (
    <button
      onClick={copy}
      className="inline-flex items-center gap-3 px-4 py-2 rounded-lg bg-surface border border-border hover:border-border-2 transition-all group cursor-pointer"
    >
      <span className="text-accent/60 text-xs font-mono">$</span>
      <span className="text-[13px] text-muted-2 font-mono">{cmd}</span>
      <span className="text-muted group-hover:text-muted-2 transition-colors ml-1">
        {copied ? (
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={2} className="w-3.5 h-3.5 text-accent">
            <path d="M3 8.5l3.5 3.5 6.5-8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-3.5 h-3.5">
            <rect x={5} y={5} width={8} height={8} rx={1.5} />
            <path d="M3 11V3.5A1.5 1.5 0 014.5 2H11" strokeLinecap="round" />
          </svg>
        )}
      </span>
    </button>
  )
}
