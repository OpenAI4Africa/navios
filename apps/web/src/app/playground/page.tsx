import type { Metadata } from 'next'
import PlaygroundLoader from '@/components/PlaygroundLoader'
import BrandMark from '@/components/BrandMark'
import ThemeToggle from '@/components/ThemeToggle'
import ScrollNav from '@/components/ScrollNav'

export const metadata: Metadata = {
  title: 'Playground — naviOS SDK',
  description:
    'Interactive playground to explore the naviOS maps SDK. Try routing, live tracking, and custom styling in real-time.',
}

export default function PlaygroundPage() {
  return (
    <main className="min-h-screen bg-bg">
      <ScrollNav>
        <div className="max-w-[1440px] mx-auto px-6 h-14 flex items-center justify-between">
          <a href="/" className="flex items-center gap-2.5 group">
            <div className="w-7 h-7 rounded-lg bg-accent/90 flex items-center justify-center transition-transform group-hover:scale-105">
              <BrandMark className="w-7 h-7 text-black" />
            </div>
            <span className="font-display text-[15px] font-semibold tracking-tight text-foreground">naviOS</span>
            <span className="text-dim mx-1.5">/</span>
            <span className="text-muted-2 text-[13px] font-medium">playground</span>
          </a>
          <div className="flex items-center gap-1">
            <a href="/" className="px-3 py-1.5 text-[13px] text-muted-2 hover:text-foreground rounded-lg hover:bg-overlay/[0.04] transition-all">
              Home
            </a>
            <a href="/demo" className="px-3 py-1.5 text-[13px] text-muted-2 hover:text-foreground rounded-lg hover:bg-overlay/[0.04] transition-all">
              Demo
            </a>
            <div className="w-px h-4 bg-border-2 mx-1" />
            <a
              href="https://github.com/OpenAI4Africa/navios"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 text-[13px] text-muted-2 hover:text-foreground rounded-lg hover:bg-overlay/[0.04] transition-all"
            >
              <svg viewBox="0 0 16 16" fill="currentColor" className="w-4 h-4">
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0016 8c0-4.42-3.58-8-8-8z" />
              </svg>
              GitHub
            </a>
            <ThemeToggle />
          </div>
        </div>
      </ScrollNav>

      <PlaygroundLoader />
    </main>
  )
}
