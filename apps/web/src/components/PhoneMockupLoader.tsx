'use client'

import dynamic from 'next/dynamic'

const PhoneMockup = dynamic(() => import('./PhoneMockup'), {
  ssr: false,
  loading: () => (
    <div className="flex-shrink-0" style={{ width: 320, height: 680 }}>
      <div className="h-full w-full rounded-[50px] bg-[#1a1a1a] animate-pulse" />
    </div>
  ),
})

export default function PhoneMockupLoader() {
  return <PhoneMockup />
}
