import { useEffect, useId, useRef, type ReactNode } from 'react'
import { CloseIcon } from './Icons'
import './Modal.css'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

export interface ModalProps {
  isOpen: boolean
  title: string
  titleIcon?: ReactNode
  initialFocusSelector?: string
  onClose: () => void
  canClose?: boolean
  children: ReactNode
}

export function Modal({
  isOpen,
  title,
  titleIcon,
  initialFocusSelector,
  onClose,
  canClose = true,
  children,
}: ModalProps) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  const canCloseRef = useRef(canClose)

  useEffect(() => {
    onCloseRef.current = onClose
    canCloseRef.current = canClose
  }, [onClose, canClose])

  useEffect(() => {
    if (!isOpen) {
      return
    }

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousBodyOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const dialogNode = dialogRef.current

    if (dialogNode) {
      const explicitTarget = initialFocusSelector
        ? dialogNode.querySelector<HTMLElement>(initialFocusSelector)
        : null
      const focusables = Array.from(
        dialogNode.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      )
      const firstInput = focusables.find(
        (el) =>
          el.tagName === 'INPUT' ||
          el.tagName === 'TEXTAREA' ||
          el.tagName === 'SELECT',
      )
      const initialTarget = explicitTarget ?? firstInput ?? focusables[0] ?? dialogNode
      initialTarget.focus()
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (canCloseRef.current) {
          event.preventDefault()
          onCloseRef.current()
        }
        return
      }

      if (event.key === 'Tab' && dialogNode) {
        const focusables = Array.from(
          dialogNode.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        )
        if (focusables.length === 0) {
          event.preventDefault()
          return
        }

        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        const active = document.activeElement

        if (event.shiftKey) {
          if (active === first || !dialogNode.contains(active)) {
            event.preventDefault()
            last.focus()
          }
        } else if (active === last || !dialogNode.contains(active)) {
          event.preventDefault()
          first.focus()
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousBodyOverflow
      if (previouslyFocused && previouslyFocused.isConnected) {
        previouslyFocused.focus()
      }
    }
  }, [initialFocusSelector, isOpen])

  if (!isOpen) {
    return null
  }

  return (
    <div
      className="ui-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && canClose) {
          onClose()
        }
      }}
    >
      <div
        ref={dialogRef}
        className="ui-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <div className="ui-modal__header">
          <h2 id={titleId} className="ui-modal__title">
            {titleIcon ? <span className="ui-modal__title-icon">{titleIcon}</span> : null}
            <span>{title}</span>
          </h2>
          <button
            type="button"
            className="ui-modal__close"
            onClick={onClose}
            disabled={!canClose}
            aria-label="Cerrar modal"
          >
            <CloseIcon size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
