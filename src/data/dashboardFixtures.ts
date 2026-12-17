import type { Task } from '../types/task'

type SeedTaskBlueprint = Omit<Task, 'userId' | 'createdAt' | 'updatedAt'>

const DEMO_SEED_BLUEPRINTS: readonly SeedTaskBlueprint[] = [
  {
    id: 'demo-task-1',
    title: 'Implementar Firebase Auth',
    description: 'Configurar registro, login y persistencia de sesión.',
    completed: false,
    priority: 'high',
    dueDate: '2026-12-18',
  },
  {
    id: 'demo-task-2',
    title: 'Diseñar componentes',
    description: 'Crear componentes reutilizables de la interfaz.',
    completed: false,
    priority: 'medium',
    dueDate: '2026-12-20',
  },
  {
    id: 'demo-task-3',
    title: 'Definir arquitectura',
    description: 'Separación de responsabilidades y servicios.',
    completed: true,
    priority: 'high',
    dueDate: '2026-12-12',
  },
  {
    id: 'demo-task-4',
    title: 'Integrar Cloud Firestore',
    description: 'Persistencia y sincronización.',
    completed: false,
    priority: 'high',
    dueDate: '2026-12-21',
  },
  {
    id: 'demo-task-5',
    title: 'Configurar AWS SES',
    description: 'Notificaciones por email.',
    completed: false,
    priority: 'medium',
    dueDate: '2026-12-22',
  },
  {
    id: 'demo-task-6',
    title: 'Implementar testing',
    description: 'Verificar componentes y operaciones.',
    completed: false,
    priority: 'medium',
    dueDate: '2026-12-23',
  },
  {
    id: 'demo-task-7',
    title: 'Configurar Vite',
    description: 'Inicializar React y TypeScript.',
    completed: true,
    priority: 'low',
    dueDate: '2026-12-10',
  },
  {
    id: 'demo-task-8',
    title: 'Organizar repositorio',
    description: 'Definir estructura.',
    completed: true,
    priority: 'low',
    dueDate: '2026-12-11',
  },
  {
    id: 'demo-task-9',
    title: 'Revisar rúbrica',
    description: 'Identificar requisitos.',
    completed: true,
    priority: 'medium',
    dueDate: '2026-12-11',
  },
  {
    id: 'demo-task-10',
    title: 'Modelar tareas',
    description: 'Definir interfaces.',
    completed: true,
    priority: 'high',
    dueDate: '2026-12-13',
  },
  {
    id: 'demo-task-11',
    title: 'Configurar ESLint',
    description: 'Reglas de calidad.',
    completed: true,
    priority: 'low',
    dueDate: '2026-12-13',
  },
  {
    id: 'demo-task-12',
    title: 'Identidad visual',
    description: 'Seleccionar colores.',
    completed: true,
    priority: 'medium',
    dueDate: '2026-12-14',
  },
]

export function createDemoSeedTasks(userId: string): Task[] {
  const baseTimestamp = Date.parse('2026-12-15T12:00:00.000Z')

  return DEMO_SEED_BLUEPRINTS.map((item, index) => {
    const iso = new Date(baseTimestamp - index * 60_000).toISOString()
    return {
      ...item,
      userId,
      createdAt: iso,
      updatedAt: iso,
    }
  })
}
