import type { Metadata } from 'next'
import MapDemoLoader from '@/components/MapDemoLoader'
import BrandMark from '@/components/BrandMark'
import ThemeToggle from '@/components/ThemeToggle'
import ScrollNav from '@/components/ScrollNav'

export const metadata: Metadata = {
  title: 'naviOS Demo — Open Source Maps SDK',
  description:
    'Try the naviOS live demo with open map rendering, search, and routing powered by OpenStreetMap, Photon, and Valhalla.',
}

export default function DemoPage() {
  return (
    <main className="min-h-screen">
      <ScrollNav>
        <div className="max-w-[1280px] mx-auto px-6 h-14 flex items-center justify-between">
          <a href="/" className="flex items-center gap-2.5 group">
            <div className="w-7 h-7 rounded-lg bg-accent/90 flex items-center justify-center transition-transform group-hover:scale-105">
              <BrandMark className="w-7 h-7 text-black" />
            </div>
            <span className="font-display text-[15px] font-semibold tracking-tight text-foreground">naviOS</span>
          </a>
          <div className="flex items-center gap-3 text-[13px]">
            <a href="/" className="text-muted-2 hover:text-foreground transition-colors">Back Home</a>
            <a
              href="https://github.com/OpenAI4Africa/navios"
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-2 hover:text-foreground transition-colors"
            >
              GitHub
            </a>
            <ThemeToggle />
          </div>
        </div>
      </ScrollNav>

      <MapDemoLoader embedded={false} />
    </main>
  )
}
