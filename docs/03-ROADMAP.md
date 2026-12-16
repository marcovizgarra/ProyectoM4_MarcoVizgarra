# Roadmap incremental
Plan operativo de implementación del proyecto. Cada etapa requiere plan aprobado, revisión, tests y commit semántico autorizado. No saltar etapas.

| Etapa | Alcance | Criterio de cierre | Commit sugerido |
|---|---|---|---|
| 1.0 | Auditoría y preparación (ChatGPT) | Base técnica, docs y referencia revisados, build/lint local | chore: prepare todoapp foundation |
| 1.1 | Base visual, estructura, tokens, layout y UI base; configurar Vitest/RTL | npm ci, build, lint, test inicial, shell responsive | feat: establish project layout and design system |
| 1.2 | Dashboard estático con fixtures 12/7/5, header, tarjetas, barra, scroll, placeholders visuales claramente inactivos | Fidelidad UI, scroll, tamaños, pruebas visuales/componentes | feat: implement dashboard layout |
| 1.3 | Tipos, MockTaskService, useTasks, CRUD y modales con demo uid | Crear/editar/eliminar/toggle, validación, persistencia, cleanup, tests | feat: implement mock task management |
| 1.4 | Estadísticas derivadas, filtros, orden prioridad, vencimientos | 0/58/100%, filtros sin afectar totales, fechas, tests | feat: add task statistics and filters |
| 1.5 | MockAuthService, login/registro/logout, sesión y rutas protegidas, menú | Recarga, errores, aislamiento lógico, sin contraseñas almacenadas | feat: implement mock authentication |
| 1.6 | MockEmailService, estados y toasts | Éxito/error, bloqueo envío duplicado, sin correo real | feat: implement mock email notifications |
| 1.7 | Auditoría frontend | Flujo demo completo, accesibilidad, build/lint/tests | refactor: improve frontend quality and consistency |
| 2.1 | Firebase Auth real | Login/registro/logout/sesión/rutas; no exponer tokens | feat: integrate firebase authentication |
| 2.2 | Firestore real, onSnapshot, reglas propietario iniciales | CRUD y persistencia, dos sesiones, cleanup y errores | feat: integrate firestore task persistence |
| 2.3 | Reglas de seguridad y pruebas | Acceso cruzado denegado, campos válidos, userId inmutable | test: verify firestore security rules |
| 2.4 | Vercel Function + AWS SES, validación identidad | Correo real, error, autorización y credenciales seguras | feat: send task summaries with aws ses |
| 2.5 | Autenticación con Google (`GoogleAuthProvider` + `signInWithPopup`) | Botón Google en login/registro, manejo popup/errores, cuentas previas sin duplicación, compatibilidad SES y tests | feat: add google authentication with firebase |
| 2.6 | Verificación automática de destinatarios en AWS SES Sandbox (`@aws-sdk/client-sesv2` + rate limit persistente + mejoras UX/hardening) | `/api/verify-email`, comprobación backend en `send-summary`, notificaciones en 3 niveles, validación dinámica de fechas en cliente, sin fallback silencioso a mocks, `firebase-tools@15.40.0` fijado, tests sin mocks y docs | feat: harden email notifications, date validation, and runtime config |
| 3.1 | Testing integral y seguridad | Regresión integral, validación avanzada de fechas en `firestore.rules` con Emulator, evaluación de permiso IAM `ses:VerifyEmailIdentity` y prueba real de reenvío, mocks, casos borde, build/lint/tests | test: verify end-to-end project behavior |
| 3.2 | Deploy Vercel | URL pública, variables, auth CRUD email reales | chore: configure production deployment |
| 3.3 | README y entrega | Rúbrica contrastada, evidencia, AI log, URL y repo | docs: finalize project documentation |

Bloque A (1.1–1.7) Antigravity con mocks; bloque B (2.1–2.6) integraciones revisadas por usuario/ChatGPT; bloque C (3.x) entrega. 1.0 es preparación previa, no cuenta dentro de las etapas de implementación. Drag & drop postergado. No añadir extras hasta completar requisitos.
