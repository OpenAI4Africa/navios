'use client'

import dynamic from 'next/dynamic'

const MapDemo = dynamic(() => import('./MapDemo'), { ssr: false })

export default function MapDemoLoader(props: {
  embedded?: boolean
  ctaHref?: string
  ctaLabel?: string
}) {
  return <MapDemo {...props} />
}
