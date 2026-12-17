import { useContext, useEffect, useRef, useState } from 'react'
import { DeleteTaskModal } from '../components/dashboard/DeleteTaskModal'
import { EmailSummaryPanel } from '../components/dashboard/EmailSummaryPanel'
import { NotificationBell } from '../components/dashboard/NotificationBell'
import { ProgressSection } from '../components/dashboard/ProgressSection'
import { StatsCards } from '../components/dashboard/StatsCards'
import { TaskForm } from '../components/dashboard/TaskForm'
import { TaskList } from '../components/dashboard/TaskList'
import { TasksToolbar } from '../components/dashboard/TasksToolbar'
import { UserMenu } from '../components/dashboard/UserMenu'
import { WorkspaceHeader } from '../components/dashboard/WorkspaceHeader'
import { AppHeader } from '../components/layout/AppHeader'
import { AppShell } from '../components/layout/AppShell'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { Toast } from '../components/ui/Toast'
import { AuthContext } from '../context/authContextValue'
import { useEmailSummary } from '../hooks/useEmailSummary'
import { useTasks } from '../hooks/useTasks'
import { useUserPreferences } from '../hooks/useUserPreferences'
import {
  DEMO_USER_EMAIL,
  DEMO_USER_ID,
  emailService as defaultEmailService,
  taskService as defaultTaskService,
  type EmailService,
  type TaskService,
} from '../services'
import type { DateOnly, Task, TaskFormValues } from '../types/task'
import {
  filterAndSortTasks,
  type TaskFilter,
  type TaskSort,
} from '../utils/taskFilters'
import { calculateTaskStats } from '../utils/taskStats'
import './DashboardPage.css'

const PROGRESS_DETAIL_ID = 'progress-detail'

type FormModalState =
  | { readonly mode: 'create' }
  | { readonly mode: 'edit'; readonly task: Task }
  | null

export interface DashboardPageProps {
  userId?: string
  userEmail?: string | null
  onLogout?: () => Promise<void>
  service?: TaskService
  emailService?: EmailService
  todayLocal?: DateOnly
}

