import type { ReactNode } from 'react'
import { TodoIcon } from '../ui/Icons'
import './AppHeader.css'

export interface AppHeaderProps {
  actions?: ReactNode
}

export function AppHeader({ actions }: AppHeaderProps) {
  return (
    <header className="app-header">
      <div className="app-header__brand">
        <TodoIcon className="app-header__logo" size={22} />
        <span>TodoApp</span>
      </div>
      {actions ? <div className="app-header__actions">{actions}</div> : null}
    </header>
  )
}
