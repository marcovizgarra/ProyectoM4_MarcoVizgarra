# Requisitos — PI M4
Resumen propio de la presentación/consigna «Gestor estratégico de tareas» y rúbrica de Henry (no redistribuir originales).

## Obligatorios
- SPA React + TypeScript: componentes, props, hooks, diseño responsive mobile first, separación de lógica y UI.
- Registro con email/contraseña y/o Google, login, logout, sesión persistente, rutas privadas y errores claros.
- Crear tarea con título y descripción, listar, editar, eliminar, marcar completada; persistencia Firestore por userId, acceso exclusivo del propietario, loading/error y actualización automática (onSnapshot para objetivo excelente).
- Botón que envía resumen de todas las tareas del usuario por email mediante AWS SES, invocado por Vercel Functions; validar payload, identidad, estado de verificación de destinatario en SES Sandbox y errores, con estados loading/success/error, verificación automática de destinatarios sin dominio propio y credenciales privadas en servidor.
- Vitest + React Testing Library: unitarios, componentes, mocks de servicios externos, casos borde (tarea vacía, fallo serverless).
- Deploy público funcional Vercel, variables de entorno correctas, evidencia de reglas de Firestore, .env ignorado y .env.example sin valores reales.
- Arquitectura por capas, commits semánticos y README con descripción, decisiones, instalación, variables, URL producción, flujo email y reflexión de uso crítico de IA. Entregar enlace GitHub.

## Extras oficiales
Filtros todas/pendientes/completadas, vencimientos y orden por prioridad (previstos); drag & drop (postergado).
## Decisiones del proyecto
Dashboard, login, registro, modales crear/editar/eliminar, menú usuario, toasts, estadísticas y barra de progreso general. Autenticación con email/contraseña y Google (etapa 2.5), verificación automática de destinatarios en AWS SES Sandbox sin dominio propio (etapa 2.6) y avisos de verificación en 3 niveles (campana interactiva con indicador ámbar y panel, aviso temporal de ~5 s y footer compacto) sin un sistema general de notificaciones persistentes. No landing, perfil, Kanban, subtareas, progreso individual, categorías ni modo claro en alcance inicial. Mocks solo para desarrollo/testing intencional, sin fallback silencioso en producción/Preview.
## Criterio final
Verificar contra cada requisito de la rúbrica, no dar por hecho que un mock o un diseño satisface funcionalidad. La evaluación final exige comprensión del código.
