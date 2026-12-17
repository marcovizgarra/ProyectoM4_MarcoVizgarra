import { useCallback, useState } from 'react'

export const USER_PREFERENCES_STORAGE_PREFIX = 'todoapp:preferences:'
export const CONFIRM_DELETE_PREFERENCE_SUFFIX = ':confirmDelete'

export function buildConfirmDeleteStorageKey(uid: string): string {
  return `${USER_PREFERENCES_STORAGE_PREFIX}${uid}${CONFIRM_DELETE_PREFERENCE_SUFFIX}`
}

function resolveStorage(explicitStorage?: Storage): Storage | null {
  if (explicitStorage) {
    return explicitStorage
  }
  if (typeof window === 'undefined') {
    return null
  }
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function readConfirmDeletePreference(
  uid: string,
  explicitStorage?: Storage,
): boolean {
  const normalizedUid = uid.trim()
  if (!normalizedUid) {
    return true
  }

  const storage = resolveStorage(explicitStorage)
  if (!storage) {
    return true
  }

  try {
    const raw = storage.getItem(buildConfirmDeleteStorageKey(normalizedUid))
    if (raw === 'false') {
      return false
    }
    if (raw === 'true' || raw === null) {
      return true
    }
    // Cualquier valor corrupto o inesperado vuelve al valor seguro por defecto (true).
    return true
  } catch {
    return true
  }
}

export function writeConfirmDeletePreference(
  uid: string,
  confirmDelete: boolean,
  explicitStorage?: Storage,
): void {
  const normalizedUid = uid.trim()
  if (!normalizedUid) {
    return
  }

  const storage = resolveStorage(explicitStorage)
  if (!storage) {
    return
  }

  try {
    storage.setItem(
      buildConfirmDeleteStorageKey(normalizedUid),
      confirmDelete ? 'true' : 'false',
    )
  } catch {
    // Si el almacenamiento no está disponible, se mantiene la preferencia en memoria para la sesión actual.
  }
}

export interface UseUserPreferencesResult {
  readonly confirmDelete: boolean
  readonly setConfirmDelete: (nextValue: boolean) => void
}

interface ScopedPreferenceState {
  readonly uid: string
  readonly confirmDelete: boolean
}

export function useUserPreferences(
  uid: string,
  explicitStorage?: Storage,
): UseUserPreferencesResult {
  const normalizedUid = uid.trim()
  const [scopedState, setScopedState] = useState<ScopedPreferenceState>(() => ({
    uid: normalizedUid,
    confirmDelete: readConfirmDeletePreference(normalizedUid, explicitStorage),
  }))

  // Si cambia el UID autenticado, leemos la preferencia aislada de ese usuario en render sin arrastre previo.
  const confirmDelete =
    scopedState.uid === normalizedUid
      ? scopedState.confirmDelete
      : readConfirmDeletePreference(normalizedUid, explicitStorage)

  const setConfirmDelete = useCallback(
    (nextValue: boolean) => {
      writeConfirmDeletePreference(normalizedUid, nextValue, explicitStorage)
      setScopedState({
        uid: normalizedUid,
        confirmDelete: nextValue,
      })
    },
    [explicitStorage, normalizedUid],
  )

  return {
    confirmDelete,
    setConfirmDelete,
  }
}
