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
import { getDaysInMonth, isLeapYear } from '../../src/utils/date'

const PROJECT_ID = 'demo-todoapp-rules'
const [FIRESTORE_HOST, rawPort] = (
  process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8088'
).split(':')
const FIRESTORE_PORT = Number(rawPort) || 8088

let testEnv: RulesTestEnvironment

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

function formatUtcDateOnly(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`
}

function addUtcDays(baseUtcDate: Date, days: number): Date {
  return new Date(
    Date.UTC(
      baseUtcDate.getUTCFullYear(),
      baseUtcDate.getUTCMonth(),
      baseUtcDate.getUTCDate() + days,
    ),
  )
}

function addUtcYearsClamped(baseUtcDate: Date, years: number): Date {
  const targetYear = baseUtcDate.getUTCFullYear() + years
  const month = baseUtcDate.getUTCMonth() + 1
  const clampedDay = Math.min(baseUtcDate.getUTCDate(), getDaysInMonth(targetYear, month))
  return new Date(Date.UTC(targetYear, month - 1, clampedDay))
}

async function getEmulatorTodayUtc(): Promise<Date> {
  let serverDate = new Date()
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore()
    const probeRef = doc(db, '_clockProbe', 'now')
    await setDoc(probeRef, { now: serverTimestamp() })
    const snap = await getDoc(probeRef)
    const ts = snap.data()?.now as Timestamp | undefined
    if (ts) {
      serverDate = ts.toDate()
    }
    await deleteDoc(probeRef)
  })
  return new Date(
    Date.UTC(serverDate.getUTCFullYear(), serverDate.getUTCMonth(), serverDate.getUTCDate()),
  )
}

function findCalendarYearInWindow(
  minDate: Date,
  maxDate: Date,
  predicate: (year: number) => boolean,
): number {
  const startYear = minDate.getUTCFullYear()
  const endYear = maxDate.getUTCFullYear()
  for (let year = startYear; year <= endYear; year += 1) {
    if (!predicate(year)) {
      continue
    }
    const feb28 = new Date(Date.UTC(year, 1, 28))
    if (feb28 >= minDate && feb28 <= maxDate) {
      return year
    }
  }
  throw new Error('No se encontró un año dentro de la ventana dinámica para la prueba.')
}

function buildValidTask(
  userId: string,
  overrides: Record<string, unknown> = {},
  referenceTodayUtc: Date = new Date(),
) {
  const defaultDueDate = formatUtcDateOnly(addUtcDays(referenceTodayUtc, 7))
  return {
    userId,
    title: 'Implementar reglas seguras',
    description: 'Validar acceso exclusivo del propietario.',
    completed: false,
    priority: 'high',
    dueDate: defaultDueDate,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  }
}

async function seedTask(
  taskId: string,
  userId: string,
  overrides: Record<string, unknown> = {},
) {
  const todayUtc = await getEmulatorTodayUtc()
  const createdAtDate = addUtcDays(todayUtc, -30)
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore()
    await setDoc(doc(db, 'tasks', taskId), {
      userId,
      title: 'Tarea existente',
      description: 'Descripción inicial',
      completed: false,
      priority: 'medium',
      dueDate: formatUtcDateOnly(addUtcDays(todayUtc, 5)),
      createdAt: Timestamp.fromDate(createdAtDate),
      updatedAt: Timestamp.fromDate(createdAtDate),
      ...overrides,
    })
  })
}

function waitForCondition(check: () => boolean, timeoutMs = 3000): Promise<void> {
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
        rejectPromise(
          new Error('Tiempo de espera agotado para snapshot en Firestore Emulator.'),
        )
      }
    }, 25)
  })
}

describe('Firestore Security Rules — Etapa 2.3 y endurecimiento de fechas Etapa 3.1', () => {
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
    const todayUtc = await getEmulatorTodayUtc()
    const db = testEnv.authenticatedContext('user-a').firestore()

    const createdRef = await assertSucceeds(
      addDoc(collection(db, 'tasks'), buildValidTask('user-a', {}, todayUtc)),
    )
    await assertSucceeds(
      addDoc(
        collection(db, 'tasks'),
        buildValidTask('user-a', { dueDate: null, description: '' }, todayUtc),
      ),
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

    await assertFails(getDoc(doc(dbUserB, 'tasks', 'task-a')))
    await assertFails(getDocs(collection(dbUserB, 'tasks')))
    await assertFails(
      getDocs(query(collection(dbUserB, 'tasks'), where('userId', '==', 'user-a'))),
    )
    await assertFails(addDoc(collection(dbUserB, 'tasks'), buildValidTask('user-a')))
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
    const todayUtc = await getEmulatorTodayUtc()
    const db = testEnv.authenticatedContext('user-a').firestore()

    await assertFails(
      addDoc(collection(db, 'tasks'), buildValidTask('user-a', { title: '' }, todayUtc)),
    )
    await assertFails(
      addDoc(collection(db, 'tasks'), buildValidTask('user-a', { title: '   ' }, todayUtc)),
    )

    await assertFails(
      addDoc(
        collection(db, 'tasks'),
        buildValidTask('user-a', { title: 'a'.repeat(121) }, todayUtc),
      ),
    )
    await assertFails(
      addDoc(
        collection(db, 'tasks'),
        buildValidTask('user-a', { description: 'b'.repeat(2001) }, todayUtc),
      ),
    )

    await assertFails(
      addDoc(
        collection(db, 'tasks'),
        buildValidTask('user-a', { priority: 'urgent' }, todayUtc),
      ),
    )

    await assertFails(
      addDoc(
        collection(db, 'tasks'),
        buildValidTask('user-a', { dueDate: `${todayUtc.getUTCFullYear() + 1}-13-01` }, todayUtc),
      ),
    )
    await assertFails(
      addDoc(
        collection(db, 'tasks'),
        buildValidTask('user-a', { dueDate: '18/12/2026' }, todayUtc),
      ),
    )

    await assertFails(
      addDoc(
        collection(db, 'tasks'),
        buildValidTask('user-a', { role: 'admin' }, todayUtc),
      ),
    )

    await assertFails(
      addDoc(
        collection(db, 'tasks'),
        buildValidTask('user-a', { completed: true }, todayUtc),
      ),
    )
    await assertFails(
      addDoc(
        collection(db, 'tasks'),
        buildValidTask(
          'user-a',
          {
            createdAt: Timestamp.fromDate(new Date('2020-01-01T00:00:00.000Z')),
          },
          todayUtc,
        ),
      ),
    )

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
    const todayUtc = await getEmulatorTodayUtc()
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
        buildValidTask('user-a', { title: 'Sincronizada en sesión 2' }, todayUtc),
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

    unsubscribe()
    const countAfterUnsub = receivedSnapshots.length

    await assertSucceeds(deleteDoc(createdRef))
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 150))
    expect(receivedSnapshots.length).toBe(countAfterUnsub)
  })

  describe('Endurecimiento de fechas de vencimiento (Etapa 3.1)', () => {
    it('acepta fecha actual, límite máximo de 5 años, tolerancia horaria exacta (±1 día UTC) y vencimiento null', async () => {
      const todayUtc = await getEmulatorTodayUtc()
      const minAllowed = addUtcDays(todayUtc, -1)
      const exactFiveYears = addUtcYearsClamped(todayUtc, 5)
      const maxAllowed = addUtcYearsClamped(addUtcDays(todayUtc, 1), 5)

      const db = testEnv.authenticatedContext('user-a').firestore()

      await assertSucceeds(
        addDoc(collection(db, 'tasks'), buildValidTask('user-a', { dueDate: null }, todayUtc)),
      )
      await assertSucceeds(
        addDoc(
          collection(db, 'tasks'),
          buildValidTask('user-a', { dueDate: formatUtcDateOnly(todayUtc) }, todayUtc),
        ),
      )
      // Simula usuario en huso UTC-X creando tarea para "hoy" local justo después de medianoche UTC
      await assertSucceeds(
        addDoc(
          collection(db, 'tasks'),
          buildValidTask('user-a', { dueDate: formatUtcDateOnly(minAllowed) }, todayUtc),
        ),
      )
      await assertSucceeds(
        addDoc(
          collection(db, 'tasks'),
          buildValidTask('user-a', { dueDate: formatUtcDateOnly(exactFiveYears) }, todayUtc),
        ),
      )
      // Simula usuario en huso UTC+X creando tarea en su límite de 5 años justo antes de medianoche UTC
      await assertSucceeds(
        addDoc(
          collection(db, 'tasks'),
          buildValidTask('user-a', { dueDate: formatUtcDateOnly(maxAllowed) }, todayUtc),
        ),
      )
    })

    it('rechaza fechas fuera del rango dinámico y de la tolerancia horaria, además de 1998 y 3350', async () => {
      const todayUtc = await getEmulatorTodayUtc()
      const minAllowed = addUtcDays(todayUtc, -1)
      const beforeTolerance = addUtcDays(todayUtc, -2)
      const maxAllowed = addUtcYearsClamped(addUtcDays(todayUtc, 1), 5)
      const afterTolerance = addUtcDays(maxAllowed, 1)

      const db = testEnv.authenticatedContext('user-a').firestore()

      // Controles positivos inmediatamente adyacentes a los límites
      await assertSucceeds(
        addDoc(
          collection(db, 'tasks'),
          buildValidTask('user-a', { dueDate: formatUtcDateOnly(minAllowed) }, todayUtc),
        ),
      )
      await assertSucceeds(
        addDoc(
          collection(db, 'tasks'),
          buildValidTask('user-a', { dueDate: formatUtcDateOnly(maxAllowed) }, todayUtc),
        ),
      )

      // Rechazos por fuera de rango / tolerancia
      await assertFails(
        addDoc(
          collection(db, 'tasks'),
          buildValidTask('user-a', { dueDate: formatUtcDateOnly(beforeTolerance) }, todayUtc),
        ),
      )
      await assertFails(
        addDoc(
          collection(db, 'tasks'),
          buildValidTask('user-a', { dueDate: formatUtcDateOnly(afterTolerance) }, todayUtc),
        ),
      )
      await assertFails(
        addDoc(
          collection(db, 'tasks'),
          buildValidTask('user-a', { dueDate: '1998-05-15' }, todayUtc),
        ),
      )
      await assertFails(
        addDoc(
          collection(db, 'tasks'),
          buildValidTask('user-a', { dueDate: '3350-01-01' }, todayUtc),
        ),
      )
      await assertFails(
        addDoc(
          collection(db, 'tasks'),
          buildValidTask('user-a', { dueDate: '0000-01-01' }, todayUtc),
        ),
      )
    })

    it('valida correctamente años bisiestos y no bisiestos dentro de la ventana dinámica', async () => {
      const todayUtc = await getEmulatorTodayUtc()
      const maxAllowed = addUtcYearsClamped(addUtcDays(todayUtc, 1), 5)
      const leapYear = findCalendarYearInWindow(todayUtc, maxAllowed, isLeapYear)
      const nonLeapYear = findCalendarYearInWindow(
        todayUtc,
        maxAllowed,
        (year) => !isLeapYear(year),
      )

      const db = testEnv.authenticatedContext('user-a').firestore()

      // Bisiesto válido: 29 de febrero permitido
      await assertSucceeds(
        addDoc(
          collection(db, 'tasks'),
          buildValidTask('user-a', { dueDate: `${leapYear}-02-29` }, todayUtc),
        ),
      )
      // Control positivo en año no bisiesto: 28 de febrero permitido
      await assertSucceeds(
        addDoc(
          collection(db, 'tasks'),
          buildValidTask('user-a', { dueDate: `${nonLeapYear}-02-28` }, todayUtc),
        ),
      )
      // Año no bisiesto: 29 de febrero rechazado específicamente por calendario
      await assertFails(
        addDoc(
          collection(db, 'tasks'),
          buildValidTask('user-a', { dueDate: `${nonLeapYear}-02-29` }, todayUtc),
        ),
      )
    })

    it('rechaza fechas calendáricamente inexistentes (meses de 28/29/30/31 días) y formatos o tipos inválidos', async () => {
      const todayUtc = await getEmulatorTodayUtc()
      const safeFullYear = todayUtc.getUTCFullYear() + 1
      const db = testEnv.authenticatedContext('user-a').firestore()

      // Controles positivos para últimos días válidos de meses de 30 y 31 días
      await assertSucceeds(
        addDoc(
          collection(db, 'tasks'),
          buildValidTask('user-a', { dueDate: `${safeFullYear}-04-30` }, todayUtc),
        ),
      )
      await assertSucceeds(
        addDoc(
          collection(db, 'tasks'),
          buildValidTask('user-a', { dueDate: `${safeFullYear}-06-30` }, todayUtc),
        ),
      )
      await assertSucceeds(
        addDoc(
          collection(db, 'tasks'),
          buildValidTask('user-a', { dueDate: `${safeFullYear}-11-30` }, todayUtc),
        ),
      )
      await assertSucceeds(
        addDoc(
          collection(db, 'tasks'),
          buildValidTask('user-a', { dueDate: `${safeFullYear}-01-31` }, todayUtc),
        ),
      )

      // Fechas inexistentes dentro del año válido
      const nonexistentDates: unknown[] = [
        `${safeFullYear}-02-30`,
        `${safeFullYear}-02-31`,
        `${safeFullYear}-04-31`,
        `${safeFullYear}-06-31`,
        `${safeFullYear}-09-31`,
        `${safeFullYear}-11-31`,
        `${safeFullYear}-00-15`,
        `${safeFullYear}-13-15`,
        `${safeFullYear}-01-00`,
        `${safeFullYear}-01-32`,
        '',
        20270510,
      ]

      for (const invalidDueDate of nonexistentDates) {
        await assertFails(
          addDoc(
            collection(db, 'tasks'),
            buildValidTask('user-a', { dueDate: invalidDueDate }, todayUtc),
          ),
        )
      }
    })

    it('convierte correctamente meses y días 08 y 09 y acepta cambios de año (31/12 a 01/01)', async () => {
      const todayUtc = await getEmulatorTodayUtc()
      const safeFullYear = todayUtc.getUTCFullYear() + 1
      const db = testEnv.authenticatedContext('user-a').firestore()

      // Meses y días 08/09 (verificación de parseo decimal en CEL sin error octal)
      const validZeroPaddedDates = [
        `${safeFullYear}-08-08`,
        `${safeFullYear}-08-09`,
        `${safeFullYear}-09-08`,
        `${safeFullYear}-09-09`,
        `${safeFullYear}-08-31`,
        `${safeFullYear}-09-30`,
        `${safeFullYear}-12-31`,
        `${safeFullYear + 1}-01-01`,
      ]

      for (const validDate of validZeroPaddedDates) {
        await assertSucceeds(
          addDoc(
            collection(db, 'tasks'),
            buildValidTask('user-a', { dueDate: validDate }, todayUtc),
          ),
        )
      }

      // Control negativo sobre mes 09 (septiembre tiene 30 días, no 31)
      await assertFails(
        addDoc(
          collection(db, 'tasks'),
          buildValidTask('user-a', { dueDate: `${safeFullYear}-09-31` }, todayUtc),
        ),
      )
    })

    it('permite editar, completar y limpiar el vencimiento de tareas vencidas, y rechaza cambiarlo a una fecha inválida', async () => {
      const todayUtc = await getEmulatorTodayUtc()
      const maxAllowed = addUtcYearsClamped(addUtcDays(todayUtc, 1), 5)
      const nonLeapYear = findCalendarYearInWindow(
        todayUtc,
        maxAllowed,
        (year) => !isLeapYear(year),
      )
      const overdueDate = formatUtcDateOnly(addUtcDays(todayUtc, -30))

      await seedTask('overdue-task', 'user-a', { dueDate: overdueDate })
      const db = testEnv.authenticatedContext('user-a').firestore()
      const taskRef = doc(db, 'tasks', 'overdue-task')

      // Editar otros campos conservando implícitamente el vencimiento vencido
      await assertSucceeds(
        updateDoc(taskRef, {
          title: 'Título editado en tarea vencida',
          priority: 'high',
          updatedAt: serverTimestamp(),
        }),
      )

      // Editar reenviando explícitamente la misma fecha vencida original
      await assertSucceeds(
        updateDoc(taskRef, {
          description: 'Descripción editada preservando dueDate',
          dueDate: overdueDate,
          updatedAt: serverTimestamp(),
        }),
      )

      // Completar la tarea vencida conservando su fecha
      await assertSucceeds(
        updateDoc(taskRef, {
          completed: true,
          updatedAt: serverTimestamp(),
        }),
      )

      // Intentar cambiar dueDate a fechas inválidas o fuera de rango -> rechazado
      await assertFails(
        updateDoc(taskRef, {
          dueDate: `${nonLeapYear}-02-29`,
          updatedAt: serverTimestamp(),
        }),
      )
      await assertFails(
        updateDoc(taskRef, {
          dueDate: formatUtcDateOnly(addUtcDays(todayUtc, -2)),
          updatedAt: serverTimestamp(),
        }),
      )
      await assertFails(
        updateDoc(taskRef, {
          dueDate: '1998-05-15',
          updatedAt: serverTimestamp(),
        }),
      )
      await assertFails(
        updateDoc(taskRef, {
          dueDate: formatUtcDateOnly(addUtcDays(maxAllowed, 1)),
          updatedAt: serverTimestamp(),
        }),
      )

      // Eliminar el vencimiento asignando null -> permitido
      await assertSucceeds(
        updateDoc(taskRef, {
          dueDate: null,
          updatedAt: serverTimestamp(),
        }),
      )

      // Una vez limpiado a null, ya no puede volver a una fecha vencida
      await assertFails(
        updateDoc(taskRef, {
          dueDate: overdueDate,
          updatedAt: serverTimestamp(),
        }),
      )

      // Pero sí puede asignarse una nueva fecha válida dentro del rango
      await assertSucceeds(
        updateDoc(taskRef, {
          dueDate: formatUtcDateOnly(todayUtc),
          updatedAt: serverTimestamp(),
        }),
      )
    })

    it('permite operar documentos legacy con fecha inválida previa sin modificarla o limpiándola, sin permitir nuevas fechas inválidas', async () => {
      const todayUtc = await getEmulatorTodayUtc()
      const safeFullYear = todayUtc.getUTCFullYear() + 1
      await seedTask('legacy-invalid-date', 'user-a', {
        dueDate: `${safeFullYear}-02-30`,
      })

      const db = testEnv.authenticatedContext('user-a').firestore()
      const legacyRef = doc(db, 'tasks', 'legacy-invalid-date')

      // Completar o editar título sin tocar dueDate sigue funcionando
      await assertSucceeds(
        updateDoc(legacyRef, {
          completed: true,
          title: 'Tarea legacy completada',
          updatedAt: serverTimestamp(),
        }),
      )

      // No se puede cambiar a otra fecha inválida
      await assertFails(
        updateDoc(legacyRef, {
          dueDate: `${safeFullYear}-04-31`,
          updatedAt: serverTimestamp(),
        }),
      )

      // Se puede sanear asignando null
      await assertSucceeds(
        updateDoc(legacyRef, {
          dueDate: null,
          updatedAt: serverTimestamp(),
        }),
      )
    })
  })
})
