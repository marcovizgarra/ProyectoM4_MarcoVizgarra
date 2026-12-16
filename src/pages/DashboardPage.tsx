import { useEffect, useState } from 'react'
import { ProgressSection } from '../components/dashboard/ProgressSection'
import { StatsCards } from '../components/dashboard/StatsCards'
import { TaskList } from '../components/dashboard/TaskList'
import { TasksToolbar } from '../components/dashboard/TasksToolbar'
import { WorkspaceHeader } from '../components/dashboard/WorkspaceHeader'
import { AppHeader } from '../components/layout/AppHeader'
import { AppShell } from '../components/layout/AppShell'
import { Button } from '../components/ui/Button'
import { BellIcon, MailIcon, UserIcon } from '../components/ui/Icons'
import { DASHBOARD_TASK_FIXTURES } from '../data/dashboardFixtures'
import './DashboardPage.css'

const PROGRESS_DETAIL_ID = 'progress-detail'

export function DashboardPage() {
  const [isProgressExpanded, setIsProgressExpanded] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return
    }

    const mobileViewport = window.matchMedia('(max-width: 767px)')
    const handleViewportChange = () => {
      setIsProgressExpanded(false)
    }

    mobileViewport.addEventListener('change', handleViewportChange)
    return () => {
      mobileViewport.removeEventListener('change', handleViewportChange)
    }
  }, [])

  const tasks = DASHBOARD_TASK_FIXTURES
  const total = tasks.length
  const completed = tasks.filter((task) => task.completed).length
  const pending = total - completed

  return (
    <AppShell
      header={
        <AppHeader
          actions={
            <>
              <span className="dashboard-header__bell" aria-hidden="true">
                <BellIcon size={20} />
              </span>
              <button
                type="button"
                className="dashboard-header__avatar"
                disabled
                aria-label="Menú de usuario (disponible en etapa 1.5)"
                title="Menú de usuario disponible en etapa 1.5"
              >
                <UserIcon size={20} />
              </button>
            </>
          }
        />
      }
      top={
        <>
          <WorkspaceHeader
            isProgressExpanded={isProgressExpanded}
            onToggleProgress={() => setIsProgressExpanded((prev) => !prev)}
            progressDetailId={PROGRESS_DETAIL_ID}
          />
          <StatsCards total={total} completed={completed} pending={pending} />
          <ProgressSection
            completed={completed}
            total={total}
            isExpanded={isProgressExpanded}
            detailId={PROGRESS_DETAIL_ID}
          />
          <TasksToolbar />
        </>
      }
      contentLabel="Lista de tareas"
      footer={
        <Button
          variant="secondary"
          fullWidth
          disabled
          className="dashboard-footer__email"
          title="Envío de resumen por email disponible en etapa 1.6"
        >
          <MailIcon size={18} />
          <span>Enviar resumen por email</span>
        </Button>
      }
    >
      <TaskList tasks={tasks} />
    </AppShell>
  )
}
