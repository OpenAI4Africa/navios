'use client'

import dynamic from 'next/dynamic'

const Playground = dynamic(() => import('./Playground'), {
  ssr: false,
  loading: () => (
    <div className="pt-14 h-screen flex items-center justify-center">
      <div className="flex items-center gap-2.5 text-dim text-sm">
        <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
          <circle cx={12} cy={12} r={10} stroke="currentColor" strokeWidth={2} strokeDasharray="31.4 31.4" />
        </svg>
        Loading playground…
      </div>
    </div>
  ),
})

export default function PlaygroundLoader() {
  return <Playground />
}
