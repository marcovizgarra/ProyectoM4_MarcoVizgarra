export type SummaryPriority = 'low' | 'medium' | 'high'

export interface SummaryTaskItem {
  readonly id: string
  readonly title: string
  readonly description: string
  readonly completed: boolean
  readonly priority: SummaryPriority
  readonly dueDate: string | null
}

export interface SummaryEmailContent {
  readonly subject: string
  readonly text: string
  readonly html: string
}

const PRIORITY_LABELS: Record<SummaryPriority, string> = {
  high: 'Alta',
  medium: 'Media',
  low: 'Baja',
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function computeProgressPercentage(completed: number, total: number): number {
  if (total <= 0 || completed <= 0) {
    return 0
  }
  if (completed >= total) {
    return 100
  }
  return Math.max(1, Math.min(99, Math.round((completed / total) * 100)))
}

export function buildSummaryEmail(
  recipientEmail: string,
  tasks: readonly SummaryTaskItem[],
): SummaryEmailContent {
  const total = tasks.length
  const completedTasks = tasks.filter((task) => task.completed)
  const pendingTasks = tasks.filter((task) => !task.completed)
  const completedCount = completedTasks.length
  const pendingCount = pendingTasks.length
  const percentage = computeProgressPercentage(completedCount, total)

  const subject = `TodoApp · Resumen de tus tareas (${completedCount}/${total} completadas)`

  const formatTaskTextLine = (task: SummaryTaskItem) => {
    const status = task.completed ? '[Completada]' : '[Pendiente]'
    const priority = `Prioridad: ${PRIORITY_LABELS[task.priority]}`
    const due = task.dueDate ? ` · Vence: ${task.dueDate}` : ''
    const desc = task.description ? `\n  ${task.description}` : ''
    return `- ${status} ${task.title} (${priority}${due})${desc}`
  }

  const orderedTasks = [...pendingTasks, ...completedTasks]
  const textBodyLines =
    orderedTasks.length > 0
      ? orderedTasks.map(formatTaskTextLine).join('\n')
      : 'Todavía no tenés tareas registradas en tu espacio de trabajo.'

  const text = [
    `Hola (${recipientEmail}),`,
    '',
    'Este es el resumen actual de tus tareas en TodoApp:',
    `- Total: ${total}`,
    `- Completadas: ${completedCount}`,
    `- Pendientes: ${pendingCount}`,
    `- Progreso general: ${percentage}%`,
    '',
    'Detalle de tareas:',
    textBodyLines,
  ].join('\n')

  const taskListHtml =
    orderedTasks.length > 0
      ? `<ul style="list-style:none;padding:0;margin:16px 0 0;">${orderedTasks
          .map((task) => {
            const safeTitle = escapeHtml(task.title)
            const safeDescription = task.description
              ? `<p style="margin:4px 0 0;color:#475569;font-size:13px;">${escapeHtml(task.description)}</p>`
              : ''
            const statusText = task.completed ? 'Completada' : 'Pendiente'
            const statusColor = task.completed ? '#059669' : '#d97706'
            const dueHtml = task.dueDate
              ? ` · Vence: ${escapeHtml(task.dueDate)}`
              : ''

            return `<li style="padding:12px;margin-bottom:10px;border:1px solid #e2e8f0;border-radius:8px;background:#ffffff;">
              <div style="font-weight:600;color:#0f172a;font-size:14px;${task.completed ? 'text-decoration:line-through;color:#64748b;' : ''}">${safeTitle}</div>
              ${safeDescription}
              <div style="margin-top:6px;font-size:12px;color:#64748b;">
                <span style="color:${statusColor};font-weight:600;">${statusText}</span> · Prioridad ${PRIORITY_LABELS[task.priority]}${dueHtml}
              </div>
            </li>`
          })
          .join('')}</ul>`
      : '<p style="color:#475569;font-size:14px;">Todavía no tenés tareas registradas en tu espacio de trabajo.</p>'

  const html = `<!doctype html>
<html lang="es">
  <body style="margin:0;padding:24px;background:#f8fafc;font-family:Inter,system-ui,-apple-system,sans-serif;color:#0f172a;">
    <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:24px;">
      <h1 style="margin:0 0 8px;font-size:20px;color:#7c3aed;">TodoApp · Resumen de tareas</h1>
      <p style="margin:0 0 16px;color:#475569;font-size:14px;">
        Resumen para <strong>${escapeHtml(recipientEmail)}</strong>
      </p>
      <div style="padding:12px 16px;border-radius:8px;background:#f1f5f9;font-size:14px;color:#0f172a;">
        <strong>Progreso general:</strong> ${completedCount} de ${total} tareas completadas (${percentage}%)<br />
        <span>Total: ${total} · Completadas: ${completedCount} · Pendientes: ${pendingCount}</span>
      </div>
      ${taskListHtml}
    </div>
  </body>
</html>`

  return { subject, text, html }
}
