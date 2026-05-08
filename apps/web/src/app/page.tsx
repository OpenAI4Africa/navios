import MapDemoLoader from '@/components/MapDemoLoader'
import InstallCommand from '@/components/InstallCommand'
import PhoneMockupLoader from '@/components/PhoneMockupLoader'
import CopyButton from '@/components/CopyButton'
import BrandMark from '@/components/BrandMark'
import ThemeToggle from '@/components/ThemeToggle'
import ScrollNav from '@/components/ScrollNav'

const FEATURES = [
  {
    name: 'Geocoding',
    desc: 'Forward & reverse. Address to coordinates and back, with global coverage across 100+ countries.',
    badge: 'Core',
  },
  {
    name: 'Search',
    desc: 'Real-time autocomplete powered by Photon. Results as you type — no API key, no rate limits.',
    badge: 'Core',
  },
  {
    name: 'Routing',
    desc: 'Turn-by-turn directions with ETA, distance, and polyline geometry. Drive, walk, or cycle.',
    badge: 'Core',
  },
  {
    name: 'Map Rendering',
    desc: 'GPU-accelerated vector maps via MapLibre GL. Smooth 60fps with rotation, pitch, and 3D terrain.',
    badge: 'Visual',
  },
  {
    name: 'Custom Styling',
    desc: 'Full control over every map layer. Dark mode, brand colors, label visibility — own the look.',
    badge: 'Visual',
  },
  {
    name: 'Zero Config',
    desc: 'No API keys, no accounts, no billing. Install the package, import it, and ship.',
    badge: 'DX',
  },
]

const CODE_LINES: (null | { text: string; cls: string }[])[] = [
  [{ text: 'import', cls: 'kw' }, { text: ' { Navios } ', cls: '' }, { text: 'from', cls: 'kw' }, { text: " '@navios-sdk/web'", cls: 'str' }],
  null,
  [{ text: 'const', cls: 'kw' }, { text: ' nav = ', cls: '' }, { text: 'new', cls: 'kw' }, { text: ' Navios()', cls: 'fn' }],
  [{ text: 'const', cls: 'kw' }, { text: ' map = nav.', cls: '' }, { text: 'map', cls: 'fn' }, { text: '({', cls: '' }],
  [{ text: "  container: ", cls: '' }, { text: "'map'", cls: 'str' }, { text: ',', cls: '' }],
  [{ text: '  center: { lat: ', cls: '' }, { text: '48.8566', cls: 'num' }, { text: ', lng: ', cls: '' }, { text: '2.3522', cls: 'num' }, { text: ' }', cls: '' }],
  [{ text: '})', cls: '' }],
  null,
  [{ text: 'const', cls: 'kw' }, { text: ' origin = ', cls: '' }, { text: 'await', cls: 'kw' }, { text: ' nav.', cls: '' }, { text: 'geocode', cls: 'fn' }, { text: "({ address: ", cls: '' }, { text: "'Eiffel Tower'", cls: 'str' }, { text: ' })', cls: '' }],
  [{ text: 'const', cls: 'kw' }, { text: ' dest   = ', cls: '' }, { text: 'await', cls: 'kw' }, { text: ' nav.', cls: '' }, { text: 'geocode', cls: 'fn' }, { text: "({ address: ", cls: '' }, { text: "'Louvre Museum'", cls: 'str' }, { text: ' })', cls: '' }],
  [{ text: 'const', cls: 'kw' }, { text: ' route  = ', cls: '' }, { text: 'await', cls: 'kw' }, { text: ' nav.', cls: '' }, { text: 'route', cls: 'fn' }, { text: '({ origin, dest, mode: ', cls: '' }, { text: "'walk'", cls: 'str' }, { text: ' })', cls: '' }],
  null,
  [{ text: 'map.', cls: '' }, { text: 'drawRoute', cls: 'fn' }, { text: '(route.polyline)', cls: '' }],
  [{ text: 'map.', cls: '' }, { text: 'fitRoute', cls: 'fn' }, { text: '(route.polyline)', cls: '' }],
]

const CODE_TEXT = CODE_LINES.map(line =>
  line === null ? '' : line.map(t => t.text).join('')
).join('\n')

const INFRA = [
  { name: 'OpenStreetMap', role: 'Map data' },
  { name: 'Valhalla', role: 'Routing engine' },
  { name: 'MapLibre GL', role: 'Rendering' },
  { name: 'Nominatim', role: 'Geocoding' },
  { name: 'Photon', role: 'Search' },
]

