import { useEffect, useRef, useState } from 'react'
import { LogOutIcon, UserIcon } from '../ui/Icons'
import './UserMenu.css'

export interface UserMenuProps {
  email: string | null
  isDemoMode?: boolean
  isBusy?: boolean
  onLogout: () => Promise<void>
}

export function UserMenu({
  email,
  isDemoMode = false,
  isBusy = false,
  onLogout,
}: UserMenuProps) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!isOpen) {
      return
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        setIsOpen(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setIsOpen(false)
        triggerRef.current?.focus()
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  const handleLogoutClick = async () => {
    setIsOpen(false)
    await onLogout()
  }

  return (
    <div className="user-menu" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className="user-menu__trigger"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label="Menú de usuario"
        disabled={isBusy}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <UserIcon size={20} />
      </button>

      {isOpen ? (
        <div className="user-menu__dropdown" role="menu">
          <div className="user-menu__info">
            <span className="user-menu__email">
              {email ?? (isDemoMode ? 'Cuenta demo' : 'Usuario')}
            </span>
            {isDemoMode ? <span className="user-menu__badge">Modo demo</span> : null}
          </div>
          <button
            type="button"
            role="menuitem"
            className="user-menu__logout"
            disabled={isBusy}
            onClick={() => {
              void handleLogoutClick()
            }}
          >
            <LogOutIcon size={16} />
            <span>{isBusy ? 'Cerrando sesión...' : 'Cerrar sesión'}</span>
          </button>
        </div>
      ) : null}
    </div>
  )
}