export function DashboardPage({
  userId,
  userEmail,
  onLogout,
  service = defaultTaskService,
  emailService: emailServiceProp,
  todayLocal,
}: DashboardPageProps) {
  const emailService = emailServiceProp ?? defaultEmailService
  const auth = useContext(AuthContext)
  const resolvedUserId = userId ?? auth?.user?.uid ?? DEMO_USER_ID
  const resolvedEmail =
    userEmail !== undefined ? userEmail : (auth?.user?.email ?? DEMO_USER_EMAIL)
  const resolvedLogout = onLogout ?? auth?.logout ?? (async () => {})
  const isLoggingOut = auth?.isSubmitting ?? false
  const isDemoAuth = auth?.isDemoMode ?? true
  const canAutoCheckEmail = Boolean(
    emailServiceProp || (auth?.user && (!isDemoAuth || emailService.isDemo)),
  )

  const [isProgressExpanded, setIsProgressExpanded] = useState(false)
  const [activeFilter, setActiveFilter] = useState<TaskFilter>('all')
  const [sortBy, setSortBy] = useState<TaskSort>('created-desc')
  const [formModal, setFormModal] = useState<FormModalState>(null)
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null)
  const [modalError, setModalError] = useState<string | null>(null)
  const inFlightDeleteIdsRef = useRef<Set<string>>(new Set())

  const { confirmDelete, setConfirmDelete } = useUserPreferences(resolvedUserId)

  const {
    tasks,
    loading,
    error,
    actionError,
    isSubmitting,
    pendingTaskIds,
    retry,
    clearActionError,
    createTask,
    updateTask,
    toggleTask,
    deleteTask,
  } = useTasks(resolvedUserId, service)

  const {
    isSending: isSendingEmail,
    verificationStatus,
    verificationError,
    isCheckingVerification,
    isRequestingVerification,
    isSendingAccountVerification,
    accountVerificationSent,
    feedback: emailFeedback,
    checkVerificationStatus,
    requestVerification,
    sendFirebaseAccountVerification,
    sendSummary,
    dismissFeedback: dismissEmailFeedback,
  } = useEmailSummary(emailService, {
    userId: resolvedUserId,
    autoCheckVerification: canAutoCheckEmail,
    sendAccountVerificationEmail: auth?.sendAccountVerificationEmail,
    refreshSessionVerification: auth?.refreshSessionVerification,
  })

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

  // Estadísticas siempre derivadas sobre todas las tareas, independientes del filtro activo
  const stats = calculateTaskStats(tasks)
  const visibleTasks = filterAndSortTasks(tasks, activeFilter, sortBy)

  const handleOpenCreate = () => {
    setModalError(null)
    clearActionError()
    setFormModal({ mode: 'create' })
  }

  const handleOpenEdit = (task: Task) => {
    setModalError(null)
    clearActionError()
    setFormModal({ mode: 'edit', task })
  }

  const handleCloseFormModal = () => {
    if (isSubmitting) {
      return
    }
    setModalError(null)
    setFormModal(null)
  }

  const handleSubmitForm = async (values: TaskFormValues) => {
    if (!formModal) {
      return
    }

    setModalError(null)
    try {
      if (formModal.mode === 'create') {
        await createTask(values)
      } else {
        const updatePayload =
          values.dueDate === formModal.task.dueDate
            ? {
                title: values.title,
                description: values.description,
                priority: values.priority,
              }
            : values
        await updateTask(formModal.task.id, updatePayload)
      }
      setFormModal(null)
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : 'No pudimos guardar la tarea.',
      )
    }
  }

  const executeDeleteTask = async (
    task: Task,
    options?: { readonly disableConfirmAfterSuccess?: boolean; readonly fromModal?: boolean },
  ) => {
    if (inFlightDeleteIdsRef.current.has(task.id) || pendingTaskIds.has(task.id)) {
      return
    }

    inFlightDeleteIdsRef.current.add(task.id)
    setModalError(null)
    try {
      await deleteTask(task.id)
      // Solo se desactiva la confirmación si la eliminación finalizó con éxito.
      if (options?.disableConfirmAfterSuccess) {
        setConfirmDelete(false)
      }
      if (options?.fromModal) {
        setDeleteTarget(null)
      }
    } catch (err) {
      if (options?.fromModal) {
        setModalError(
          err instanceof Error ? err.message : 'No pudimos eliminar la tarea.',
        )
      }
    } finally {
      inFlightDeleteIdsRef.current.delete(task.id)
    }
  }

  const handleOpenDelete = (task: Task) => {
    if (inFlightDeleteIdsRef.current.has(task.id) || pendingTaskIds.has(task.id)) {
      return
    }
    setModalError(null)
    clearActionError()
    if (!confirmDelete) {
      void executeDeleteTask(task, { fromModal: false })
      return
    }
    setDeleteTarget(task)
  }

  const handleCloseDelete = () => {
    if (isSubmitting) {
      return
    }
    setModalError(null)
    setDeleteTarget(null)
  }

  const handleConfirmDelete = async (task: Task, dontAskAgain: boolean) => {
    await executeDeleteTask(task, {
      disableConfirmAfterSuccess: dontAskAgain,
      fromModal: true,
    })
  }

  const handleToggleComplete = (task: Task) => {
    void toggleTask(task.id, !task.completed)
  }

  const showInlineActionError =
    actionError !== null && formModal === null && deleteTarget === null

  return (
    <>
      <AppShell
        header={
          <AppHeader
            actions={
              <>
                <NotificationBell
                  userId={resolvedUserId}
                  verificationStatus={verificationStatus}
                  verificationError={verificationError}
                  isCheckingVerification={isCheckingVerification}
                  isRequestingVerification={isRequestingVerification}
                  isSendingAccountVerification={isSendingAccountVerification}
                  accountVerificationSent={accountVerificationSent}
                  onRequestVerification={(resend) => {
                    void requestVerification({ resend })
                  }}
                  onCheckVerification={(forceRefresh) => {
                    void checkVerificationStatus({ forceRefresh, notifyResult: true })
                  }}
                  onSendAccountVerification={
                    auth?.sendAccountVerificationEmail
                      ? () => {
                          void sendFirebaseAccountVerification()
                        }
                      : undefined
                  }
                />
                <UserMenu
                  email={resolvedEmail}
                  isDemoMode={isDemoAuth}
                  isBusy={isLoggingOut}
                  confirmDelete={confirmDelete}
                  onToggleConfirmDelete={setConfirmDelete}
                  onLogout={resolvedLogout}
                />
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
            <StatsCards
              total={stats.total}
              completed={stats.completed}
              pending={stats.pending}
            />
            <ProgressSection
              completed={stats.completed}
              total={stats.total}
              isExpanded={isProgressExpanded}
              detailId={PROGRESS_DETAIL_ID}
            />
            <TasksToolbar
              activeFilter={activeFilter}
              onFilterChange={setActiveFilter}
              sortBy={sortBy}
              onSortChange={setSortBy}
              onNewTask={handleOpenCreate}
              disableNewTask={loading}
            />
            {showInlineActionError ? (
              <div className="dashboard-action-error" role="alert">
                <span>{actionError}</span>
                <Button variant="ghost" size="sm" onClick={clearActionError}>
                  Cerrar
                </Button>
              </div>
            ) : null}
          </>
        }
        contentLabel="Lista de tareas"
        footer={
          <EmailSummaryPanel
            verificationStatus={verificationStatus}
            verificationError={verificationError}
            isTasksLoading={loading}
            isSendingSummary={isSendingEmail}
            isCheckingVerification={isCheckingVerification}
            isRequestingVerification={isRequestingVerification}
            isSendingAccountVerification={isSendingAccountVerification}
            accountVerificationSent={accountVerificationSent}
            onSendSummary={() => {
              void sendSummary()
            }}
            onRequestVerification={(resend) => {
              void requestVerification({ resend })
            }}
            onCheckVerification={(forceRefresh) => {
              void checkVerificationStatus({ forceRefresh, notifyResult: true })
            }}
            onSendAccountVerification={
              auth?.sendAccountVerificationEmail
                ? () => {
                    void sendFirebaseAccountVerification()
                  }
                : undefined
            }
          />
        }
      >
        <TaskList
          tasks={visibleTasks}
          totalTaskCount={tasks.length}
          activeFilter={activeFilter}
          todayLocal={todayLocal}
          loading={loading}
          error={error}
          pendingTaskIds={pendingTaskIds}
          onRetry={retry}
          onNewTask={handleOpenCreate}
          onResetFilter={() => setActiveFilter('all')}
          onToggleComplete={handleToggleComplete}
          onEditTask={handleOpenEdit}
          onDeleteTask={handleOpenDelete}
        />
      </AppShell>

      <Modal
        isOpen={formModal !== null}
        title={formModal?.mode === 'edit' ? 'Editar tarea' : 'Nueva tarea'}
        onClose={handleCloseFormModal}
        canClose={!isSubmitting}
      >
        {formModal ? (
          <TaskForm
            key={formModal.mode === 'edit' ? formModal.task.id : 'create'}
            todayLocal={todayLocal}
            initialValues={
              formModal.mode === 'edit'
                ? {
                    title: formModal.task.title,
                    description: formModal.task.description,
                    priority: formModal.task.priority,
                    dueDate: formModal.task.dueDate,
                  }
                : undefined
            }
            submitLabel={
              formModal.mode === 'edit' ? 'Guardar cambios' : 'Crear tarea'
            }
            isSubmitting={isSubmitting}
            submitError={modalError}
            onSubmit={handleSubmitForm}
            onCancel={handleCloseFormModal}
          />
        ) : null}
      </Modal>

      <DeleteTaskModal
        task={deleteTarget}
        isDeleting={isSubmitting}
        error={modalError}
        onConfirm={handleConfirmDelete}
        onCancel={handleCloseDelete}
      />

      {emailFeedback ? (
        <Toast
          key={emailFeedback.id}
          variant={emailFeedback.variant}
          message={emailFeedback.message}
          onClose={dismissEmailFeedback}
        />
      ) : null}
    </>
  )
}
