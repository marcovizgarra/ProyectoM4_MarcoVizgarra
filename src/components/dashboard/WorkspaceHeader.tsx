import { ChevronUpIcon, MenuIcon } from '../ui/Icons'
import './WorkspaceHeader.css'

export interface WorkspaceHeaderProps {
  isProgressExpanded: boolean
  onToggleProgress: () => void
  progressDetailId: string
}

export function WorkspaceHeader({
  isProgressExpanded,
  onToggleProgress,
  progressDetailId,
}: WorkspaceHeaderProps) {
  return (
    <div className="workspace-header">
      <div className="workspace-header__copy">
        <h1>Mi espacio de trabajo</h1>
        <p className="workspace-header__subtitle">
          Organizá tus tareas y seguí tu progreso.
        </p>
      </div>
      <button
        type="button"
        className="workspace-header__toggle"
        aria-expanded={isProgressExpanded}
        aria-controls={progressDetailId}
        aria-label={
          isProgressExpanded
            ? 'Ocultar detalle del progreso'
            : 'Mostrar detalle del progreso'
        }
        onClick={onToggleProgress}
      >
        {isProgressExpanded ? <ChevronUpIcon /> : <MenuIcon />}
      </button>
    </div>
  )
}
