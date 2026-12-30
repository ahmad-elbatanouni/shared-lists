import type { ReactNode } from 'react'

const icon = (paths: ReactNode) =>
  function Icon({ className = 'size-5' }: { className?: string }) {
    return (
      <svg
        className={className}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {paths}
      </svg>
    )
  }

export const Basket = icon(<path d="M4 10h16l-1.5 9a2 2 0 0 1-2 1.7h-9a2 2 0 0 1-2-1.7L4 10Zm-1.5 0h19M8 10l3-6m5 6-3-6M9 14v3m6-3v3" />)
export const Pencil = icon(<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Zm10-14 4 4" />)
export const Trash = icon(<path d="M4 7h16M9 7V4h6v3m-9 0 1 13h10l1-13M10 11v5m4-5v5" />)
export const Plus = icon(<path d="M12 5v14M5 12h14" />)
export const Refresh = icon(<path d="M20 11a8 8 0 0 0-14-4.5L4 9m0-5v5h5m-5 4a8 8 0 0 0 14 4.5L20 15m0 5v-5h-5" />)
export const Bell = icon(<path d="M6 16V10a6 6 0 0 1 12 0v6l2 2H4l2-2Zm4 5a2 2 0 0 0 4 0" />)
