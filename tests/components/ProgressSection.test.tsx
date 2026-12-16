import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ProgressSection } from '../../src/components/dashboard/ProgressSection'

describe('ProgressSection — reglas visuales y semánticas de progreso', () => {
  it('muestra 0% y track vacío cuando total es 0', () => {
    const { container } = render(
      <ProgressSection completed={0} total={0} isExpanded={false} detailId="progress-detail" />,
    )

    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0')
    expect(screen.getByText('0%')).toBeInTheDocument()
    expect(container.querySelector('.progress-panel__fill')).toBeNull()
  })

  it('muestra 58% con relleno parcial difuminado para 7 de 12 tareas', () => {
    const { container } = render(
      <ProgressSection completed={7} total={12} isExpanded={true} detailId="progress-detail" />,
    )

    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '58')
    expect(screen.getByText('58%')).toBeInTheDocument()

    const fill = container.querySelector('.progress-panel__fill')
    expect(fill).not.toBeNull()
    expect(fill).toHaveClass('progress-panel__fill--partial')
  })

  it('no redondea a 100% mientras existan tareas pendientes', () => {
    const { container } = render(
      <ProgressSection completed={999} total={1000} isExpanded={true} detailId="progress-detail" />,
    )

    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '99')
    expect(screen.getByText('99%')).toBeInTheDocument()
    expect(container.querySelector('.progress-panel__fill')).toHaveClass(
      'progress-panel__fill--partial',
    )
  })

  it('muestra 100% sólido sin fade al completar todas las tareas', () => {
    const { container } = render(
      <ProgressSection completed={12} total={12} isExpanded={true} detailId="progress-detail" />,
    )

    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100')
    expect(screen.getByText('100%')).toBeInTheDocument()
    expect(container.querySelector('.progress-panel__fill')).toHaveClass(
      'progress-panel__fill--complete',
    )
  })
})
