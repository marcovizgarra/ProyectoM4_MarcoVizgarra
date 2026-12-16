import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  setLogLevel,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'

const PROJECT_ID = 'demo-todoapp-rules'
const [FIRESTORE_HOST, rawPort] = (
  process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8088'
).split(':')
const FIRESTORE_PORT = Number(rawPort) || 8088

let testEnv: RulesTestEnvironment

function buildValidTask(userId: string, overrides: Record<string, unknown> = {}) {
  return {
    userId,
    title: 'Implementar reglas seguras',
    description: 'Validar acceso exclusivo del propietario.',
    completed: false,
    priority: 'high',
    dueDate: '2026-12-25',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  }
}

async function seedTask(taskId: string, userId: string) {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore()
    await setDoc(doc(db, 'tasks', taskId), {
      userId,
      title: 'Tarea existente',
      description: 'Descripción inicial',
      completed: false,
      priority: 'medium',
      dueDate: '2026-12-20',
      createdAt: Timestamp.fromDate(new Date('2026-12-16T01:00:00.000Z')),
      updatedAt: Timestamp.fromDate(new Date('2026-12-16T01:00:00.000Z')),
    })
  })
}

function waitForCondition(
  check: () => boolean,
  timeoutMs = 3000,
): Promise<void> {
  return new Promise((resolvePromise, rejectPromise) => {
    if (check()) {
      resolvePromise()
      return
    }
    const start = Date.now()
    const interval = setInterval(() => {
      if (check()) {
        clearInterval(interval)
        resolvePromise()
      } else if (Date.now() - start > timeoutMs) {
        clearInterval(interval)
        rejectPromise(new Error('Tiempo de espera agotado para snapshot en Firestore Emulator.'))
      }
    }, 25)
  })
}

