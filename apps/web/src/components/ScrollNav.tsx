'use client'

import { useEffect, useState, type ReactNode } from 'react'

export default function ScrollNav({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <nav
      className={`fixed top-0 inset-x-0 z-50 glass transition-[background-color] duration-300 ${scrolled ? 'nav-scrolled' : ''} ${className}`}
    >
      {children}
    </nav>
  )
}
