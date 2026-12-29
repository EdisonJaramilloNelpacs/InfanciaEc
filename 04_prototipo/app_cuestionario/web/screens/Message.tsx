import type { ReactNode } from 'react'
import { useHeadingFocus } from '../lib/useHeadingFocus.ts'

/** Full-screen notice: a tinted heading, a short text and, at most, two actions. */
export function Message({ title, children, actions, tone = 'ficha' }: {
  title: string
  children?: ReactNode
  actions?: ReactNode
  tone?: string
}) {
  const heading = useHeadingFocus(title)
  return (
    <main className="phone" data-section={tone}>
      <header className="hero hero-tall">
        <h1 ref={heading} tabIndex={-1}>{title}</h1>
      </header>
      <div className="body prose">{children}</div>
      {actions && <footer className="actions">{actions}</footer>}
    </main>
  )
}

export const TestBanner = () => <p className="banner">Versión de prueba. Use solo datos ficticios.</p>
