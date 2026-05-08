import type { Metadata } from 'next'
import RealEstateDemoLoader from '@/components/RealEstateDemoLoader'
import BrandMark from '@/components/BrandMark'
import ThemeToggle from '@/components/ThemeToggle'
import ScrollNav from '@/components/ScrollNav'

export const metadata: Metadata = {
  title: 'naviOS — Real Estate Map Demo',
  description:
    'Property listing showcase demonstrating interactive map features with custom markers, address search, and image uploads — powered by naviOS SDK.',
}

export default function RealEstatePage() {
  return (
    <main className="min-h-screen">
      <ScrollNav>
        <div className="max-w-full mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <a href="/" className="flex items-center gap-2.5 group">
            <div className="w-7 h-7 rounded-lg bg-accent/90 flex items-center justify-center transition-transform group-hover:scale-105">
              <BrandMark className="w-7 h-7 text-black" />
            </div>
            <span className="font-display text-[15px] font-semibold tracking-tight text-foreground">naviOS</span>
          </a>

          <div className="hidden sm:flex items-center gap-1 absolute left-1/2 -translate-x-1/2">
            <span className="px-3 py-1 text-[12px] font-medium text-muted bg-surface-2 rounded-lg border border-border">
              Real Estate Demo
            </span>
          </div>

          <div className="flex items-center gap-3 text-[13px]">
            <a href="/" className="text-muted-2 hover:text-foreground transition-colors">Home</a>
            <a href="/demo" className="text-muted-2 hover:text-foreground transition-colors">Demo</a>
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

      <div className="pt-14">
        <RealEstateDemoLoader />
      </div>
    </main>
  )
}
