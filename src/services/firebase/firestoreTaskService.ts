import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getFirestore,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type DocumentData,
  type Firestore,
} from 'firebase/firestore'
import type {
  CreateTaskInput,
  ErrorHandler,
  IsoDateTime,
  Task,
  Unsubscribe,
  UpdateTaskInput,
} from '../../types/task'
import { isValidDateOnly } from '../../utils/date'
import {
  isValidPriority,
  normalizeCreateTaskInput,
  normalizeUpdateTaskInput,
} from '../../utils/taskValidation'
import type { TaskService } from '../taskService'
import { getFirebaseApp } from './firebaseConfig'

export const TASKS_COLLECTION = 'tasks'

const FIRESTORE_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  'permission-denied':
    'No tenés permisos para realizar esta operación en Cloud Firestore. Verificá las reglas de seguridad.',
  unauthenticated: 'Necesitás iniciar sesión para acceder a tus tareas.',
  unavailable:
    'Cloud Firestore no está disponible en este momento. Verificá tu conexión e intentá nuevamente.',
  'not-found': 'No se encontró la tarea solicitada.',
  'failed-precondition':
    'Falta una condición o índice requerido en Cloud Firestore.',
}

interface TimestampLike {
  toDate: () => Date
}

function isTimestampLike(value: unknown): value is TimestampLike {
  return (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate?: unknown }).toDate === 'function'
  )
}

export function convertFirestoreTimestamp(
  value: unknown,
  fallbackIso: IsoDateTime = new Date().toISOString(),
): IsoDateTime {
  if (isTimestampLike(value)) {
    return value.toDate().toISOString()
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    return value
  }
  // Cuando serverTimestamp() aún está pendiente en escritura local optimista, viene null.
  return fallbackIso
}

export function mapFirestoreTaskDocument(
  id: string,
  data: DocumentData,
  fallbackIso: IsoDateTime = new Date().toISOString(),
): Task | null {
  if (
    typeof data.userId !== 'string' ||
    typeof data.title !== 'string' ||
    typeof data.completed !== 'boolean' ||
    !isValidPriority(data.priority)
  ) {
    return null
  }

  const description = typeof data.description === 'string' ? data.description : ''
  const rawDueDate = data.dueDate
  const dueDate =
    typeof rawDueDate === 'string' && isValidDateOnly(rawDueDate) ? rawDueDate : null

  return {
    id,
    userId: data.userId,
    title: data.title,
    description,
    completed: data.completed,
    priority: data.priority,
    dueDate,
    createdAt: convertFirestoreTimestamp(data.createdAt, fallbackIso),
    updatedAt: convertFirestoreTimestamp(data.updatedAt, fallbackIso),
  }
}

function getFirestoreErrorCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null || !('code' in error)) {
    return null
  }
  const code = (error as { code?: unknown }).code
  return typeof code === 'string' ? code : null
}

export function mapFirestoreError(error: unknown, fallback: string): Error {
  const code = getFirestoreErrorCode(error)
  if (code && code in FIRESTORE_ERROR_MESSAGES) {
    return new Error(FIRESTORE_ERROR_MESSAGES[code], { cause: error })
  }
  return new Error(fallback, { cause: error })
}

export function createFirestoreTaskService(dbInstance?: Firestore): TaskService {
  const resolveDb = () => dbInstance ?? getFirestore(getFirebaseApp())

  return {
    subscribe(
      userId: string,
      onChange: (tasks: Task[]) => void,
      onError: ErrorHandler,
    ): Unsubscribe {
      if (!userId.trim()) {
        let active = true
        queueMicrotask(() => {
          if (active) {
            onError(new Error('Se requiere un usuario autenticado para cargar tareas.'))
          }
        })
        return () => {
          active = false
        }
      }

      const db = resolveDb()
      const tasksQuery = query(
        collection(db, TASKS_COLLECTION),
        where('userId', '==', userId),
      )

      return onSnapshot(
        tasksQuery,
        (snapshot) => {
          const fallbackIso = new Date().toISOString()
          const tasks: Task[] = []
          snapshot.forEach((docSnap) => {
            const mapped = mapFirestoreTaskDocument(
              docSnap.id,
              docSnap.data(),
              fallbackIso,
            )
            if (mapped) {
              tasks.push(mapped)
            }
          })
          onChange(tasks)
        },
        (error) => {
          onError(
            mapFirestoreError(error, 'No pudimos sincronizar tus tareas desde Firestore.'),
          )
        },
      )
    },

    async create(userId: string, values: CreateTaskInput): Promise<void> {
      if (!userId.trim()) {
        throw new Error('Se requiere un usuario autenticado para crear una tarea.')
      }

      const normalized = normalizeCreateTaskInput(values)
      const db = resolveDb()

      try {
        await addDoc(collection(db, TASKS_COLLECTION), {
          userId,
          title: normalized.title,
          description: normalized.description,
          completed: false,
          priority: normalized.priority,
          dueDate: normalized.dueDate,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      } catch (error) {
        throw mapFirestoreError(error, 'No pudimos guardar la nueva tarea en Firestore.')
      }
    },

    async update(userId: string, id: string, values: UpdateTaskInput): Promise<void> {
      if (!userId.trim() || !id.trim()) {
        throw new Error('Faltan datos de identificación para actualizar la tarea.')
      }

      const normalized = normalizeUpdateTaskInput(values)
      const db = resolveDb()

      try {
        await updateDoc(doc(db, TASKS_COLLECTION, id), {
          ...normalized,
          updatedAt: serverTimestamp(),
        })
      } catch (error) {
        throw mapFirestoreError(error, 'No pudimos actualizar la tarea en Firestore.')
      }
    },

    async remove(userId: string, id: string): Promise<void> {
      if (!userId.trim() || !id.trim()) {
        throw new Error('Faltan datos de identificación para eliminar la tarea.')
      }

      const db = resolveDb()

      try {
        await deleteDoc(doc(db, TASKS_COLLECTION, id))
      } catch (error) {
        throw mapFirestoreError(error, 'No pudimos eliminar la tarea en Firestore.')
      }
    },
  }
}
