import type { Metadata } from 'next'
import 'maplibre-gl/dist/maplibre-gl.css'
import './globals.css'

export const metadata: Metadata = {
  title: 'naviOS — Open Source Maps SDK',
  description:
    'A free, open source maps SDK for developers. Built on OpenStreetMap, Valhalla, and MapLibre. No API keys. No billing surprises.',
  icons: {
    icon: '/icon.svg',
    apple: '/icon-512.svg',
  },
}

const themeScript = `
(function(){
  try {
    var t = localStorage.getItem('theme');
    if (t === 'light') document.documentElement.setAttribute('data-theme','light');
  } catch(e) {}
})();
`

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body suppressHydrationWarning className="font-sans antialiased bg-bg text-foreground min-h-screen">
        {children}
      </body>
    </html>
  )
}
