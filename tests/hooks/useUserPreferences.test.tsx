import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  buildConfirmDeleteStorageKey,
  readConfirmDeletePreference,
  useUserPreferences,
} from '../../src/hooks/useUserPreferences'

describe('useUserPreferences — persistencia por UID y fallback seguro', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('usa confirmación activada por defecto, persiste en localStorage y recupera tras recarga', () => {
    const { result, unmount } = renderHook(() => useUserPreferences('user-alpha'))
    expect(result.current.confirmDelete).toBe(true)

    act(() => {
      result.current.setConfirmDelete(false)
    })

    expect(result.current.confirmDelete).toBe(false)
    expect(
      window.localStorage.getItem(buildConfirmDeleteStorageKey('user-alpha')),
    ).toBe('false')

    // Simula recarga de página con un nuevo montaje del hook
    unmount()
    const reloaded = renderHook(() => useUserPreferences('user-alpha'))
    expect(reloaded.result.current.confirmDelete).toBe(false)

    act(() => {
      reloaded.result.current.setConfirmDelete(true)
    })
    expect(reloaded.result.current.confirmDelete).toBe(true)
    expect(
      window.localStorage.getItem(buildConfirmDeleteStorageKey('user-alpha')),
    ).toBe('true')
  })

  it('aísla preferencias por UID y actualiza inmediatamente al cambiar de usuario', () => {
    window.localStorage.setItem(buildConfirmDeleteStorageKey('user-a'), 'false')
    window.localStorage.setItem(buildConfirmDeleteStorageKey('user-b'), 'true')

    const { result, rerender } = renderHook(
      ({ uid }: { uid: string }) => useUserPreferences(uid),
      { initialProps: { uid: 'user-a' } },
    )

    expect(result.current.confirmDelete).toBe(false)

    // Al cambiar a user-b, no se arrastra el false de user-a
    rerender({ uid: 'user-b' })
    expect(result.current.confirmDelete).toBe(true)

    // Usuario nuevo sin preferencia previa -> true por defecto
    rerender({ uid: 'user-c' })
    expect(result.current.confirmDelete).toBe(true)
  })

  it('maneja valores inválidos o almacenamiento no disponible usando true como valor seguro', () => {
    window.localStorage.setItem(buildConfirmDeleteStorageKey('user-corrupt'), 'not-a-bool')
    expect(readConfirmDeletePreference('user-corrupt')).toBe(true)

    const brokenStorage = {
      length: 0,
      clear: vi.fn(),
      key: vi.fn(),
      removeItem: vi.fn(),
      getItem: vi.fn(() => {
        throw new Error('SecurityError')
      }),
      setItem: vi.fn(() => {
        throw new Error('QuotaExceededError')
      }),
    } satisfies Storage

    const { result } = renderHook(() =>
      useUserPreferences('user-safe', brokenStorage),
    )
    expect(result.current.confirmDelete).toBe(true)

    // Aun si setItem falla, no rompe la app
    act(() => {
      result.current.setConfirmDelete(false)
    })
    expect(result.current.confirmDelete).toBe(false)
  })
})
