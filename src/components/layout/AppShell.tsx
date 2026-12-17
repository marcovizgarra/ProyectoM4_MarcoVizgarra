import type { ReactNode } from 'react'
import './AppShell.css'

export interface AppShellProps {
  header?: ReactNode
  top?: ReactNode
  footer?: ReactNode
  contentLabel?: string
  children: ReactNode
}

export function AppShell({
  header,
  top,
  footer,
  contentLabel = 'Contenido principal',
  children,
}: AppShellProps) {
  return (
    <div className="app-shell">
      {header}
      <main className="app-shell__main">
        {top ? <div className="app-shell__top">{top}</div> : null}
        <section className="app-shell__scroll" aria-label={contentLabel}>
          {children}
        </section>
      </main>
      {footer ? <footer className="app-shell__footer">{footer}</footer> : null}
    </div>
  )
}
