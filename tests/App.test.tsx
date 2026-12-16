import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from '../src/App'
import appShellCss from '../src/components/layout/AppShell.css?raw'
import globalCss from '../src/styles/global.css?raw'
import tokensCss from '../src/styles/tokens.css?raw'

describe('Etapa 1.1 — Base visual, layout y tokens', () => {
  it('renderiza la estructura semántica base con header TodoApp, main y footer', () => {
    render(<App />)

    expect(screen.getByRole('banner')).toHaveTextContent('TodoApp')
    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 1, name: /sistema base de todoapp/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('region', { name: /base del sistema de diseño/i })).toBeInTheDocument()
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
  })

  it('define todos los tokens de color y accesibilidad especificados en 04-UI-DESIGN.md', () => {
    const requiredTokens: Record<string, string> = {
      '--color-bg': '#0f172a',
      '--color-surface': '#1e293b',
      '--color-border': '#334155',
      '--color-accent': '#8b5cf6',
      '--color-accent-light': '#a78bfa',
      '--color-primary': '#7c3aed',
      '--color-text': '#f8fafc',
      '--color-text-muted': '#94a3b8',
      '--color-success': '#10b981',
      '--color-success-text': '#34d399',
      '--color-warning': '#f59e0b',
      '--color-warning-text': '#fbbf24',
      '--color-danger': '#ef4444',
      '--color-danger-text': '#f87171',
    }

    for (const [token, value] of Object.entries(requiredTokens)) {
      expect(tokensCss.toLowerCase()).toContain(`${token}: ${value}`)
    }

    expect(globalCss).toContain(':focus-visible')
    expect(globalCss).toContain('prefers-reduced-motion: reduce')
  })

  it('protege el layout contra overflow horizontal y configura el scroll independiente', () => {
    expect(globalCss).toContain('overflow-x: clip')
    expect(appShellCss).toContain('height: 100dvh')
    expect(appShellCss).toContain('min-height: 0')
    expect(appShellCss).toContain('overflow-y: auto')
    expect(appShellCss).toContain('overflow-x: hidden')
    expect(appShellCss).toContain('@media (max-height: 600px)')
  })

  it('permite navegar con teclado y desplegar la paleta de tokens con estado accesible', async () => {
    const user = userEvent.setup()
    render(<App />)

    const toggleButton = screen.getByRole('button', { name: /ver tokens/i })
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('list')).not.toBeInTheDocument()

    await user.tab()
    expect(toggleButton).toHaveFocus()

    await user.keyboard('{Enter}')
    expect(toggleButton).toHaveAttribute('aria-expanded', 'true')
    expect(toggleButton).toHaveAccessibleName(/ocultar tokens/i)
    expect(screen.getByRole('list')).toBeInTheDocument()
    expect(screen.getByText('#0F172A')).toBeInTheDocument()
    expect(screen.getByText('#7C3AED')).toBeInTheDocument()

    await user.keyboard(' ')
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })
})