export default function Home() {
  return (
    <main className="min-h-screen">
      {/* ── Nav ── */}
      <ScrollNav>
        <div className="max-w-[1200px] mx-auto px-6 h-14 flex items-center justify-between">
          <a href="/" className="flex items-center gap-2.5 group">
            <div className="w-7 h-7 rounded-lg bg-accent/90 flex items-center justify-center transition-transform group-hover:scale-105">
              <BrandMark className="w-7 h-7 text-black" />
            </div>
            <span className="font-display text-[15px] font-semibold tracking-tight text-foreground">naviOS</span>
          </a>
          <div className="flex items-center gap-1">
            <a href="/playground" className="hidden sm:block px-3 py-1.5 text-[13px] text-muted-2 hover:text-foreground rounded-lg hover:bg-overlay/[0.04] transition-all">
              Playground
            </a>
            <a href="/demo" className="hidden sm:block px-3 py-1.5 text-[13px] text-muted-2 hover:text-foreground rounded-lg hover:bg-overlay/[0.04] transition-all">
              Demo
            </a>
            <a href="/realestate" className="hidden sm:block px-3 py-1.5 text-[13px] text-muted-2 hover:text-foreground rounded-lg hover:bg-overlay/[0.04] transition-all">
              Real Estate
            </a>
            <a href="#features" className="hidden sm:block px-3 py-1.5 text-[13px] text-muted-2 hover:text-foreground rounded-lg hover:bg-overlay/[0.04] transition-all">
              Features
            </a>
            <a href="/docs" className="hidden sm:block px-3 py-1.5 text-[13px] text-muted-2 hover:text-foreground rounded-lg hover:bg-overlay/[0.04] transition-all">
              Docs
            </a>
            <div className="w-px h-4 bg-border-2 mx-2 hidden sm:block" />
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

      {/* ── Hero ── */}
      <section className="relative pt-28 pb-12 sm:pt-36 sm:pb-16">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[600px] bg-accent/[0.04] rounded-full blur-[120px]" />
        </div>
        <div className="max-w-[1200px] mx-auto px-6 relative">
          <div className="flex flex-col gap-12 lg:flex-row lg:items-start lg:gap-16">
            {/* Left: Text */}
            <div className="flex-1 min-w-0">
              <p className="text-accent text-sm font-medium tracking-wide mb-6 anim-fade-up font-mono">
                Open Source Maps SDK
              </p>
              <h1 className="font-display text-hero sm:text-hero-lg lg:text-hero-xl anim-fade-up-d1">
                Maps for
                <br />
                developers.
              </h1>
              <p className="mt-6 text-lg sm:text-xl text-muted-2 leading-relaxed max-w-xl anim-fade-up-d2">
                Geocoding, routing, search, and rendering — all from one package.
                Built on OpenStreetMap. No API keys. No billing. MIT licensed.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3 anim-fade-up-d3">
                <a
                  href="/demo"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent text-black text-sm font-semibold hover:bg-accent-bright transition-colors"
                >
                  Try the Demo
                  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={2} className="w-3.5 h-3.5">
                    <path d="M3 8h10M9 4l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </a>
                <a
                  href="https://github.com/OpenAI4Africa/navios"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium text-muted-2 border border-border-2 hover:border-border-3 hover:text-foreground hover:bg-overlay/[0.03] transition-all"
                >
                  View Source
                </a>
              </div>
              <div className="mt-8 anim-fade-up-d4">
                <InstallCommand />
              </div>
            </div>

            {/* Right: iPhone Mockup — hidden on narrow viewports */}
            <div className="flex-shrink-0 self-center lg:self-start anim-fade-up-d3">
              <PhoneMockupLoader />
            </div>
          </div>
        </div>
      </section>

      {/* ── Live Demo (Centerpiece) ── */}
      <MapDemoLoader embedded ctaHref="/demo" ctaLabel="Open Full Demo" />

      {/* ── Features ── */}
      <section id="features" className="py-24 sm:py-32">
        <div className="max-w-[1200px] mx-auto px-6">
          <div className="max-w-2xl mb-16 anim-fade-up">
            <p className="text-accent text-sm font-medium tracking-wide mb-4 font-mono">Features</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
              Everything you need to ship maps
            </h2>
            <p className="mt-4 text-muted-2 text-lg leading-relaxed">
              One SDK. One import. Full-stack geospatial capabilities without the vendor lock-in.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-border rounded-2xl overflow-hidden border border-border">
            {FEATURES.map((f) => (
              <div key={f.name} className="bg-bg p-7 hover:bg-surface transition-colors group">
                <div className="flex items-center gap-2.5 mb-3">
                  <span className="text-xs font-mono text-muted bg-surface-2 px-2 py-0.5 rounded-md border border-border">
                    {f.badge}
                  </span>
                </div>
                <h3 className="text-[15px] font-semibold mb-2 group-hover:text-accent transition-colors">
                  {f.name}
                </h3>
                <p className="text-muted text-sm leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Code ── */}
      <section id="code" className="py-24 sm:py-32 border-t border-border">
        <div className="max-w-[1200px] mx-auto px-6">
          <div className="grid lg:grid-cols-2 gap-16 items-start">
            <div>
              <p className="text-accent text-sm font-medium tracking-wide mb-4 font-mono">API</p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                Ship in 15 lines
              </h2>
              <p className="mt-4 text-muted-2 text-lg leading-relaxed">
                Geocode an address, calculate a route, and draw it on a map.
                No configuration files. No dashboard setup. Just code.
              </p>
              <div className="mt-8 space-y-4">
                {[
                  ['Install', 'npm install @navios-sdk/web'],
                  ['Import', 'import { Navios } from \'@navios-sdk/web\''],
                  ['Ship', 'nav.map({ container: \'map\' })'],
                ].map(([label, code]) => (
                  <div key={label} className="flex items-center gap-4">
                    <span className="w-6 h-6 rounded-full bg-accent/10 text-accent text-xs font-semibold flex items-center justify-center flex-shrink-0">
                      {label === 'Install' ? '1' : label === 'Import' ? '2' : '3'}
                    </span>
                    <div>
                      <span className="text-xs font-medium text-muted-2 block mb-0.5">{label}</span>
                      <code className="text-sm font-mono text-dim">{code}</code>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl overflow-hidden border border-border shadow-card">
              <div className="flex items-center gap-2 px-4 py-2.5 bg-surface-2 border-b border-border">
                <div className="flex gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-[#ff5f57]" />
                  <div className="w-2.5 h-2.5 rounded-full bg-[#febc2e]" />
                  <div className="w-2.5 h-2.5 rounded-full bg-[#28c840]" />
                </div>
                <span className="text-[11px] text-dim font-mono ml-2">app.ts</span>
                <CopyButton text={CODE_TEXT} />
              </div>
              <div className="bg-surface p-5 overflow-x-auto">
                <pre className="text-[13px] leading-[1.7] font-mono">
                  {CODE_LINES.map((line, i) => (
                    <div key={i} className="flex">
                      <span className="select-none text-dim/40 w-6 text-right mr-4 text-[12px]">{i + 1}</span>
                      {line === null ? (
                        <span>&nbsp;</span>
                      ) : (
                        <span>
                          {line.map((t, j) => (
                            <span key={j} className={
                              t.cls === 'kw' ? 'text-[#c678dd]' :
                              t.cls === 'str' ? 'text-[#98c379]' :
                              t.cls === 'fn' ? 'text-[#61afef]' :
                              t.cls === 'num' ? 'text-[#d19a66]' :
                              'text-[#abb2bf]'
                            }>{t.text}</span>
                          ))}
                        </span>
                      )}
                    </div>
                  ))}
                </pre>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Infrastructure ── */}
      <section className="py-20 border-t border-border">
        <div className="max-w-[1200px] mx-auto px-6">
          <p className="text-center text-xs font-mono text-muted uppercase tracking-widest mb-10">
            Built on open infrastructure
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-12 gap-y-6">
            {INFRA.map((item) => (
              <div key={item.name} className="text-center">
                <span className="block text-sm font-medium text-muted-2">{item.name}</span>
                <span className="block text-[11px] text-dim mt-0.5">{item.role}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-border py-8">
        <div className="max-w-[1200px] mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-accent/80 flex items-center justify-center">
              <BrandMark className="w-3 h-3 text-black" />
            </div>
            <span className="font-display font-semibold text-foreground text-sm">naviOS</span>
            <span className="text-dim mx-1">/</span>
            <span>MIT License</span>
          </div>
          <div className="flex items-center gap-6">
            <a href="https://github.com/OpenAI4Africa/navios" className="hover:text-foreground transition-colors">GitHub</a>
            <a href="https://www.npmjs.com/package/@navios-sdk/web" target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors">npm</a>
            <a href="https://openstreetmap.org" className="hover:text-foreground transition-colors">OpenStreetMap</a>
          </div>
        </div>
      </footer>
    </main>
  )
}
