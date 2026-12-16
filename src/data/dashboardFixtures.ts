export type TaskFixturePriority = 'low' | 'medium' | 'high'

export interface DashboardTaskFixture {
  readonly id: string
  readonly title: string
  readonly description: string
  readonly completed: boolean
  readonly priority: TaskFixturePriority
  readonly dueDateLabel: string | null
}

export const DASHBOARD_TASK_FIXTURES: readonly DashboardTaskFixture[] = [
  {
    id: 'fixture-1',
    title: 'Implementar Firebase Auth',
    description: 'Configurar registro, login y persistencia de sesión.',
    completed: false,
    priority: 'high',
    dueDateLabel: '18 dic.',
  },
  {
    id: 'fixture-2',
    title: 'Diseñar componentes',
    description: 'Crear componentes reutilizables de la interfaz.',
    completed: false,
    priority: 'medium',
    dueDateLabel: '20 dic.',
  },
  {
    id: 'fixture-3',
    title: 'Definir arquitectura',
    description: 'Separación de responsabilidades y servicios.',
    completed: true,
    priority: 'high',
    dueDateLabel: '12 dic.',
  },
  {
    id: 'fixture-4',
    title: 'Integrar Cloud Firestore',
    description: 'Persistencia y sincronización.',
    completed: false,
    priority: 'high',
    dueDateLabel: '21 dic.',
  },
  {
    id: 'fixture-5',
    title: 'Configurar AWS SES',
    description: 'Notificaciones por email.',
    completed: false,
    priority: 'medium',
    dueDateLabel: '22 dic.',
  },
  {
    id: 'fixture-6',
    title: 'Implementar testing',
    description: 'Verificar componentes y operaciones.',
    completed: false,
    priority: 'medium',
    dueDateLabel: '23 dic.',
  },
  {
    id: 'fixture-7',
    title: 'Configurar Vite',
    description: 'Inicializar React y TypeScript.',
    completed: true,
    priority: 'low',
    dueDateLabel: '10 dic.',
  },
  {
    id: 'fixture-8',
    title: 'Organizar repositorio',
    description: 'Definir estructura.',
    completed: true,
    priority: 'low',
    dueDateLabel: '11 dic.',
  },
  {
    id: 'fixture-9',
    title: 'Revisar rúbrica',
    description: 'Identificar requisitos.',
    completed: true,
    priority: 'medium',
    dueDateLabel: '11 dic.',
  },
  {
    id: 'fixture-10',
    title: 'Modelar tareas',
    description: 'Definir interfaces.',
    completed: true,
    priority: 'high',
    dueDateLabel: '13 dic.',
  },
  {
    id: 'fixture-11',
    title: 'Configurar ESLint',
    description: 'Reglas de calidad.',
    completed: true,
    priority: 'low',
    dueDateLabel: '13 dic.',
  },
  {
    id: 'fixture-12',
    title: 'Identidad visual',
    description: 'Seleccionar colores.',
    completed: true,
    priority: 'medium',
    dueDateLabel: '14 dic.',
  },
]
