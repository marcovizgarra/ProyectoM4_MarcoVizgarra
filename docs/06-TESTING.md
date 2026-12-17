# Testing y criterios de aceptación
## Protocolo por etapa
Inspeccionar git status/diff. Instalar con npm ci (o npm install si se autorizó cambiar dependencias y lock). Ejecutar npm run build, npm run lint y npm run test (a configurar en 1.1 como vitest run); registrar comando, exit code y resultado. Si falta script o no se puede ejecutar, indicar no ejecutado y motivo. No inventar cobertura. Ejecutar npm run dev y comprobar manualmente en navegador. Agregar pruebas de comportamiento por etapa, no esperar a 3.1. Vitest + RTL + jsdom + jest-dom. Utilizar `@testing-library/user-event` cuando sea necesario simular interacciones del usuario, como clics, escritura o navegación mediante teclado. Evitar red real en unitarios.

| Etapa | Casos mínimos |
|---|---|
| 1.1 | Render base, tokens, focus, sin overflow horizontal |
| 1.2 | Dashboard fixture, semántica, 3 contadores, barra y scroll; responsive |
| 1.3 | Título vacío/espacios, crear, editar, cancelar, eliminar/cancelar, toggle, persistencia, error, unsubscribe |
| 1.4 | 0 tareas, 7/12, 100%, totales independientes de filtros, orden estable, fechas vencidas, títulos largos |
| 1.5 | Login/registro válido e inválido, sesión carga/recarga, logout, acceso directo privado, cambio de cuenta sin flash de datos |
| 1.6 | Loading, éxito, rechazo, click duplicado, feedback accesible |
| 1.7 | Flujo completo demo y regresión |
| 2.1 | Auth real con cuenta de prueba; mocks para unitarios |
| 2.2–2.3 | Emulator/rules: acceso sin autenticación denegado; el usuario autenticado puede crear, leer, actualizar y eliminar sus propias tareas con datos válidos; se deniega la lectura, listado y escritura de tareas de otros usuarios, incluida la creación con un userId ajeno; se deniega modificar el userId y escribir datos inválidos; comprobar cancelación de suscripción y sincronización entre dos sesiones |
| 2.4 | Token ausente/inválido, payload inválido, error SES mock, éxito, usuario no puede enviar a destinatario arbitrario; smoke test real sin mocks del entrypoint; envío real controlado |
| 2.5 | GoogleAuthProvider + signInWithPopup, cancelación/bloqueo popup, errores mapeados, cuentas previas con mismo correo sin duplicar `uid`, flujo Login/Register |
| 2.6 | Autenticado/no autenticado, `VerifiedForSendingStatus`, `pending`/`not_verified`/`expired`/`temporary_failure`/`firebase_unverified`, primera solicitud, duplicados, `AlreadyExistsException`, reenvío no destructivo (código probado con mocks; permiso IAM `ses:VerifyEmailIdentity` y reenvío real confirmados por el usuario en 3.1), destinatario ajeno rechazado, límites persistentes por usuario/globales/GET abusivos, comprobación backend en `send-summary`, carga real sin mocks de `@aws-sdk/client-sesv2` + `firebase-admin`, notificaciones en 3 niveles (campana/aviso 5s/footer), validación dinámica de fechas en cliente `[hoy, hoy+5 años]` y bisiestos, prevención de fallback silencioso a mocks y prueba en Emulator de denegación de `rateLimits/*` con `firebase-tools@15.40.0` |
| 3.1–3.3 | Regresión integral; validación avanzada de fechas en `firestore.rules` con Emulator sin fechas fijas (inexistentes, bisiestos válidos/inválidos, 1998/3350, fecha actual, límite 5 años y tolerancia ±1 día sobre la referencia UTC, cambios de año, meses/días `08` y `09`, `null`, edición/completado/limpieza de tareas vencidas, documentos legacy inválidos, rechazo de cambios a fecha inválida, acceso cruzado, no autenticado y `rateLimits` — probada en Emulator 14/14 y reglas publicadas manualmente en Firebase Console; funcionamiento real confirmado por el usuario); evaluación IAM (`ses:VerifyEmailIdentity`) y prueba real de reenvío SES; accesibilidad, responsive, rutas directas, producción real y evidencia de reglas |

## Evidencia
Guardar resultados en 07-PROGRESS.md: fecha, rama/commit, comandos y resultados, casos manuales y limitaciones. Capturas propias sin datos sensibles. Revisar teclado, labels, focus, aria-live, contraste y zoom. Cierre solo con aprobación humana. Las pruebas de seguridad no se sustituyen por mocks de frontend.

### Estado de auditoría 3.1 (17/12/2026)

En `ad5b645`: Antigravity registró 102/102 tests Vitest (23 archivos), 14/14 en Emulator (1 archivo), build/lint correctos y cero vulnerabilidades en `npm audit`. El usuario confirmó funcionamiento real tras publicar reglas y reenvío SES. ChatGPT revisó código y casos de prueba, estado Vercel y algoritmo de fechas (438.291 combinaciones matemáticas, sin fallos de inclusión del rango local; no es una ejecución de reglas). La repetición independiente de Vitest, Emulator y npm audit permanece pendiente. `npm audit` no cubre el CLI Firebase externo que invoca `npx`. No consta una ejecución de GitHub Actions para el commit consultado. Los resultados históricos no equivalen a cobertura porcentual ni certificación de seguridad.
