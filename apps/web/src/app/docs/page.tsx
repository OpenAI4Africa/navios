import type { Metadata } from 'next'
import Documentation from '@/components/Documentation'

export const metadata: Metadata = {
  title: 'Documentation — naviOS',
  description:
    'Complete API reference and guides for the naviOS SDK. Geocoding, routing, search, map rendering, and more — all with zero configuration.',
}

export default function DocumentationPage() {
  return <Documentation />
}
