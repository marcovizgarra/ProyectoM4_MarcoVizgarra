import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '../src/App'
import { DEMO_USER_EMAIL } from '../src/services'
import { createMockAuthService } from '../src/services/mocks/mockAuthService'
import { createMockTaskService } from '../src/services/mocks/mockTaskService'

const readSourceCss = (relativePath: string) =>
  readFileSync(resolve(process.cwd(), relativePath), 'utf8')

const appShellCss = readSourceCss('src/components/layout/AppShell.css')
const globalCss = readSourceCss('src/styles/global.css')
const tokensCss = readSourceCss('src/styles/tokens.css')

describe('App — Base visual, tokens y montaje con enrutamiento', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('renderiza la estructura semántica del dashboard cuando hay sesión activa', async () => {
    const authService = createMockAuthService({ seedDemoAccount: true })
    const taskService = createMockTaskService()
    await authService.login({ email: DEMO_USER_EMAIL, password: 'password123' })

    render(
      <MemoryRouter initialEntries={['/']}>
        <App authService={authService} taskService={taskService} />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('banner')).toHaveTextContent('TodoApp')
    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 1, name: /mi espacio de trabajo/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('region', { name: /lista de tareas/i })).toBeInTheDocument()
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
})
