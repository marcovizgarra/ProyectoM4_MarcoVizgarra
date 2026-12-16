import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DashboardPage } from '../../src/pages/DashboardPage'

const readSourceCss = (relativePath: string) =>
  readFileSync(resolve(process.cwd(), relativePath), 'utf8')

const progressSectionCss = readSourceCss('src/components/dashboard/ProgressSection.css')
const statsCardsCss = readSourceCss('src/components/dashboard/StatsCards.css')
const taskCardCss = readSourceCss('src/components/dashboard/TaskCard.css')
const workspaceHeaderCss = readSourceCss('src/components/dashboard/WorkspaceHeader.css')

type MediaChangeListener = (event: MediaQueryListEvent) => void

function mockMatchMedia() {
  const listeners = new Set<MediaChangeListener>()
  const addEventListener = vi.fn((type: string, listener: MediaChangeListener) => {
    if (type === 'change') {
      listeners.add(listener)
    }
  })
  const removeEventListener = vi.fn((type: string, listener: MediaChangeListener) => {
    if (type === 'change') {
      listeners.delete(listener)
    }
  })

  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === '(max-width: 767px)',
      media: query,
      onchange: null,
      addEventListener,
      removeEventListener,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })

  return {
    addEventListener,
    removeEventListener,
    triggerChange: (matches: boolean) => {
      const event = { matches, media: '(max-width: 767px)' } as MediaQueryListEvent
      listeners.forEach((listener) => listener(event))
    },
  }
}

describe('Etapa 1.2 — DashboardPage estático con fixtures 12/7/5', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renderiza las 3 tarjetas de estadísticas (12/7/5), la barra de progreso al 58% y las 12 tareas', () => {
    render(<DashboardPage />)

    const statsRegion = screen.getByRole('region', { name: /resumen de tareas/i })
    expect(statsRegion).toHaveTextContent('12')
    expect(statsRegion).toHaveTextContent('Total')
    expect(statsRegion).toHaveTextContent('7')
    expect(statsRegion).toHaveTextContent('Completadas')
    expect(statsRegion).toHaveTextContent('5')
    expect(statsRegion).toHaveTextContent('Pendientes')

    const progressRegion = screen.getByRole('region', { name: /progreso general/i })
    expect(progressRegion).toHaveTextContent('Progreso general - 7 de 12 tareas completadas')
    expect(progressRegion).toHaveTextContent('58%')

    const progressBar = within(progressRegion).getByRole('progressbar', {
      name: /progreso general/i,
    })
    expect(progressBar).toHaveAttribute('aria-valuemin', '0')
    expect(progressBar).toHaveAttribute('aria-valuemax', '100')
    expect(progressBar).toHaveAttribute('aria-valuenow', '58')

    const listRegion = screen.getByRole('region', { name: /lista de tareas/i })
    const taskArticles = within(listRegion).getAllByRole('article')
    expect(taskArticles).toHaveLength(12)

    const completedBadges = within(listRegion).getAllByText('Completada')
    expect(completedBadges).toHaveLength(7)

    // Verifica que una tarea completada conserve título tachado y metadatos accesibles
    const completedCard = screen
      .getByRole('heading', { level: 3, name: 'Definir arquitectura' })
      .closest('article')
    expect(completedCard).not.toBeNull()
    expect(completedCard).toHaveClass('task-card--done')
    expect(completedCard).toHaveTextContent('Completada')
    expect(completedCard).toHaveTextContent('Prioridad Alta')
    expect(completedCard).toHaveTextContent('12 dic.')
  })

  it('mantiene claramente inactivos los placeholders visuales de etapas futuras', () => {
    render(<DashboardPage />)

    expect(screen.getByRole('button', { name: /\+ nueva tarea/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /^todas$/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /^pendientes$/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /^completadas$/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /enviar resumen por email/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /menú de usuario/i })).toBeDisabled()

    const taskMenus = screen.getAllByRole('button', { name: /opciones para/i })
    expect(taskMenus).toHaveLength(12)
    taskMenus.forEach((menuButton) => {
      expect(menuButton).toBeDisabled()
    })

    // La campana es decorativa y no se expone como botón falso
    expect(screen.queryByRole('button', { name: /notificaciones/i })).not.toBeInTheDocument()
  })

  it('controla el detalle del progreso en mobile por click y teclado y reinicia al cambiar viewport', async () => {
    const mediaMock = mockMatchMedia()
    const user = userEvent.setup()
    const { unmount } = render(<DashboardPage />)

    const toggleButton = screen.getByRole('button', {
      name: /mostrar detalle del progreso/i,
    })
    const progressRegion = screen.getByRole('region', { name: /progreso general/i })

    expect(toggleButton).toHaveAttribute('aria-expanded', 'false')
    expect(toggleButton).toHaveAttribute('aria-controls', 'progress-detail')
    expect(progressRegion).not.toHaveClass('progress-panel--expanded')

    // Navegación por teclado (único control interactivo habilitado en etapa 1.2)
    await user.tab()
    expect(toggleButton).toHaveFocus()

    await user.keyboard('{Enter}')
    expect(toggleButton).toHaveAttribute('aria-expanded', 'true')
    expect(toggleButton).toHaveAccessibleName(/ocultar detalle del progreso/i)
    expect(progressRegion).toHaveClass('progress-panel--expanded')

    await user.keyboard(' ')
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false')
    expect(progressRegion).not.toHaveClass('progress-panel--expanded')

    // Expandir por click y verificar reinicio al cambiar de breakpoint
    await user.click(toggleButton)
    expect(toggleButton).toHaveAttribute('aria-expanded', 'true')

    act(() => {
      mediaMock.triggerChange(false)
    })
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false')
    expect(progressRegion).not.toHaveClass('progress-panel--expanded')

    unmount()
    expect(mediaMock.removeEventListener).toHaveBeenCalledWith('change', expect.any(Function))
  })

  it('conserva las reglas CSS responsive aprobadas para mobile, tablet, desktop y reduced-motion', () => {
    // Hamburger menu oculto por defecto y visible solo en mobile (<=767px)
    expect(workspaceHeaderCss).toContain('display: none;')
    expect(workspaceHeaderCss).toContain('@media (max-width: 767px)')
    expect(workspaceHeaderCss).toContain('display: grid;')

    // Estadísticas con breakpoints 768-1024 y >=1025
    expect(statsCardsCss).toContain('@media (min-width: 768px) and (max-width: 1024px)')
    expect(statsCardsCss).toContain('@media (min-width: 1025px)')

    // Progreso usa explícitamente var(--color-bg) (#0F172A) al plegar y en tablet, y respeta reduced-motion
    expect(progressSectionCss).toContain('background-color: var(--color-bg);')
    expect(progressSectionCss).toContain('padding: 2px 3px;')
    expect(progressSectionCss).toContain('@media (min-width: 768px) and (max-width: 1024px)')
    expect(progressSectionCss).toContain('@media (min-width: 1025px)')
    expect(progressSectionCss).toContain('@media (prefers-reduced-motion: reduce)')

    // Tarjetas en tablet tienen mayor padding inferior (20px)
    expect(taskCardCss).toContain('@media (min-width: 768px) and (max-width: 1024px)')
    expect(taskCardCss).toContain('padding: 12px 16px 20px;')
  })
})
