import { calculateTaskStatsFromCounts } from '../../utils/taskStats'
import { Card } from '../ui/Card'
import './ProgressSection.css'

export interface ProgressSectionProps {
  completed: number
  total: number
  isExpanded: boolean
  detailId: string
}

export function ProgressSection({
  completed,
  total,
  isExpanded,
  detailId,
}: ProgressSectionProps) {
  const { percentage, fillWidth, fillState } = calculateTaskStatsFromCounts(
    completed,
    total,
  )
  const panelClassName = isExpanded
    ? 'progress-panel progress-panel--expanded'
    : 'progress-panel'

  return (
    <Card as="section" padding="none" className={panelClassName} aria-label="Progreso general">
      <div className="progress-panel__detail" id={detailId}>
        <div className="progress-panel__detail-inner">
          <strong>Progreso general</strong>
          <span className="progress-panel__detail-muted">
            {` - ${completed} de ${total} tareas completadas`}
          </span>
        </div>
      </div>

      <div className="progress-panel__row">
        <div
          className="progress-panel__track"
          role="progressbar"
          aria-label="Progreso general"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percentage}
        >
          {fillState !== 'empty' ? (
            <div
              className={`progress-panel__fill progress-panel__fill--${fillState}`}
              style={{ width: `${fillWidth}%` }}
            />
          ) : null}
        </div>
        <strong className="progress-panel__pct">{percentage}%</strong>
      </div>
    </Card>
  )
}
