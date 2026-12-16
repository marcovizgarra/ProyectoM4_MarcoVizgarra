import { useState } from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../src/App'
import { TaskCard } from '../../src/components/dashboard/TaskCard'
import { UserMenu } from '../../src/components/dashboard/UserMenu'
import { Button } from '../../src/components/ui/Button'
import { Modal } from '../../src/components/ui/Modal'
import { createMockAuthService } from '../../src/services/mocks/mockAuthService'
import { createMockTaskService } from '../../src/services/mocks/mockTaskService'
import type { Task } from '../../src/types/task'

function ModalHarness({ canClose = true }: { canClose?: boolean }) {
  const [open, setOpen] = useState(false)

  return (
    <div>
      <Button onClick={() => setOpen(true)}>Abrir diálogo</Button>
      <Modal
        isOpen={open}
        title="Diálogo accesible"
        canClose={canClose}
        onClose={() => setOpen(false)}
      >
        <input aria-label="Campo interno" type="text" />
        <Button onClick={() => setOpen(false)}>Confirmar</Button>
      </Modal>
    </div>
  )
}

function TaskCardMenuHarness() {
  const [open, setOpen] = useState(false)
  const task: Task = {
    id: 't-1',
    userId: 'u-1',
    title: 'Revisar foco',
    description: 'Verificar retorno de foco en Escape',
    completed: false,
    createdAt: '2026-12-15T10:00:00.000Z',
    updatedAt: '2026-12-15T10:00:00.000Z',
    dueDate: null,
    priority: 'medium',
  }

  return (
    <TaskCard
      task={task}
      isMenuOpen={open}
      onToggleComplete={vi.fn()}
      onToggleMenu={() => setOpen((prev) => !prev)}
      onCloseMenu={() => setOpen(false)}
      onEdit={vi.fn()}
      onDelete={vi.fn()}
    />
  )
}

describe('Etapa 1.7 — Accesibilidad de foco, menús y limpieza de errores', () => {
  beforeEach(() => {
    window.localStorage.clear()
    document.body.style.overflow = ''
  })

  it('Modal atrapa foco con Tab/Shift+Tab, bloquea scroll de fondo y restaura foco al cerrar', async () => {
    const user = userEvent.setup()
    render(<ModalHarness />)

    const opener = screen.getByRole('button', { name: /abrir diálogo/i })
    await user.click(opener)

    const dialog = screen.getByRole('dialog', { name: /diálogo accesible/i })
    expect(document.body.style.overflow).toBe('hidden')

    const input = within(dialog).getByLabelText(/campo interno/i)
    const confirmBtn = within(dialog).getByRole('button', { name: /confirmar/i })
    const closeBtn = within(dialog).getByRole('button', { name: /cerrar modal/i })

    expect(input).toHaveFocus()

    await user.tab()
    expect(confirmBtn).toHaveFocus()

    await user.tab()
    expect(closeBtn).toHaveFocus()

    await user.tab({ shift: true })
    expect(confirmBtn).toHaveFocus()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(document.body.style.overflow).toBe('')
    expect(opener).toHaveFocus()
  })

  it('Modal ignora Escape cuando canClose es false', async () => {
    const user = userEvent.setup()
    render(<ModalHarness canClose={false} />)

    await user.click(screen.getByRole('button', { name: /abrir diálogo/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('UserMenu y menú de TaskCard devuelven el foco al disparador al cerrar con Escape', async () => {
    const user = userEvent.setup()
    render(
      <div>
        <UserMenu email="demo@todoapp.local" onLogout={async () => {}} />
        <TaskCardMenuHarness />
      </div>,
    )

    const userTrigger = screen.getByRole('button', { name: /menú de usuario/i })
    await user.click(userTrigger)
    expect(screen.getByRole('menuitem', { name: /cerrar sesión/i })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menuitem', { name: /cerrar sesión/i })).not.toBeInTheDocument()
    expect(userTrigger).toHaveFocus()

    const cardMenuTrigger = screen.getByRole('button', { name: /opciones para revisar foco/i })
    await user.click(cardMenuTrigger)
    expect(screen.getByRole('menuitem', { name: /editar/i })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menuitem', { name: /editar/i })).not.toBeInTheDocument()
    expect(cardMenuTrigger).toHaveFocus()
  })

  it('limpia el error de autenticación al navegar entre /login y /register', async () => {
    const user = userEvent.setup()
    const authService = createMockAuthService({ seedDemoAccount: true })
    const taskService = createMockTaskService()

    render(
      <MemoryRouter initialEntries={['/login']}>
        <App authService={authService} taskService={taskService} />
      </MemoryRouter>,
    )

    await screen.findByRole('heading', { level: 1, name: /iniciar sesión/i })
    await user.type(screen.getByLabelText(/email/i), 'inexistente@ejemplo.com')
    await user.type(screen.getByLabelText(/^contraseña$/i), '123456')
    await user.click(screen.getByRole('button', { name: /iniciar sesión/i }))

    expect(
      await screen.findByText(/no encontramos una cuenta demo con ese email/i),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: /registrate/i }))
    await screen.findByRole('heading', { level: 1, name: /crear cuenta/i })
    expect(
      screen.queryByText(/no encontramos una cuenta demo con ese email/i),
    ).not.toBeInTheDocument()
  })
})
