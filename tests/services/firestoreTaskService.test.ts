import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Firestore } from 'firebase/firestore'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  convertFirestoreTimestamp,
  createFirestoreTaskService,
  mapFirestoreError,
  mapFirestoreTaskDocument,
  TASKS_COLLECTION,
} from '../../src/services/firebase/firestoreTaskService'

const firestoreMocks = vi.hoisted(() => ({
  addDoc: vi.fn(),
  collection: vi.fn((_db: unknown, name: string) => ({ type: 'collection', name })),
  deleteDoc: vi.fn(),
  doc: vi.fn((_db: unknown, name: string, id: string) => ({ type: 'doc', name, id })),
  getFirestore: vi.fn(),
  onSnapshot: vi.fn(),
  query: vi.fn((...args: unknown[]) => ({ type: 'query', args })),
  serverTimestamp: vi.fn(() => ({ __sentinel: 'SERVER_TIMESTAMP' })),
  updateDoc: vi.fn(),
  where: vi.fn((field: string, op: string, value: unknown) => ({
    type: 'where',
    field,
    op,
    value,
  })),
}))

vi.mock('firebase/firestore', () => firestoreMocks)

const FAKE_DB = {} as Firestore

describe('firestoreTaskService — CRUD, onSnapshot, timestamps y errores', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('convierte Timestamp a ISO y maneja timestamps pendientes (null) sin romper', () => {
    const fakeTimestamp = {
      toDate: () => new Date('2026-12-16T03:00:00.000Z'),
    }

    expect(convertFirestoreTimestamp(fakeTimestamp, '2026-12-16T00:00:00.000Z')).toBe(
      '2026-12-16T03:00:00.000Z',
    )
    expect(convertFirestoreTimestamp(null, '2026-12-16T04:00:00.000Z')).toBe(
      '2026-12-16T04:00:00.000Z',
    )

    const mapped = mapFirestoreTaskDocument(
      'doc-123',
      {
        userId: 'uid-1',
        title: 'Tarea Firestore',
        description: 'Sincronizada',
        completed: false,
        priority: 'high',
        dueDate: '2026-12-25',
        createdAt: fakeTimestamp,
        updatedAt: null,
      },
      '2026-12-16T04:00:00.000Z',
    )

    expect(mapped).toEqual({
      id: 'doc-123',
      userId: 'uid-1',
      title: 'Tarea Firestore',
      description: 'Sincronizada',
      completed: false,
      priority: 'high',
      dueDate: '2026-12-25',
      createdAt: '2026-12-16T03:00:00.000Z',
      updatedAt: '2026-12-16T04:00:00.000Z',
    })
  })

  it('suscribe por userId con onSnapshot, retorna unsubscribe y traduce errores de permiso', () => {
    const unsubscribeSpy = vi.fn()
    const fakeDoc = {
      id: 'task-1',
      data: () => ({
        userId: 'uid-owner',
        title: 'Persistida en Firestore',
        description: '',
        completed: true,
        priority: 'low',
        dueDate: null,
        createdAt: { toDate: () => new Date('2026-12-16T01:00:00.000Z') },
        updatedAt: { toDate: () => new Date('2026-12-16T02:00:00.000Z') },
      }),
    }

    const captured: { onError?: (error: unknown) => void } = {}
    firestoreMocks.onSnapshot.mockImplementation(
      (
        _query: unknown,
        onNext: (snap: { forEach: (cb: (d: typeof fakeDoc) => void) => void }) => void,
        onErr: (error: unknown) => void,
      ) => {
        captured.onError = onErr
        onNext({
          forEach: (cb) => cb(fakeDoc),
        })
        return unsubscribeSpy
      },
    )

    const service = createFirestoreTaskService(FAKE_DB)
    const onChange = vi.fn()
    const onError = vi.fn()

    const unsubscribe = service.subscribe('uid-owner', onChange, onError)

    expect(firestoreMocks.collection).toHaveBeenCalledWith(FAKE_DB, TASKS_COLLECTION)
    expect(firestoreMocks.where).toHaveBeenCalledWith('userId', '==', 'uid-owner')
    expect(onChange).toHaveBeenCalledWith([
      {
        id: 'task-1',
        userId: 'uid-owner',
        title: 'Persistida en Firestore',
        description: '',
        completed: true,
        priority: 'low',
        dueDate: null,
        createdAt: '2026-12-16T01:00:00.000Z',
        updatedAt: '2026-12-16T02:00:00.000Z',
      },
    ])

    captured.onError?.({ code: 'permission-denied' })
    expect(onError).toHaveBeenCalledTimes(1)
    expect(onError.mock.calls[0][0].message).toMatch(/no tenés permisos/i)

    unsubscribe()
    expect(unsubscribeSpy).toHaveBeenCalledTimes(1)
  })

  it('ejecuta create, update y remove con serverTimestamp, dueDate nullable y validación estricta', async () => {
    firestoreMocks.addDoc.mockResolvedValue({ id: 'new-doc' })
    firestoreMocks.updateDoc.mockResolvedValue(undefined)
    firestoreMocks.deleteDoc.mockResolvedValue(undefined)

    const service = createFirestoreTaskService(FAKE_DB)

    await service.create('uid-owner', {
      title: '  Nueva tarea cloud  ',
      description: 'Detalle',
      priority: 'medium',
      dueDate: null,
    })

    expect(firestoreMocks.addDoc).toHaveBeenCalledWith(
      { type: 'collection', name: TASKS_COLLECTION },
      {
        userId: 'uid-owner',
        title: 'Nueva tarea cloud',
        description: 'Detalle',
        completed: false,
        priority: 'medium',
        dueDate: null,
        createdAt: { __sentinel: 'SERVER_TIMESTAMP' },
        updatedAt: { __sentinel: 'SERVER_TIMESTAMP' },
      },
    )

    await service.update('uid-owner', 'new-doc', { completed: true })
    expect(firestoreMocks.updateDoc).toHaveBeenCalledWith(
      { type: 'doc', name: TASKS_COLLECTION, id: 'new-doc' },
      {
        completed: true,
        updatedAt: { __sentinel: 'SERVER_TIMESTAMP' },
      },
    )

    await expect(
      service.update('uid-owner', 'new-doc', {
        userId: 'otro-uid',
      } as never),
    ).rejects.toThrow(/no se permite modificar id, userId ni createdAt/i)

    await service.remove('uid-owner', 'new-doc')
    expect(firestoreMocks.deleteDoc).toHaveBeenCalledWith({
      type: 'doc',
      name: TASKS_COLLECTION,
      id: 'new-doc',
    })

    expect(mapFirestoreError({ code: 'unavailable' }, 'fallback').message).toMatch(
      /no está disponible/i,
    )
  })

  it('define firestore.rules de propietario estrictas y sin reglas abiertas', () => {
    const rules = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8')

    expect(rules).toContain("rules_version = '2';")
    expect(rules).toContain('match /tasks/{taskId}')
    expect(rules).toContain('request.auth != null')
    expect(rules).toContain('resource.data.userId == request.auth.uid')
    expect(rules).toContain('request.resource.data.userId == request.auth.uid')
    expect(rules).toContain('request.resource.data.userId == resource.data.userId')
    expect(rules).toContain('request.resource.data.createdAt == resource.data.createdAt')
    expect(rules).toContain('allow read, write: if false;')
    expect(rules).not.toMatch(/allow\s+read,\s*write:\s*if\s+true/i)
  })
})
