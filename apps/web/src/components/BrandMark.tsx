import type { SVGProps } from 'react'

export default function BrandMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path
        d="M12 3.5 L17.5 20 L12 15.5 L6.5 20 Z"
        fill="currentColor"
        transform="rotate(40 12 12)"
      />
    </svg>
  )
}
