import { Card } from '../ui/Card'
import { CheckCircleIcon, ClockIcon, TodoIcon } from '../ui/Icons'
import './StatsCards.css'

export interface StatsCardsProps {
  total: number
  completed: number
  pending: number
}

export function StatsCards({ total, completed, pending }: StatsCardsProps) {
  return (
    <section className="stats-grid" aria-label="Resumen de tareas">
      <Card padding="none" className="stats-card stats-card--total">
        <div className="stats-card__metric">
          <TodoIcon className="stats-card__icon" />
          <strong className="stats-card__value">{total}</strong>
        </div>
        <small className="stats-card__label">Total</small>
      </Card>

      <Card padding="none" className="stats-card stats-card--completed">
        <div className="stats-card__metric">
          <CheckCircleIcon className="stats-card__icon" />
          <strong className="stats-card__value">{completed}</strong>
        </div>
        <small className="stats-card__label">Completadas</small>
      </Card>

      <Card padding="none" className="stats-card stats-card--pending">
        <div className="stats-card__metric">
          <ClockIcon className="stats-card__icon" />
          <strong className="stats-card__value">{pending}</strong>
        </div>
        <small className="stats-card__label">Pendientes</small>
      </Card>
    </section>
  )
}
