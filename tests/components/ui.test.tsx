import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AppHeader } from '../../src/components/layout/AppHeader'
import { AppShell } from '../../src/components/layout/AppShell'
import { Button } from '../../src/components/ui/Button'
import { Card } from '../../src/components/ui/Card'
import { BellIcon, TodoIcon } from '../../src/components/ui/Icons'

describe('Componentes UI base y Layout', () => {
  it('Button aplica type="button" por defecto, recibe foco por teclado y respeta disabled', async () => {
    const user = userEvent.setup()
    const onPrimaryClick = vi.fn()
    const onDisabledClick = vi.fn()

    render(
      <div>
        <Button variant="primary" onClick={onPrimaryClick}>
          Acción principal
        </Button>
        <Button variant="secondary" disabled onClick={onDisabledClick}>
          Acción deshabilitada
        </Button>
      </div>,
    )

    const primaryButton = screen.getByRole('button', { name: 'Acción principal' })
    const disabledButton = screen.getByRole('button', { name: 'Acción deshabilitada' })

    expect(primaryButton).toHaveAttribute('type', 'button')
    expect(primaryButton).toHaveClass('ui-button', 'ui-button--primary')
    expect(disabledButton).toBeDisabled()

    await user.tab()
    expect(primaryButton).toHaveFocus()

    await user.click(primaryButton)
    expect(onPrimaryClick).toHaveBeenCalledTimes(1)

    await user.click(disabledButton)
    expect(onDisabledClick).not.toHaveBeenCalled()
  })

  it('Card renderiza la etiqueta semántica indicada y conserva props accesibles', () => {
    render(
      <Card as="article" padding="sm" aria-label="Tarjeta de prueba">
        <p>Contenido interno</p>
      </Card>,
    )

    const article = screen.getByRole('article', { name: 'Tarjeta de prueba' })
    expect(article).toHaveClass('ui-card', 'ui-card--sm')
    expect(article).toHaveTextContent('Contenido interno')
  })

  it('Icons son decorativos por defecto y accesibles cuando reciben aria-label', () => {
    const { container } = render(
      <div>
        <TodoIcon />
        <BellIcon aria-label="Notificaciones" role="img" />
      </div>,
    )

    const svgs = container.querySelectorAll('svg')
    expect(svgs[0]).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByRole('img', { name: 'Notificaciones' })).not.toHaveAttribute('aria-hidden')
  })

  it('AppShell y AppHeader componen slots fijos y región scrollable', () => {
    render(
      <AppShell
        header={<AppHeader actions={<span>Acciones</span>} />}
        top={<div>Cabecera fija</div>}
        footer={<div>Pie fijo</div>}
        contentLabel="Listado scrollable"
      >
        <div>Elemento interno</div>
      </AppShell>,
    )

    expect(screen.getByRole('banner')).toHaveTextContent('TodoApp')
    expect(screen.getByText('Acciones')).toBeInTheDocument()
    expect(screen.getByText('Cabecera fija')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Listado scrollable' })).toHaveTextContent(
      'Elemento interno',
    )
    expect(screen.getByRole('contentinfo')).toHaveTextContent('Pie fijo')
  })
})
