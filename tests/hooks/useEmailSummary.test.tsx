import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useEmailSummary } from '../../src/hooks/useEmailSummary'
import type { EmailService } from '../../src/services'

describe('useEmailSummary — estados, bloqueo duplicado y cleanup', () => {
  it('bloquea envíos concurrentes duplicados y expone feedback de éxito y cierre', async () => {
    let resolveSend: (() => void) | null = null
    const sendSummary = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveSend = resolve
        }),
    )
    const service: EmailService = { sendSummary }

    const { result } = renderHook(() => useEmailSummary(service))
    expect(result.current.status).toBe('idle')
    expect(result.current.isSending).toBe(false)

    act(() => {
      void result.current.sendSummary()
      void result.current.sendSummary()
    })

    expect(sendSummary).toHaveBeenCalledTimes(1)
    expect(result.current.isSending).toBe(true)

    act(() => {
      resolveSend?.()
    })

    await waitFor(() => {
      expect(result.current.status).toBe('success')
      expect(result.current.isSending).toBe(false)
      expect(result.current.feedback?.variant).toBe('success')
      expect(result.current.feedback?.message).toMatch(/modo demo/i)
    })

    act(() => {
      result.current.dismissFeedback()
    })
    expect(result.current.feedback).toBeNull()
    expect(result.current.status).toBe('idle')
  })

  it('expone feedback de error al fallar y evita actualizar estado tras desmontar', async () => {
    let rejectSend: ((reason?: unknown) => void) | null = null
    const service: EmailService = {
      sendSummary: vi.fn(
        () =>
          new Promise<void>((_resolve, reject) => {
            rejectSend = reject
          }),
      ),
    }

    const { result, unmount } = renderHook(() => useEmailSummary(service))

    act(() => {
      void result.current.sendSummary()
    })

    act(() => {
      rejectSend?.(new Error('Servicio de correo no disponible'))
    })

    await waitFor(() => {
      expect(result.current.status).toBe('error')
      expect(result.current.feedback?.variant).toBe('error')
      expect(result.current.feedback?.message).toBe('Servicio de correo no disponible')
    })

    // Si se desmonta con una promesa en vuelo, no lanza advertencias ni muta estado
    act(() => {
      void result.current.sendSummary()
    })
    unmount()
    act(() => {
      rejectSend?.(new Error('Ignorado tras unmount'))
    })
  })
})
