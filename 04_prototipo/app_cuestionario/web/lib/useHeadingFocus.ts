import { useEffect, useRef } from 'react'

/** Moves focus to the heading on every new screen, so screen readers announce it. */
export function useHeadingFocus(screen: string) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    ref.current?.focus({ preventScroll: true })
  }, [screen])
  return ref
}