describe('Firestore Security Rules — Etapa 2.3', () => {
  beforeAll(async () => {
    setLogLevel('error')
    const rules = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8')
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        host: FIRESTORE_HOST,
        port: FIRESTORE_PORT,
        rules,
      },
    })
  })

  afterEach(async () => {
    await testEnv.clearFirestore()
  })

  afterAll(async () => {
    await testEnv.cleanup()
  })

  it('deniega todo acceso sin autenticación (get, list, create, update, delete y otras colecciones)', async () => {
    await seedTask('task-1', 'user-a')
    const db = testEnv.unauthenticatedContext().firestore()

    await assertFails(getDoc(doc(db, 'tasks', 'task-1')))
    await assertFails(
      getDocs(query(collection(db, 'tasks'), where('userId', '==', 'user-a'))),
    )
    await assertFails(addDoc(collection(db, 'tasks'), buildValidTask('user-a')))
    await assertFails(
      updateDoc(doc(db, 'tasks', 'task-1'), {
        completed: true,
        updatedAt: serverTimestamp(),
      }),
    )
    await assertFails(deleteDoc(doc(db, 'tasks', 'task-1')))
    await assertFails(setDoc(doc(db, 'other', 'doc-1'), { foo: 'bar' }))
  })

  it('permite al usuario autenticado crear, leer, listar sus tareas, actualizar y eliminar con datos válidos', async () => {
    const db = testEnv.authenticatedContext('user-a').firestore()

    const createdRef = await assertSucceeds(
      addDoc(collection(db, 'tasks'), buildValidTask('user-a')),
    )
    await assertSucceeds(
      addDoc(collection(db, 'tasks'), buildValidTask('user-a', { dueDate: null, description: '' })),
    )

    const fetched = await assertSucceeds(getDoc(createdRef))
    expect(fetched.exists()).toBe(true)

    const listed = await assertSucceeds(
      getDocs(query(collection(db, 'tasks'), where('userId', '==', 'user-a'))),
    )
    expect(listed.size).toBe(2)

    await assertSucceeds(
      updateDoc(createdRef, {
        title: 'Título actualizado',
        completed: true,
        priority: 'low',
        dueDate: null,
        updatedAt: serverTimestamp(),
      }),
    )

    await assertSucceeds(deleteDoc(createdRef))
  })

  it('deniega lectura, listado, creación con userId ajeno, actualización y borrado de tareas de otro usuario', async () => {
    await seedTask('task-a', 'user-a')
    const dbUserB = testEnv.authenticatedContext('user-b').firestore()

    // Lectura individual ajena denegada
    await assertFails(getDoc(doc(dbUserB, 'tasks', 'task-a')))
    // Listado sin filtro denegado
    await assertFails(getDocs(collection(dbUserB, 'tasks')))
    // Listado filtrado por otro uid denegado
    await assertFails(
      getDocs(query(collection(dbUserB, 'tasks'), where('userId', '==', 'user-a'))),
    )
    // Creación con userId ajeno denegada
    await assertFails(addDoc(collection(dbUserB, 'tasks'), buildValidTask('user-a')))
    // Actualización y borrado ajenos denegados
    await assertFails(
      updateDoc(doc(dbUserB, 'tasks', 'task-a'), {
        completed: true,
        updatedAt: serverTimestamp(),
      }),
    )
    await assertFails(deleteDoc(doc(dbUserB, 'tasks', 'task-a')))
  })

  it('deniega modificar userId o createdAt incluso al propio propietario', async () => {
    await seedTask('task-a', 'user-a')
    const dbUserA = testEnv.authenticatedContext('user-a').firestore()

    await assertFails(
      updateDoc(doc(dbUserA, 'tasks', 'task-a'), {
        userId: 'user-b',
        updatedAt: serverTimestamp(),
      }),
    )

    await assertFails(
      updateDoc(doc(dbUserA, 'tasks', 'task-a'), {
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    )
  })

  it('deniega escribir datos inválidos, campos extra, timestamps falsificados o colecciones no permitidas', async () => {
    const db = testEnv.authenticatedContext('user-a').firestore()

    // Título vacío o solo espacios
    await assertFails(addDoc(collection(db, 'tasks'), buildValidTask('user-a', { title: '' })))
    await assertFails(addDoc(collection(db, 'tasks'), buildValidTask('user-a', { title: '   ' })))

    // Límites de longitud (>120 título, >2000 descripción)
    await assertFails(
      addDoc(collection(db, 'tasks'), buildValidTask('user-a', { title: 'a'.repeat(121) })),
    )
    await assertFails(
      addDoc(
        collection(db, 'tasks'),
        buildValidTask('user-a', { description: 'b'.repeat(2001) }),
      ),
    )

    // Prioridad inválida
    await assertFails(
      addDoc(collection(db, 'tasks'), buildValidTask('user-a', { priority: 'urgent' })),
    )

    // Fecha inválida (mes 13 / formato incorrecto)
    await assertFails(
      addDoc(collection(db, 'tasks'), buildValidTask('user-a', { dueDate: '2026-13-01' })),
    )
    await assertFails(
      addDoc(collection(db, 'tasks'), buildValidTask('user-a', { dueDate: '18/12/2026' })),
    )

    // Campo extra no permitido
    await assertFails(
      addDoc(collection(db, 'tasks'), buildValidTask('user-a', { role: 'admin' })),
    )

    // completed true en create o createdAt falsificado
    await assertFails(
      addDoc(collection(db, 'tasks'), buildValidTask('user-a', { completed: true })),
    )
    await assertFails(
      addDoc(
        collection(db, 'tasks'),
        buildValidTask('user-a', {
          createdAt: Timestamp.fromDate(new Date('2020-01-01T00:00:00.000Z')),
        }),
      ),
    )

    // Colección fuera de /tasks denegada (incluida la colección server-only rateLimits)
    await assertFails(setDoc(doc(db, 'users', 'user-a'), { email: 'a@test.com' }))
    await assertFails(
      setDoc(doc(db, 'rateLimits', 'ses_verify_send_user_user-a'), {
        namespace: 'ses_verify_send',
        scope: 'user',
        timestamps: [],
        updatedAtMs: 0,
      }),
    )
    await assertFails(getDoc(doc(db, 'rateLimits', 'ses_verify_send_global')))
    await assertFails(getDocs(collection(db, 'rateLimits')))
  })

  it('deniega lectura, escritura, actualización y borrado de la colección server-only rateLimits a clientes autenticados y anónimos', async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const adminDb = context.firestore()
      await setDoc(doc(adminDb, 'rateLimits', 'ses_verify_send_user_user-a'), {
        namespace: 'ses_verify_send',
        scope: 'user',
        timestamps: [1_700_000_000_000],
        updatedAtMs: 1_700_000_000_000,
      })
      await setDoc(doc(adminDb, 'rateLimits', 'ses_summary_send_global'), {
        namespace: 'ses_summary_send',
        scope: 'global',
        timestamps: [1_700_000_000_000],
        updatedAtMs: 1_700_000_000_000,
      })
    })

    const unauthDb = testEnv.unauthenticatedContext().firestore()
    const authDb = testEnv.authenticatedContext('user-a').firestore()

    for (const db of [unauthDb, authDb]) {
      await assertFails(getDoc(doc(db, 'rateLimits', 'ses_verify_send_user_user-a')))
      await assertFails(getDoc(doc(db, 'rateLimits', 'ses_summary_send_global')))
      await assertFails(getDocs(collection(db, 'rateLimits')))
      await assertFails(
        updateDoc(doc(db, 'rateLimits', 'ses_verify_send_user_user-a'), {
          timestamps: [],
        }),
      )
      await assertFails(deleteDoc(doc(db, 'rateLimits', 'ses_verify_send_user_user-a')))
      await assertFails(deleteDoc(doc(db, 'rateLimits', 'ses_summary_send_global')))
    }
  })

  it('sincroniza cambios en tiempo real entre dos sesiones del propietario y detiene avisos tras unsubscribe', async () => {
    const sessionOneDb = testEnv.authenticatedContext('user-a').firestore()
    const sessionTwoDb = testEnv.authenticatedContext('user-a').firestore()

    const receivedSnapshots: { title: string; completed: boolean }[][] = []
    const unsubscribe = onSnapshot(
      query(collection(sessionOneDb, 'tasks'), where('userId', '==', 'user-a')),
      (snapshot) => {
        receivedSnapshots.push(
          snapshot.docs.map((docSnap) => ({
            title: String(docSnap.data().title),
            completed: Boolean(docSnap.data().completed),
          })),
        )
      },
    )

    await waitForCondition(() => receivedSnapshots.length >= 1)
    expect(receivedSnapshots[0]).toEqual([])

    const createdRef = await assertSucceeds(
      addDoc(
        collection(sessionTwoDb, 'tasks'),
        buildValidTask('user-a', { title: 'Sincronizada en sesión 2' }),
      ),
    )

    await waitForCondition(() =>
      receivedSnapshots.some(
        (items) => items.length === 1 && items[0].title === 'Sincronizada en sesión 2',
      ),
    )

    await assertSucceeds(
      updateDoc(createdRef, {
        completed: true,
        updatedAt: serverTimestamp(),
      }),
    )

    await waitForCondition(() =>
      receivedSnapshots.some(
        (items) => items.length === 1 && items[0].completed === true,
      ),
    )

    // Cancelar suscripción y confirmar que no llegan nuevas notificaciones tras eliminar
    unsubscribe()
    const countAfterUnsub = receivedSnapshots.length

    await assertSucceeds(deleteDoc(createdRef))
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 150))
    expect(receivedSnapshots.length).toBe(countAfterUnsub)
  })
})
