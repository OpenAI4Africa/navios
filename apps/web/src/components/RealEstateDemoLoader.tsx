'use client'

import dynamic from 'next/dynamic'

const RealEstateDemo = dynamic(() => import('./RealEstateDemo'), { ssr: false })

export default function RealEstateDemoLoader() {
  return <RealEstateDemo />
}
