# Estado de implementación
Fecha: 2026-12-17. Proyecto Integrador M4 integrado en `main` (`a6f22ed`), desplegado en producción y entregado a Henry. Mejora posterior a la entrega implementada en rama `feat/compact-dashboard` (creada desde `main` `a6f22ed`), pendiente de revisión y aprobación humana antes de commit/push.

| Etapa | Estado |
|---|---|
| 1.0 | Integrada en `main` (`d68ab26`) |
| 1.1–1.7 | Completadas en ramas del Bloque A (`0fc4c41`) |
| 2.1 | Commiteada y pusheada (`f48bef1`); Auth real verificado por el usuario |
| 2.2 | Commiteada y pusheada (`23a08f3`); Firestore y `onSnapshot` reales verificados por el usuario |
| 2.3 | Commiteada y pusheada (`34bb26e`); tests de reglas reales en Firestore Emulator |
| 2.4 | Commiteada y pusheada (`6f0a085`, `968288e`, `011c67a`); envío real AWS SES verificado por el usuario en Vercel |
| 2.5 | Commiteada y pusheada (`20ba543`); Google Auth validado en entorno real en Vercel |
| 2.6 (base) | Commiteada y pusheada (`bdbc66b`); flujo principal de verificación autónoma y envío de resúmenes validado en entorno real en Vercel |
| 2.6 (UX & hardening) | Commiteada y pusheada (`0f9e4d1`) |
| 3.1–3.3 | Completadas, integradas en `main` (`a6f22ed`), desplegadas en producción y entregadas a Henry |
| Post-entrega (`feat/compact-dashboard`) | Implementada sobre `a6f22ed`; Vitest 107/107, Emulator 14/14, build/lint/audit en verde, mediciones reales y capturas antes/después en Chrome headless; pendiente aprobación humana |

## Registro Post-entrega — Optimización del dashboard y experiencia de usuario (`feat/compact-dashboard`)
- **Fecha, rama/commit, alcance:** 2026-12-17 · rama `feat/compact-dashboard` (creada desde `main` `a6f22ed`, sin commit aún) · mejora posterior a la entrega motivada por feedback de usuarios en notebooks de altura reducida.
- **Cambios y decisiones:**
  - **Bloque A (rediseño visual y responsive por ancho y altura):**
    - `StatsCards`: eliminados fondos, bordes y sombras de tarjeta; fila única de 3 indicadores equitativos con icono + número en línea horizontal, etiqueta debajo, contenido centrado y divisores verticales discretos (42 px en `max-height: 800px`, 50–53 px en altura estándar).
    - `WorkspaceHeader`: título y descripción en una sola línea alineada por línea base en `>= 768px` (con wrap seguro), conservando apilamiento vertical y botón hamburguesa en mobile (`<= 767px`).
    - `ProgressSection`: eliminado fondo diferenciado en todos los estados (incluyendo mobile expandido), detalle inline en `>= 768px`, expansión animada preservada en mobile con `prefers-reduced-motion` y reglas intactas de la barra (0% vacía, parcial con `progress-panel__fill--partial` difuminada hacia transparente y 100% con `progress-panel__fill--complete` sólida).
    - `TasksToolbar`: selector de ordenamiento sin fondo ni borde visible en reposo, icono `ChevronDownIcon` discreto, hover sutil, foco visible y `<option>` con fondo `var(--color-surface)` legible.
    - `AppShell.css` / `AppHeader.css`: modo compacto progresivo en `@media (max-height: 800px)` conservando scroll independiente del listado, y respaldo de scroll general (`height: auto; overflow-y: visible`) en `@media (max-height: 600px)` para evitar que el listado quede comprimido o inaccesible (comprobado en `1280 × 500`).
  - **Bloque B (acciones independientes y preferencia de confirmación de eliminación):**
    - `TaskCard` + `Icons`: en `>= 768px`, botones independientes sin fondo permanente (lápiz neutro `EditIcon` y papelera roja suave `TrashIcon`) con tooltip, `aria-label` y foco visible; en `<= 767px` se conserva el menú desplegable existente. Ambos usan exactamente los mismos manejadores `onEdit`/`onDelete`.
    - `DeleteTaskModal` + `Modal`: icono papelera rojo + título `¿Eliminar tarea?`, mensaje con nombre entre comillas angulares, checkbox inicialmente desmarcado (reiniciado en cada apertura) `No volver a pedir confirmación`, aviso informativo condicional con icono violeta `InfoIcon` sin fondo ni borde visible solo al marcar el checkbox, foco inicial en `Cancelar`, y desactivación de confirmaciones únicamente cuando la eliminación finaliza con éxito (si falla, conserva la preferencia y muestra error).
    - `useUserPreferences` (`src/hooks/useUserPreferences.ts`): preferencia local en `localStorage` bajo `todoapp:preferences:${uid}:confirmDelete`, aislada por `uid`, default seguro `true` ante ausencia, valores inválidos o errores de almacenamiento, sin modificar Firestore ni sus reglas.
    - `UserMenu`: sección «Preferencias» dentro del desplegable existente con switch accesible (`role="switch"`, violeta activado / gris desactivado) «Confirmar antes de eliminar / Solicitar confirmación al eliminar tareas», sincronizado de inmediato con el modal y el borrado directo con protección anti-duplicados.
- **Mediciones reales antes/después en Chrome headless (12 tareas demo, 0 overflow horizontal en los 11 viewports):**
  - `1366 × 650` (notebook): indicadores `103px → 42px`, progreso `83px → 46px`, cabecera superior `372px → 212px`, área disponible para tareas **`90px → 296px`** (+206 px / +229%).
  - `1280 × 680` (notebook): indicadores `103px → 42px`, progreso `83px → 46px`, cabecera superior `372px → 212px`, área disponible para tareas **`120px → 326px`** (+206 px / +172%).
  - `1024 × 768` (tablet): cabecera superior `325px → 212px`, área disponible para tareas **`255px → 414px`** (+159 px).
  - `1440 × 900` (desktop): cabecera superior `372px → 243px`, área disponible para tareas **`340px → 487px`** (+147 px).
  - `1920 × 1080` (desktop): cabecera superior `372px → 243px`, área disponible para tareas **`520px → 667px`** (+147 px).
  - `768 × 1024` (tablet): cabecera superior `325px → 243px`, área disponible para tareas **`511px → 611px`** (+100 px).
  - `360 × 640` (mobile): cabecera superior `284px → 249px`, área disponible para tareas **`196px → 249px`** (+53 px).
  - `1280 × 500` (altura muy reducida): scroll general de página activo sin compresión ni recorte del listado.
- **Comandos ejecutados y resultados reales:**
  - `npm run test` (`vitest run`) → exit code `0` (**25 archivos, 107/107 tests aprobados**, incluyendo `useUserPreferences.test.tsx` y `DeleteConfirmationFlow.test.tsx`).
  - `npm run test:rules:emulator` (`firebase-tools@15.40.0`) → exit code `0` (**1 archivo, 14/14 tests aprobados**).
  - `npm run build` (`tsc -b && vite build`) → exit code `0` (108 módulos transformados).
  - `npm run lint` (`eslint .`) → exit code `0` (0 errores/advertencias).
  - `npm audit` → exit code `0` (**0 vulnerabilidades**).
- **Limitaciones y pendientes:**
  - La preferencia `confirmDelete` es local al navegador (`localStorage` por `uid`) y no se sincroniza entre dispositivos por decisión explícita de diseño.
  - La comprobación visual en Chrome headless se realizó en modo demo local (`VITE_USE_MOCKS=true`) sin tocar producción; queda pendiente la revisión visual manual del usuario, su aprobación de cierre y autorización de commit/push.
- **Aprobación del usuario:** Pendiente.

## Registro Etapa 3.1 — Auditoría independiente y comprobaciones reales (17/12/2026)

- **Base:** `ad5b6453f64ccba17e633080d4619ac6e2634ba1`, 17 commits por delante de `main`, sin divergencia hacia atrás al consultar GitHub. El último commit modificó solo reglas, pruebas de reglas y documentación. Estado GitHub del deploy Vercel: `success`.
- **AWS:** el usuario creó `TodoAppSESResendVerification`, con `ses:VerifyEmailIdentity`, recurso `*` y condición `aws:RequestedRegion = us-east-2`, y la asoció a `todoapp-ses` conservando las dos políticas anteriores. Confirmó reenvío real exitoso. La política de envío vigente se describe en `02-ARCHITECTURE.md`: ARN de identidades de la región/cuenta y condición `ses:FromAddress`, no exclusivamente ARN del remitente. No se requirieron nuevas credenciales ni redeploy para habilitar IAM.
- **Firestore:** el usuario confirmó que funciona todo tras la publicación manual de las reglas y la prueba de regresión solicitada. ChatGPT inspeccionó reglas, adaptador Firestore, autenticación, hooks, handlers, validación de payload, cuotas y casos de prueba. No identificó un fallo crítico en el código revisado. Se verificó además en Python la inclusión del rango local dentro del rango UTC de las reglas para 438.291 combinaciones de fechas de un ciclo gregoriano de 400 años y desplazamientos de referencia -1/0/+1 día: cero fallos. Es una comprobación matemática, no una ejecución del emulador.
- **Resultados registrados por Antigravity:** 102/102 Vitest, 14/14 Emulator, build/lint correctos y `npm audit` sin vulnerabilidades reportadas. No se han vuelto a ejecutar independientemente esos comandos. El acceso a GitHub mediante conector permitió inspección, pero el clon desde el entorno de ChatGPT falló por DNS; no se encontró ejecución GitHub Actions para el commit. El resultado de npm audit no cubre el CLI externo de Firebase ejecutado con npx.
- **Limitaciones aceptadas para el alcance académico:** cooldowns globales separados para verificación y resumen (posible rechazo temporal de AWS bajo concurrencia); UI sin cuenta regresiva basada en `Retry-After`; tolerancia de fechas aplicada antes de sumar cinco años (en transiciones de febrero puede equivaler a dos días de diferencia en el límite superior). No se recomienda añadir funcionalidades ni alterar código central por estos hallazgos.
- **Pendientes reales:** repetir comandos de verificación, aprobar cierre 3.1, integrar `main`, validar producción y URL pública, comprobar envío de resumen con la tercera cuenta si todavía no se realizó y completar evidencias de entrega. No se presume que todas las pruebas individuales manuales se ejecutaron: se registra la confirmación general del usuario.
- Los registros de etapas anteriores se conservan como historial; los pendientes o configuraciones descritos allí quedan sustituidos por este estado cuando corresponda.

## Registro Etapa 3.1 — Tarea 1: Endurecimiento de validación de fechas en `firestore.rules`
- **Fecha, rama/commit, etapa:** 2026-12-17 · rama `feat/stage-3-1-security-audit` (creada desde `feat/stage-2-6-ux-hardening` `0f9e4d1`, sin commit aún) · Etapa 3.1 (Auditoría integral y seguridad — reglas de fechas).
- **Cambios y decisiones:**
  - **`firestore.rules` (enfoque KISS, sin lecturas `get()`/`exists()` adicionales):**
    - Se extrajo la validación de `dueDate` fuera de `isValidTaskFields(data)` (conservando `'dueDate'` en `hasAll`/`hasOnly`) para que la validación general de campos nunca contradiga la excepción de `update` que preserva vencimientos vencidos o legacy sin modificar.
    - Se agregaron funciones puras: `isLeapYear(year)`, `daysInMonth(year, month)` (28/29/30/31 y regla gregoriana de bisiestos), `isValidDueDateFormat(value)` (corte previo a `split`/`int`), `isDateTimestampInAllowedRange(candidateDate)`, `isValidCalendarDueDateInRange(value)`, `isValidDueDateForCreate(value)` y `isValidDueDateForUpdate(newValue, oldValue)`.
    - Se conservaron intactas todas las protecciones previas: autenticación obligatoria, aislamiento por `userId`, inmutabilidad de `userId` y `createdAt`, lista cerrada de campos, tipos y longitudes (`title <= 120`, `description <= 2000`), `completed == false` en `create`, `createdAt`/`updatedAt == request.time`, denegación de `rateLimits/*` y catch-all `/{document=**}`.
    - No se modificó ningún archivo en `src/`, `api/`, AWS, Firebase Auth, Vercel ni `.env`.
  - **Diferencia expresa entre frontend y `firestore.rules`:**
    - **Frontend (`src/utils/date.ts`):** conserva el rango exacto en calendario local `[hoyLocal, hoyLocal + 5 años]` (con ajuste `29/02 → 28/02` en años destino no bisiestos).
    - **Reglas de Firestore (`firestore.rules`):** usan `request.time` (UTC, fuente confiable en servidor) con tolerancia máxima justificada de ±1 día sobre la fecha de referencia (`minDate = request.time.date() - 1d`, `maxDate = add5Years(request.time.date() + 1d)` con clamp `29/02 → 28/02`) para absorber todos los husos horarios (`UTC-12` a `UTC+14`) cerca de medianoche UTC sin falsos rechazos. La tolerancia existe **exclusivamente** en las reglas.
  - **Evaluación de documentos legacy (sin migrar ni eliminar datos):**
    - Documentos anteriores con fechas vencidas o calendáricamente inválidas (por ejemplo `2026-02-30` aceptado por la regex previa) siguen pudiendo leerse, eliminarse, completarse o editarse en otros campos mientras `dueDate` permanezca intacto (`newValue == oldValue && (oldValue == null || oldValue is string)`). También pueden limpiarse asignando `dueDate: null` o actualizarse a una fecha válida en rango. Ningún `create` ni `update` puede introducir una nueva fecha inválida o fuera de rango. En UI, `mapFirestoreTaskDocument` ya interpreta de forma segura fechas legacy inválidas como `null`.
  - **Pruebas dinámicas en Emulator (`tests/rules/firestore.rules.test.ts`):**
    - Se eliminaron las fechas fijas previas (`2026-12-25`, `2026-12-20`) reemplazándolas por helpers dinámicos alineados al reloj UTC real del emulador (`getEmulatorTodayUtc()`).
    - Se agregaron 7 suites/casos positivos y negativos independientes que verifican: fecha actual, límite de 5 años, límites exactos de la tolerancia ±1 día UTC y rechazos inmediatamente fuera de rango, `1998-05-15` / `3350-01-01` / `0000-01-01`, años bisiestos válidos e inválidos calculados dinámicamente en la ventana, meses de 28/29/30/31 días, conversiones numéricas de meses y días `08` y `09`, cambios de año (`31/12 → 01/01`), `dueDate: null`, edición/completado/limpieza de tareas vencidas, rechazo de reemplazo por fecha inválida y comportamiento con documentos legacy inválidos, además de las 7 pruebas previas de autenticación, aislamiento cruzado, inmutabilidad, campos inválidos, `rateLimits` y `onSnapshot`.
- **Comandos, resultados y pruebas:**
  - `npm run test:rules:emulator` (`firebase-tools@15.40.0` + `cloud-firestore-emulator-v1.22.0.jar`, Java Temurin 21 JRE instalado con autorización del usuario en esta PC) → exit code `0` (**1 archivo, 14/14 tests aprobados**). Verificado `firestore-debug.log` sin errores de evaluación dentro de las funciones de fecha (L9–L56).
  - `npm run test` (`vitest run`) → exit code `0` (**23 archivos, 102/102 tests aprobados**).
  - `npm run build` (`tsc -b && vite build`) → exit code `0` (107 módulos transformados).
  - `npm run lint` (`eslint .`) → exit code `0` (0 errores/advertencias).
  - `npm audit` → exit code `0` (**0 vulnerabilidades**).
- **Procedimiento de reversión:**
  - En repositorio local: `git checkout 0f9e4d1 -- firestore.rules` (o restaurar la versión previa de 73 líneas).
  - En Firebase Console (tras publicación manual): pestaña *Firestore Database → Rules → History* y restaurar la versión publicada anteriormente con un clic (o pegar la versión previa y publicar).
- **Limitaciones y pendientes:**
  - **Publicación y validación real:** las nuevas `firestore.rules` fueron **publicadas manualmente por el usuario en Firebase Console** (sin ejecutar `firebase deploy`); queda pendiente la validación manual en entorno real contra Firestore de producción.
  - Un cliente directo a Firestore todavía puede escribir una fecha 1 día anterior a `hoyUTC` o 1 día posterior a `hoyUTC + 5 años` por la tolerancia horaria UTC/local (margen mínimo justificado para no romper husos `UTC-12..UTC+14`).
  - En pruebas de Emulator, `request.time` usa el reloj UTC actual del host; los escenarios de cambio de año y medianoche UTC se verifican mediante fechas relativas exactas al límite de ±1 día y transición `31/12 → 01/01` dentro de la ventana.
  - Resto de Etapa 3.1 pendiente: regresión integral y evaluación del permiso IAM `ses:VerifyEmailIdentity` + prueba real de reenvío en AWS SES.
  - Pendiente aprobación humana y autorización explícita de commit.
- **Aprobación del usuario:** Pendiente.

## Registro Etapa 2.6 — Mejoras UX/UI y endurecimiento técnico
- **Fecha, rama/commit, etapa:** 2026-12-16 · rama `feat/stage-2-6-ux-hardening` (creada desde `bdbc66b`, sin commit aún) · Etapa 2.6 (hardening).
- **Cambios y decisiones:**
  - **Sistema de notificaciones en 3 niveles (fuente única `useEmailSummary`):**
    1. `NotificationBell` (`src/components/dashboard/NotificationBell.tsx` + `.css`) en el header de `DashboardPage`: botón accesible con indicador ámbar, glow suave, animación finita inicial (~4,5 s, sin parpadeo infinito, respetando `prefers-reduced-motion`), panel interactivo con cierre y retorno de foco en `Escape` diferenciando Firebase Auth vs AWS SES, y limpieza automática al verificarse el correo.
    2. Aviso temporal no bloqueante («Activá los resúmenes por email» / «Verificá tu correo electrónico para poder recibir el resumen de tus tareas.») mostrado una sola vez por sesión/usuario (`sessionStorage` + ref de respaldo), con auto-cierre de ~5 s, cierre manual y ocultación inmediata si el usuario inicia la verificación.
    3. Aviso persistente compacto en `EmailSummaryPanel` (`Verificar mi correo`, `Comprobar verificación`, `Reenviar correo`, distinción Firebase Auth vs AWS SES y recuperación del botón «Enviar resumen por email» al verificarse).
  - **Validación dinámica de fechas en cliente y servicios (`src/utils/date.ts`, `src/utils/taskValidation.ts`, `src/components/dashboard/TaskForm.tsx`, `src/pages/DashboardPage.tsx`, `src/services/mocks/mockTaskService.ts`):**
    - Calendario real (meses de 28/29/30/31 días y bisiestos) + rango dinámico `[hoy, hoy + 5 años]` (con ajuste seguro `29/02 → 28/02` en años destino no bisiestos) aplicado tanto en `min`/`max` de `<input type="date">` como en la validación de datos.
    - `dueDate` se mantiene opcional (`null`). Al editar o completar tareas ya vencidas sin cambiar `dueDate`, se conserva la fecha original sin forzar cambios.
    - **Limitación explícita (pendiente para Etapa 3.1):** `firestore.rules` **no fue modificada** en esta rama. Hasta implementar y probar en aislamiento la validación avanzada de fechas en `firestore.rules` durante la etapa 3.1, las restricciones de calendario real y rango `[hoy, hoy + 5 años]` se aplican en el cliente y los servicios frontend, pero **no están garantizadas aún por las reglas actuales de Firestore**.
  - **Prevención de fallback silencioso a mocks (`src/services/firebase/firebaseConfig.ts`, `src/services/index.ts`, `src/components/ui/ConfigurationErrorView.tsx`, `src/App.tsx`, `src/vite-env.d.ts`):**
    - `resolveRuntimeConfig()` exige las 6 variables `VITE_FIREBASE_*` completas y un `VITE_FIREBASE_AUTH_DOMAIN` válido (host sin `https://` ni rutas) en producción/Preview de Vercel. Si falta configuración en producción o está incompleta en cualquier entorno, renderiza `ConfigurationErrorView` mostrando solo los nombres de variables faltantes/inválidas (sin exponer valores) en lugar de activar mocks silenciosamente.
    - El modo demo/mock sigue operativo de forma intencional en desarrollo local sin `.env`, tests o con `VITE_USE_MOCKS=true` fuera de producción.
  - **Reproducibilidad de `firebase-tools` sin vulnerabilidades (`package.json`):**
    - Se evaluó instalar `firebase-tools@15.40.0` como `devDependency`, pero agregó 548 paquetes transitivos y **14 vulnerabilidades** (13 moderate, 1 high). Siguiendo el criterio de no introducir vulnerabilidades relevantes, se desinstaló de `devDependencies` (volviendo a **0 vulnerabilidades**) y se fijó la versión exacta en el script `test:rules:emulator` (`npx --yes firebase-tools@15.40.0 emulators:exec ...`), lo cual además protege frente a `firebase-tools@16` (que retirará soporte para Java < 25).
  - **Seguridad del envío de correos y reglas actuales:**
    - Verificado sin duplicar código: `SES_REQUIRE_VERIFIED_EMAIL` ya no existe (0 ocurrencias); `api/send-summary.ts` exige siempre `email_verified === true` en Firebase, `VerifiedForSendingStatus === true` en AWS SES y límites persistentes transaccionales en `rateLimits`.
    - Se agregó prueba explícita en `tests/rules/firestore.rules.test.ts` comprobando contra las reglas actuales (sin modificar `firestore.rules`) que `rateLimits/*` está bloqueada para clientes anónimos y autenticados.
- **Estado diferenciado — pruebas automatizadas vs pruebas reales en Vercel:**
  - **Pruebas automatizadas ejecutadas en esta rama (todas exit code `0`):**
    - `npm run build` (`tsc -b && vite build`) → exit code `0` (107 módulos transformados).
    - `npm run lint` (`eslint .`) → exit code `0` (0 errores/advertencias).
    - `npm run test` (`vitest run`) → exit code `0` (**23 archivos, 102/102 tests aprobados**, incluyendo `NotificationBell.test.tsx`, `runtimeConfig.test.tsx`, `verifyEmailEntrypoint.test.ts`, `sendSummaryEntrypoint.test.ts`, validación de fechas y bisiestos).
    - `npm run test:rules:emulator` (`firebase-tools@15.40.0` + Firestore Emulator) → exit code `0` (**1 archivo, 7/7 tests aprobados**, incluida la protección de `rateLimits/*`).
    - `npm audit` → exit code `0` (**0 vulnerabilidades**).
  - **Pruebas reales en Vercel:**
    - El flujo principal de la etapa 2.6 base (`bdbc66b`: verificación autónoma de destinatario + envío de resúmenes en AWS SES Sandbox) **ya fue comprobado exitosamente por el usuario en Vercel**.
    - El **reenvío automático de enlaces** mediante `VerifyEmailIdentityCommand` está implementado y cubierto con pruebas unitarias/mocks, pero **aún NO es operativo en producción** hasta evaluar y configurar el permiso IAM opcional `ses:VerifyEmailIdentity` y ejecutar su prueba real (reservado explícitamente para la etapa 3.1).
    - Las mejoras visuales de `feat/stage-2-6-ux-hardening` (campana, aviso temporal de 5 s, footer actualizado y selector de fechas) quedan pendientes de verificación visual manual del usuario.
- **Limitaciones y pendientes:**
  - Verificación visual manual de campana, aviso temporal, footer compacto y selector de fechas en desktop/tablet/mobile (`npm run dev` / Vercel Preview).
  - **Pendiente explícito para Etapa 3.1:** validación avanzada de fechas en `firestore.rules` probada de manera aislada con el emulador (y posterior republicación en Firebase Console), y evaluación del permiso IAM `ses:VerifyEmailIdentity` + prueba real de reenvío en AWS SES.
  - Aprobación humana y autorización explícita de commit (`feat: harden email notifications, date validation, and runtime config`).
- **Aprobación del usuario:** Pendiente.

## Registro Etapa 2.6
- **Fecha, rama/commit, etapa:** 2026-12-16 · rama `feat/stage-2-6-ses-email-verification` (creada desde `feat/stage-2-5-google-auth` `20ba543`, sin commit aún) · Etapa 2.6.
- **Evaluación de reenvío no destructivo (`VerifyEmailIdentityCommand` vs `DeleteEmailIdentityCommand`):**
  - En AWS SES API v2, `CreateEmailIdentityCommand` lanza `AlreadyExistsException` cuando la identidad ya existe (pendiente o expirada tras 24h) y SES v2 no ofrece operación nativa de reenvío.
  - Se evaluó `VerifyEmailIdentityCommand` de `@aws-sdk/client-ses` (ya instalado en el proyecto): según la documentación oficial de AWS SES, sobre identidades `PENDING` o con enlace expirado **reenvía un nuevo correo de verificación y reinicia la ventana de 24h sin eliminar la identidad**, y sobre identidades ya verificadas es idempotente y no destructiva.
  - **Decisión adoptada:** se priorizó **`VerifyEmailIdentityCommand`** para reenvíos, descartando `DeleteEmailIdentityCommand`. Esto evita otorgar permisos destructivos (`ses:DeleteEmailIdentity`), elimina condiciones de carrera entre consulta/confirmación/borrado y protege intrínsecamente la identidad del remitente configurado.
- **Cambios y decisiones:**
  - Dependencia agregada: `@aws-sdk/client-sesv2` (+1 paquete, **0 vulnerabilidades** en `npm audit`).
  - Backend (`api/_lib/httpUtils.ts`, `api/_lib/rateLimiter.ts`, `api/_lib/serverClients.ts`, `api/_lib/verifyEmailHandler.ts`, `api/verify-email.ts`, `api/_lib/sendSummaryHandler.ts`, `api/send-summary.ts`):
    - Endpoint `/api/verify-email` (`GET` para consulta y `POST` para primera solicitud o `{ resend: true }`), autenticando con Firebase Admin ID Token, exigiendo `email_verified === true` antes de invocar SES y rechazando con `400` cualquier destinatario o identificador enviado por el cliente.
    - Comprobación efectiva de disponibilidad mediante `VerifiedForSendingStatus` (`GetEmailIdentityCommand`). Se distingue explícitamente `FAILED` (`expired`) de `TEMPORARY_FAILURE` (`temporary_failure`, nunca clasificado automáticamente como expirado).
    - Manejo seguro de `NotFoundException`, `AlreadyExistsException` concurrente (re-consultando estado real), solicitudes duplicadas (`alreadyPending`), reenvío no destructivo (`VerifyEmailIdentityCommand`) y degradación sanitizada (`503 ses_resend_not_permitted`) si el permiso `ses:VerifyEmailIdentity` aún no está otorgado en IAM.
    - Comprobación obligatoria en backend dentro de `POST /api/send-summary`: exige `email_verified === true` en Firebase y `VerifiedForSendingStatus === true` en AWS SES antes de consultar Firestore o enviar correo (sin depender del estado del botón en frontend).
    - Rate limiting persistente y transaccional en Firestore (`api/_lib/rateLimiter.ts`, colección server-only `rateLimits`, denegada a clientes por `firestore.rules`): aplica límites por usuario y globales de aplicación (alineados a SES Sandbox 200 correos/24h y 1 correo/seg) para `GET /api/verify-email` (30/10 min usuario, cooldown 3 s; 300/10 min global), `POST /api/verify-email` (3/24 h usuario, cooldown 120 s; 60/24 h global, cooldown 2 s) y `POST /api/send-summary` (5/10 min usuario, cooldown 15 s; 120/24 h global, cooldown 2 s).
  - Frontend (`src/services/emailService.ts`, `src/services/api/apiEmailService.ts`, `src/services/mocks/mockEmailService.ts`, `src/services/authService.ts`, `src/services/firebase/firebaseAuthService.ts`, `src/services/mocks/mockAuthService.ts`, `src/context/AuthContext.tsx`, `src/hooks/useEmailSummary.ts`, `src/components/dashboard/EmailSummaryPanel.tsx`, `src/components/dashboard/EmailSummaryPanel.css`, `src/pages/DashboardPage.tsx`):
    - Soporte de verificación de cuenta Firebase (`sendEmailVerification`) y refresco de token sin cerrar sesión (`reload()` + `getIdToken(true)`) para usuarios de email y contraseña (tanto nuevos como registrados anteriormente).
    - Panel compacto `EmailSummaryPanel` integrado exclusivamente en el footer del `AppShell` (sin rediseñar el dashboard ni reducir el área de tareas) con los 8 estados solicitados más `expired`, `temporary_failure` y `firebase_unverified`, sincronizando también rechazos `403` del backend.
- **Restricciones de AWS SES Sandbox y configuración IAM manual (`todoapp-ses`):**
  - Se conservan intactas las dos políticas ya configuradas por el usuario:
    1. `TodoAppSESSendEmail` (`ses:SendEmail` restringido al ARN del remitente).
    2. `TodoAppSESVerifyEmail` (`ses:CreateEmailIdentity` y `ses:GetEmailIdentity` restringidos a `arn:aws:ses:us-east-2:ACCOUNT_ID:identity/*@*`).
  - Con esas dos políticas ya funcionan al 100%: consulta de estado (`GET /api/verify-email`), primera solicitud de verificación (`POST /api/verify-email` con `CreateEmailIdentityCommand`), comprobación backend en `/api/send-summary` y envío de resúmenes.
  - **Único cambio adicional opcional en IAM (solo para habilitar el reenvío no destructivo de enlaces pendientes/expirados):** agregar un statement con `ses:VerifyEmailIdentity` acotado por región `us-east-2` (`Resource: "*"` con `Condition: { "StringEquals": { "aws:RequestedRegion": "us-east-2" } }`, ya que la operación SES v1 `VerifyEmailIdentity` no soporta ARNs de identidad a nivel recurso en IAM). No se requiere `ses:DeleteEmailIdentity`.
- **Lecciones e incidentes de configuración detectados en pruebas reales (Etapas 2.4–2.5):**
  1. **`ERR_REQUIRE_ESM` en Vercel Functions:** `firebase-admin@14.7.0 → jwks-rsa@4.1.0 (CJS) → jose@6.3.1 (ESM-only)` falló en el runtime de Vercel (`/opt/rust/nodejs.js`) aun con Node 24/26 y `NODE_OPTIONS`. Se resolvió fijando `"overrides": { "jwks-rsa": { "jose": "^5.10.0" } }` en `package.json`, eliminando la necesidad de `NODE_OPTIONS` y sumando pruebas reales sin mocks de los entrypoints `api/send-summary.ts` y `api/verify-email.ts`.
  2. **`VITE_FIREBASE_AUTH_DOMAIN` incorrecto:** un valor distinto del dominio de autenticación del proyecto (`<project-id>.firebaseapp.com`) rompe el flujo OAuth popup de Firebase (`signInWithPopup` / `__/auth/handler`).
  3. **Dominios autorizados de Firebase (*Authorized domains*):** Firebase Authentication no admite comodines como `*.vercel.app`; cada hostname desde el que se inicie sesión con Google debe declararse explícitamente junto con `localhost`.
  4. **Deployment URL vs Git Branch URL en Vercel:** cada redeploy genera una *Deployment URL* efímera con hash único (`<proyecto>-<hash>-<equipo>.vercel.app`), mientras que la *Git Branch URL* (`<proyecto>-git-<rama>-<equipo>.vercel.app`) y la *Production URL* (`<proyecto>.vercel.app`) son estables. Registrar la *Git Branch URL* (para Preview) y la *Production URL* en Firebase *Authorized domains* evita que Google Auth deje de funcionar tras cada nuevo deploy.
- **Comandos, resultados y pruebas manuales:**
  - `npm install @aws-sdk/client-sesv2` + `npm audit` → exit code `0` (**0 vulnerabilidades**).
  - Verificación real en Node (`node --no-experimental-require-module`) importando `@aws-sdk/client-sesv2`, `@aws-sdk/client-ses` (`VerifyEmailIdentityCommand`) y `firebase-admin/auth` + `firebase-admin/firestore` → exit code `0` (`{ ses: true, sesv2: true, admin: true }`).
  - `npm run build` (`tsc -b && vite build`) → exit code `0` (103 módulos transformados).
  - `npm run lint` (`eslint .`) → exit code `0` (0 errores/advertencias).
  - `npm run test` (`vitest run`) → exit code `0` (**21 archivos, 93/93 tests aprobados**, incluyendo `tests/api/verifyEmailHandler.test.ts`, `tests/api/verifyEmailEntrypoint.test.ts`, `tests/api/sendSummaryHandler.test.ts`, `tests/services/apiEmailService.test.ts` y `tests/components/EmailSummaryPanel.test.tsx`).
  - Prueba real en Vercel con una cuenta no verificada en SES y una cuenta email/contraseña: **pendiente** por parte del usuario tras revisar e integrar/desplegar la rama.
- **Limitaciones y pendientes:**
  - Verificar en Vercel Preview (con cuenta Google nueva no verificada en SES, con `marcovizgarra@gmail.com` ya verificada y con cuenta email/contraseña) el flujo completo y el aspecto compacto del footer en mobile/tablet/desktop.
  - Decidir si agregar el permiso opcional `ses:VerifyEmailIdentity` en IAM para activar el botón «Reenviar enlace» sobre identidades ya existentes.
  - Aprobación humana de la etapa 2.6 y autorización explícita de commit (`feat: automate aws ses recipient email verification`).
  - Próxima etapa tras aprobación: **Bloque C — 3.1 (Testing integral y seguridad)**.
- **Aprobación del usuario:** Pendiente.

## Registro Etapa 2.5
- **Fecha, rama/commit, etapa:** 2026-12-16 · rama `feat/stage-2-5-google-auth` (creada desde `feat/stage-2-4-aws-ses-email` `011c67a`, sin commit aún) · Etapa 2.5.
- **Cambios y decisiones:**
  - Contrato `AuthService` (`src/services/authService.ts`) ampliado con `loginWithGoogle(): Promise<AuthUser>` y constante `DEMO_GOOGLE_EMAIL`.
  - `src/services/firebase/firebaseAuthService.ts`: implementado `loginWithGoogle` con `GoogleAuthProvider` (`prompt: 'select_account'`) y `signInWithPopup`, proyección estricta a `{ uid, email }` (sin exponer tokens) y traducción de errores `auth/popup-closed-by-user`, `auth/cancelled-popup-request`, `auth/popup-blocked`, `auth/unauthorized-domain`, `auth/account-exists-with-different-credential` y `auth/operation-not-allowed`.
  - `src/services/mocks/mockAuthService.ts`: implementado `loginWithGoogle` reutilizando la cuenta y el `uid` existentes si el correo ya estaba registrado (sin duplicar usuarios ni guardar contraseñas).
  - `AuthContext`, `Icons` (`GoogleIcon`), `LoginPage`, `RegisterPage` y `AuthPages.css`: agregado separador y botón responsive **«Continuar con Google»** con estado de carga («Conectando con Google...»), bloqueo de envíos concurrentes y recuperación limpia ante cancelación del popup.
  - Compatibilidad con Firestore y AWS SES intacta: las tareas siguen aisladas por `uid` y `POST /api/send-summary` verifica el ID token estándar emitido por Firebase Auth.
- **Configuración requerida en Firebase Console y Vercel (para prueba real):**
  1. **Firebase Console → Authentication → Sign-in method → Google:** habilitar proveedor y elegir correo de soporte (*Project support email*).
  2. **Firebase Console → Authentication → Settings → User account linking:** verificar que esté activo **«Create one account per email address»** (opción por defecto) para evitar duplicaciones de usuario y conservar acceso a las tareas ante cuentas previamente registradas con el mismo correo.
  3. **Firebase Console → Authentication → Settings → Authorized domains:** comprobar `localhost` (desarrollo) y agregar el dominio exacto de producción en Vercel (y, si se prueba en Preview, el host del Preview; Firebase no admite wildcards `*.vercel.app`).
  4. **AWS SES (Sandbox):** si la cuenta SES sigue en Sandbox, el correo de la cuenta Google de prueba también debe estar verificado en AWS SES para recibir el resumen.
- **Comandos, resultados y pruebas manuales:**
  - `npm audit` → exit code `0` (0 vulnerabilidades).
  - `npm run build` (`tsc -b && vite build`) → exit code `0` (101 módulos transformados).
  - `npm run lint` (`eslint .`) → exit code `0` (0 errores/advertencias).
  - `npm run test` (`vitest run`) → exit code `0` (18 archivos, **71/71 tests aprobados**).
  - Prueba manual con Google real: **pendiente** por parte del usuario tras habilitar Google y dominios autorizados en Firebase Console.
- **Limitaciones y pendientes:**
  - Habilitar Google + Authorized domains en Firebase Console y verificar en `npm run dev` / Vercel: acceso con Google desde Login y Register, cancelación del popup, cuenta previa con mismo correo sin perder tareas, logout y envío de resumen AWS SES.
  - Aprobación humana de la etapa 2.5 y autorización explícita de commit (`feat: add google authentication with firebase`).
  - Próxima etapa tras aprobación: **Bloque C — 3.1 (Testing integral y seguridad)**.
- **Aprobación del usuario:** Pendiente.

## Registro Etapa 2.4
- **Fecha, rama/commit, etapa:** 2026-12-16 · rama `feat/stage-2-4-aws-ses-email` (creada desde `feat/stage-2-3-firestore-rules-tests` `34bb26e`, sin commit aún) · Etapa 2.4.
- **Cambios y decisiones:**
  - Dependencias de servidor instaladas: `firebase-admin` y `@aws-sdk/client-ses` (0 vulnerabilidades). Se descartó `@vercel/node` tras comprobar que arrastraba 104 paquetes transitivos con 7 vulnerabilidades, reemplazándolo por interfaces estructurales estrictas `ApiRequestLike` / `ApiResponseLike` compatibles con Vercel Functions.
  - `vercel.json`: SPA fallback para React Router excluyendo explícitamente `/api/*`.
  - `tsconfig.api.json` + referencia en `tsconfig.json` y `tsconfig.test.json`: `api/` cubierto por `tsc -b` y `eslint .` en modo estricto.
  - Serverless (`api/send-summary.ts`, `api/_lib/sendSummaryHandler.ts`, `api/_lib/serverClients.ts`, `api/_lib/summaryTemplate.ts`): acepta solo `POST`, exige `Authorization: Bearer <token>`, rechaza cualquier payload arbitrario (`400`, impidiendo destinatario/uid/listado enviados desde cliente), verifica ID token con Firebase Admin (`401`), aplica rate limiting por `uid` (`429`), consulta tareas del propio usuario en Firestore, escapa HTML para prevenir inyección, envía correo por AWS SES solo al email verificado en el token y devuelve errores sanitizados sin loguear secretos.
  - Cliente (`src/services/api/apiEmailService.ts`, `src/services/index.ts`, `src/hooks/useEmailSummary.ts`): envía `POST /api/send-summary` con ID token fresco de Firebase Auth cuando `hasFirebaseClientConfig()` es `true` (`emailMode: 'api'`), manteniendo `MockEmailService` y `isDemo` para tests determinísticos.
- **Comandos, resultados y pruebas manuales:**
  - `npm run build` (`tsc -b && vite build`) → exit code `0` (101 módulos transformados; `src/`, `api/` y `tests/` tipados sin errores).
  - `npm run lint` (`eslint .`) → exit code `0` (0 errores/advertencias).
  - `npm audit` → exit code `0` (0 vulnerabilidades).
  - `npm run test` (`vitest run`) → exit code `0` (17 archivos, **66/66 tests aprobados**, incluyendo `tests/api/sendSummaryHandler.test.ts` y `tests/services/apiEmailService.test.ts`).
  - Envío real controlado con AWS SES: **incidente detectado en pruebas reales en Vercel** (`ERR_REQUIRE_ESM` en `jwks-rsa/src/utils.js` al requerir `jose@6.3.1` ESM-only desde `firebase-admin@14.7.0`, no resuelto por Node 24/26 ni `NODE_OPTIONS=--experimental-require-module`).
- **Resolución del incidente `ERR_REQUIRE_ESM` (2026-12-16, misma rama `feat/stage-2-4-aws-ses-email`):**
  - **Causa raíz:** `firebase-admin@14.7.0` → `jwks-rsa@4.1.0` (CJS con `require('jose')`) → `jose@6.3.1` (ESM-only sin export `"require"`). Los 66 tests previos no lo detectaron porque testeaban `sendSummaryHandler` con dependencias inyectadas sin cargar `api/send-summary.ts` real.
  - **Solución aplicada:** agregado `"overrides": { "jwks-rsa": { "jose": "^5.10.0" } }` en `package.json` y regenerado `package-lock.json` (`npm install`). `jose@5.10.0` ofrece export dual CJS+ESM (`dist/node/cjs/index.js`), manteniendo `firebase-admin@14.7.0` y **0 vulnerabilidades**, sin modificar arquitectura, validación de tokens ni credenciales/IAM.
  - **Verificación real sin mocks:**
    - `npm ls firebase-admin jwks-rsa jose` → `firebase-admin@14.7.0` → `jwks-rsa@4.1.0` → `jose@5.10.0`.
    - `node --no-experimental-require-module` cargando `firebase-admin/app`, `firebase-admin/auth`, `firebase-admin/firestore`, `jwks-rsa` y `jwks-rsa/src/utils.js` → exit code `0`, resolviendo `jose` a `.../dist/node/cjs/index.js`.
    - Nuevo smoke test real en entorno Node (`tests/api/sendSummaryEntrypoint.test.ts`) cargando `api/send-summary.ts` sin mocks.
    - `npm audit` → exit code `0` (0 vulnerabilidades); `npm run build` → `0`; `npm run lint` → `0`; `npm run test` → `0` (18 archivos, **68/68 tests aprobados**).
  - **`NODE_OPTIONS`:** ya **no es necesario**; mantener Node.js en `24.x` y eliminar `NODE_OPTIONS=--experimental-require-module` de Vercel tras confirmar el redeploy.
- **Limitaciones y pendientes:**
  - Realizar commit/push del fix en `feat/stage-2-4-aws-ses-email`, redeploy en Vercel (con Node `24.x` y quitando `NODE_OPTIONS`) y confirmar prueba real de envío de correo AWS SES.
  - Aprobación humana del cierre de la etapa 2.4 antes de pasar al **Bloque C — 3.1 (Testing integral y seguridad)**.
- **Aprobación del usuario:** Pendiente.

## Registro Etapa 2.3
- **Fecha, rama/commit, etapa:** 2026-12-16 · rama `feat/stage-2-3-firestore-rules-tests` (creada desde `feat/stage-2-2-firestore-tasks` `23a08f3`, sin commit aún) · Etapa 2.3.
- **Cambios y decisiones:**
  - Dependencias/entorno: instalado `@firebase/rules-unit-testing` como `devDependency` (0 vulnerabilidades) y Eclipse Temurin JRE 21 (`21.0.13.1`) vía `winget` para ejecutar el Firestore Emulator local.
  - `firestore.rules`: endurecido `isValidDueDate` con regex `^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$` para rechazar meses/días imposibles también en la capa de reglas.
  - `firebase.json`, `vitest.rules.config.ts`, `vitest.config.ts`, `tsconfig.node.json` y `package.json`: configurado el emulador en `127.0.0.1:8088` (evitando conflicto con puerto `8080` ocupado) y scripts `test:rules` y `test:rules:emulator`.
  - `tests/rules/firestore.rules.test.ts`: suite real contra el motor de reglas verificando denegación sin autenticación, CRUD completo del propietario, denegación de lectura/listado/creación/edición/borrado cruzados entre usuarios, inmutabilidad de `userId` y `createdAt`, rechazo de datos inválidos/campos extra/timestamps falsos/otras colecciones, sincronización en tiempo real entre dos sesiones del propietario y cancelación de suscripción (`unsubscribe`).
- **Comandos, resultados y pruebas manuales:**
  - `npm run test:rules:emulator` (Firestore Emulator `v1.22.0` + Vitest `vitest.rules.config.ts`) → exit code `0` (1 archivo, **6/6 tests aprobados**).
  - `npm run build` (`tsc -b && vite build`) → exit code `0` (100 módulos transformados).
  - `npm run lint` (`eslint .`) → exit code `0` (0 errores/advertencias).
  - `npm audit` → exit code `0` (0 vulnerabilidades).
  - `npm run test` (`vitest run`) → exit code `0` (15 archivos, **57/57 tests aprobados**).
- **Limitaciones y pendientes:**
  - Actualizar las reglas publicadas en Firebase Console con la versión endurecida de `firestore.rules` (regex de mes/día en `isValidDueDate`).
  - Aprobación humana de la etapa 2.3 y autorización explícita de commit (`test: verify firestore security rules`).
  - Próxima etapa tras aprobación: **2.4 (Vercel Function + AWS SES, validación de identidad)**.
- **Aprobación del usuario:** Pendiente.

## Registro Etapa 2.2
- **Fecha, rama/commit, etapa:** 2026-12-16 · rama `feat/stage-2-2-firestore-tasks` (creada desde `feat/stage-2-1-firebase-auth` `f48bef1`, sin commit aún) · Etapa 2.2.
- **Cambios y decisiones:**
  - `firestore.rules`: reglas iniciales estrictas por propietario desde la primera conexión (denegación por defecto, `request.auth != null`, `read`/`delete` solo si `resource.data.userId == request.auth.uid`, `create` validando `request.resource.data.userId == request.auth.uid`, `update` exigiendo inmutabilidad de `userId` y `createdAt`, validación de campos permitidos, longitudes 1–120 y ≤2000, prioridad enum, `dueDate` nullable `YYYY-MM-DD` y `request.time`).
  - `src/services/firebase/firestoreTaskService.ts`: adaptador real de `TaskService` sobre colección `tasks` con consulta `where('userId', '==', userId)`, `onSnapshot` con cleanup, `addDoc`/`updateDoc`/`deleteDoc`, `serverTimestamp()`, conversión de `Timestamp` a ISO con tolerancia a timestamps pendientes (`null`) y traducción de errores (`permission-denied`, `unavailable`, etc.) sin causar logout.
  - `src/services/index.ts`: selecciona `createFirestoreTaskService()` cuando `hasFirebaseClientConfig()` es `true` (`taskMode: 'firestore'`) y mantiene `MockTaskService` como fallback en entornos sin `.env`.
  - Mejora de determinismo en tests: agregada propiedad opcional `readonly isDemo?: boolean` en `AuthService` (`true` en `MockAuthService`, `false` en `FirebaseAuthService`) para que `AuthProvider` no dependa del `.env` local al ejecutar pruebas con mocks.
- **Comandos, resultados y pruebas manuales:**
  - `npm run build` (`tsc -b && vite build`) → exit code `0` (100 módulos transformados; aviso esperado de chunk >500kB al incluir Firestore SDK).
  - `npm run lint` (`eslint .`) → exit code `0` (0 errores/advertencias).
  - `npm audit` → exit code `0` (0 vulnerabilidades).
  - `npm run test` (`vitest run`) → exit code `0` (15 archivos de prueba, 57/57 tests aprobados, incluyendo `tests/services/firestoreTaskService.test.ts`).
  - Prueba manual con Firestore real: **verificada por el usuario** tras crear la base `(default)` en modo producción, publicar `firestore.rules` en Firebase Console y comprobar CRUD, persistencia y sincronización automática por `onSnapshot` entre dos pantallas simultáneamente.
- **Limitaciones y pendientes:**
  - Próxima etapa: **2.3 (Reglas de seguridad y pruebas con Emulator/rules-unit-testing)**.
- **Aprobación del usuario:** Aprobada por el usuario (2026-12-16).

## Registro Etapa 2.1
- **Fecha, rama/commit, etapa:** 2026-12-16 · rama `feat/stage-2-1-firebase-auth` (creada desde `refactor/stage-1-7-frontend-audit` `0fc4c41`, sin commit aún) · Etapa 2.1.
- **Cambios y decisiones:**
  - Dependencia agregada según arquitectura: `firebase` (0 vulnerabilidades en `npm audit`).
  - `src/vite-env.d.ts`: tipado estricto de las 6 variables públicas `VITE_FIREBASE_*` en `ImportMetaEnv` (sin secretos de servidor).
  - `src/services/firebase/firebaseConfig.ts`: lectura, validación e inicialización singleton (`getFirebaseApp`) de Firebase App con variables públicas `VITE_FIREBASE_*`.
  - `src/services/firebase/firebaseAuthService.ts`: adaptador real de `AuthService` (`createUserWithEmailAndPassword`, `signInWithEmailAndPassword`, `signOut`, `onAuthStateChanged` con cleanup), proyección estricta a `{ uid, email }` sin exponer tokens ni propiedades internas, y traducción de códigos `auth/*` a mensajes claros en español.
  - `src/services/index.ts`: selecciona `FirebaseAuthService` automáticamente cuando las 6 variables `VITE_FIREBASE_*` están configuradas (`authMode: 'firebase'`) y conserva `MockAuthService` como fallback en entornos sin `.env` (`authMode: 'mock'`).
  - `AuthContext`, `LoginPage`, `RegisterPage`, `UserMenu` y `DashboardPage`: muestran el aviso/etiqueta «Modo demo» únicamente cuando `isDemoMode === true`, sin importar Firebase desde UI.
- **Comandos, resultados y pruebas manuales:**
  - `npm install firebase` → exit code `0` (120 paquetes agregados, 0 vulnerabilidades).
  - `npm run build` (`tsc -b && vite build`) → exit code `0` (92 módulos transformados).
  - `npm run lint` (`eslint .`) → exit code `0` (0 errores/advertencias).
  - `npm audit` → exit code `0` (0 vulnerabilidades).
  - `npm run test` (`vitest run`) → exit code `0` (14 archivos de prueba, 53/53 tests aprobados, incluyendo `tests/services/firebaseAuthService.test.tsx`).
  - Prueba manual con Firebase Auth real: **pendiente** por parte del usuario tras crear `.env` local con las 6 variables `VITE_FIREBASE_*` y habilitar Email/Password en Firebase Console.
- **Limitaciones y pendientes:**
  - Crear `.env` local (ignorado por Git) y probar con `npm run dev`: registro de cuenta de prueba, login válido e inválido, recarga manteniendo sesión, acceso directo a `/` sin sesión y logout.
  - Confirmar aprobación de la Etapa 2.1 y autorizar commit (`feat: integrate firebase authentication`).
  - Próxima etapa tras aprobación: **2.2 (Firestore real, `onSnapshot` y reglas de propietario iniciales)**.
- **Aprobación del usuario:** Pendiente.

## Registro Etapa 1.7
- **Fecha, rama/commit, etapa:** 2026-12-16 · rama `refactor/stage-1-7-frontend-audit` (creada desde `feat/stage-1-6-mock-email` `266706d`, sin commit aún) · Etapa 1.7 (Auditoría frontend).
- **Cambios y decisiones:**
  - Auditoría estática de `src/`: confirmado cero uso de `any`, cero `console.*`, cero secretos/`VITE_`, cero imports directos a `src/services/mocks/` fuera de `src/services/index.ts`, y 0 vulnerabilidades en `npm audit`.
  - Correcciones de accesibilidad y consistencia:
    - `LoginPage` y `RegisterPage`: limpieza de `authError` al montar/desmontar para evitar arrastre de errores al navegar entre `/login` y `/register`.
    - `UserMenu` y menú `•••` de `TaskCard`: restauración explícita del foco en el botón disparador al cerrar con `Escape` y ampliación del área táctil mobile (`38px`) en controles de `TaskCard`.
    - `Modal`: bloqueo de `document.body.style.overflow = 'hidden'` mientras está abierto con restauración en cleanup.
  - Pruebas agregadas: `tests/components/accessibility.test.tsx` (focus trap, bloqueo/restauración de scroll y foco, limpieza de error auth) y `tests/e2e/DemoFlow.test.tsx` (flujo completo demo del Bloque A: ruta privada → registro → estado vacío → CRUD + vencidas + título largo → filtros sin alterar totales → orden prioridad → toggle 100% → email mock + toast → logout → login cuenta demo con aislamiento y recarga).
- **Comandos, resultados y pruebas manuales:**
  - `npm run build` (`tsc -b && vite build`) → exit code `0` (79 módulos transformados).
  - `npm run lint` (`eslint .`) → exit code `0` (0 errores/advertencias).
  - `npm audit` → exit code `0` (0 vulnerabilidades).
  - `npm run test` (`vitest run`) → exit code `0` (13 archivos de prueba, 48/48 tests aprobados).
  - Verificación visual en navegador: pendiente de recorrido manual completo por el usuario con `npm run dev` en mobile (`360x800`), tablet (`768x1024`) y desktop (`1440x900`).
- **Limitaciones y pendientes:**
  - Verificación visual manual en navegador pendiente (Chrome DevTools no conectado).
  - Aprobación humana del cierre de la Etapa 1.7 / Bloque A y autorización explícita de commit (`refactor: improve frontend quality and consistency`) y eventual integración en `main` antes del Bloque B.
  - Próxima etapa tras aprobación: **2.1 (Firebase Auth real — Bloque B)**.
- **Aprobación del usuario:** Pendiente.

## Registro Etapa 1.6
- **Fecha, rama/commit, etapa:** 2026-12-16 · rama `feat/stage-1-6-mock-email` (creada desde `feat/stage-1-5-mock-auth` `5769710`, sin commit aún) · Etapa 1.6.
- **Cambios y decisiones:**
  - Contrato `EmailService` (`src/services/emailService.ts`) con `sendSummary(): Promise<void>` sin aceptar destinatario ni listado arbitrario desde el cliente.
  - `MockEmailService` (`src/services/mocks/mockEmailService.ts`) configurable por inyección de dependencias (`delayMs`, `shouldFail`, `errorMessage`, `getHasSession`) sin red real ni envío de correo, exportado desde `src/services/index.ts`.
  - Hook `useEmailSummary` (`src/hooks/useEmailSummary.ts`) con guarda `inFlightRef` para impedir envíos duplicados, protección `isMountedRef` contra actualizaciones tras desmontar y transiciones `idle / loading / success / error`.
  - Componente accesible `Toast` (`src/components/ui/Toast.tsx` y `Toast.css`): `role="status"` / `aria-live="polite"` en éxito (con aviso claro de modo demo sin correo real), `role="alert"` / `aria-live="assertive"` en error, botón cerrar, auto-cierre con `clearTimeout` en cleanup y soporte `prefers-reduced-motion`.
  - Botón «Enviar resumen por email» activado en el footer de `DashboardPage` con texto «Enviando resumen...», `disabled` y `aria-busy="true"` durante la operación.
- **Comandos, resultados y pruebas manuales:**
  - `npm run build` (`tsc -b && vite build`) → exit code `0` (79 módulos transformados).
  - `npm run lint` (`eslint .`) → exit code `0` (0 errores/advertencias).
  - `npm run test` (`vitest run`) → exit code `0` (11 archivos de prueba, 43/43 tests aprobados).
  - Verificación visual en navegador: pendiente de comprobación manual por el usuario con `npm run dev` (click en «Enviar resumen por email», estado de carga, toast accesible en mobile/desktop, cierre manual y auto-cierre).
- **Limitaciones y pendientes:**
  - Verificación visual manual en navegador pendiente (Chrome DevTools no conectado).
  - Aprobación humana de la etapa 1.6 y autorización explícita de commit (`feat: implement mock email notifications`).
  - Próxima etapa tras aprobación: 1.7 (Auditoría frontend integral antes del Bloque B).
- **Aprobación del usuario:** Pendiente.

## Registro Etapa 1.5
- **Fecha, rama/commit, etapa:** 2026-12-15 · rama `feat/stage-1-5-mock-auth` (creada desde `feat/stage-1-4-stats-filters` `f06cadb`, sin commit aún) · Etapa 1.5.
- **Cambios y decisiones:**
  - Dependencia de producción agregada según arquitectura: `react-router-dom` (0 vulnerabilidades).
  - Tipos (`src/types/auth.ts`), validación (`src/utils/authValidation.ts`), contrato `AuthService` (`src/services/authService.ts`) y `MockAuthService` (`src/services/mocks/mockAuthService.ts`) persistiendo únicamente `{ uid, email }` en claves versionadas (`todoapp:v1:auth:accounts`, `todoapp:v1:auth:session`), sin guardar contraseñas ni tokens reales, con cuenta demo pre-sembrada `demo@todoapp.local` (`uid: 'demo-user'`).
  - `AuthProvider` (`src/context/AuthContext.tsx`) + `useAuth` (`src/hooks/useAuth.ts`) y composición en `src/services/index.ts`.
  - Rutas SPA en `src/App.tsx` + `BrowserRouter` en `src/main.tsx`, con `ProtectedRoute` y `PublicOnlyRoute` esperando resolución de `loading` antes de redirigir.
  - Pantallas `LoginPage` y `RegisterPage` centradas en tema oscuro con aviso visible de **Modo demo**, labels visibles, botón accesible mostrar/ocultar contraseña, confirmación de contraseña en registro y enlace cruzado.
  - `UserMenu` accesible en el header del dashboard mostrando email activo, etiqueta «Modo demo» y `Cerrar sesión`; `DashboardPage` usa `user.uid` de sesión para aislar tareas sin flash al cambiar de cuenta.
- **Comandos, resultados y pruebas manuales:**
  - `npm install react-router-dom` → exit code `0` (4 paquetes agregados, 0 vulnerabilidades).
  - `npm ci` → exit code `1` por bloqueo `EPERM` de Windows sobre `rolldown-binding.win32-x64-msvc.node` (archivo en uso por otro proceso local); restaurado con `npm install` (exit code `0`, 231 paquetes, 0 vulnerabilidades).
  - `npm run build` (`tsc -b && vite build`) → exit code `0` (75 módulos transformados).
  - `npm run lint` (`eslint .`) → exit code `0` (0 errores/advertencias).
  - `npm run test` (`vitest run`) → exit code `0` (9 archivos de prueba, 38/38 tests aprobados).
  - Verificación visual en navegador: pendiente de comprobación manual por el usuario con `npm run dev` (`/login`, `/register`, acceso directo a `/`, recarga con sesión, mostrar/ocultar contraseña, `UserMenu`, logout y cambio de cuenta).
- **Limitaciones y pendientes:**
  - Verificación visual manual en navegador pendiente (Chrome DevTools no conectado).
  - `npm ci` requiere cerrar procesos locales que mantengan abierto el binario nativo de Rolldown en Windows.
  - Aprobación humana de la etapa 1.5 y autorización explícita de commit (`feat: implement mock authentication`).
  - Próxima etapa tras aprobación: 1.6 (`MockEmailService`, estados y toasts).
- **Aprobación del usuario:** Pendiente.

## Registro Etapa 1.4
- **Fecha, rama/commit, etapa:** 2026-12-15 · rama `feat/stage-1-4-stats-filters` (creada desde `feat/stage-1-3-mock-tasks` `c34dd17`, sin commit aún) · Etapa 1.4.
- **Cambios y decisiones:**
  - `src/utils/taskStats.ts`: derivación pura `calculateTaskStats` / `calculateTaskStatsFromCounts` con reglas `0%` si `total=0`, `1–99%` sin redondear a `100%` con tareas pendientes y `100%` sólido al completar todas. Reutilizada en `ProgressSection` y `DashboardPage`.
  - `src/utils/taskFilters.ts`: filtrado (`all`, `pending`, `completed`) y orden inmutable/estable (`created-desc`, `priority-desc` Alta→Media→Baja, `due-asc` con fechas nulas al final).
  - `src/utils/date.ts`: `getTodayLocalDateOnly` e `isTaskOverdue` comparando por fecha local (solo vencida si pendiente y anterior al día local; hoy y completadas nunca se marcan vencidas).
  - UI: `TasksToolbar` con filtros activos (`aria-pressed`) y selector compacto de orden responsive; `TaskCard` con indicador accesible «Vencida · {fecha}» en color `#F87171` (sin depender solo del color); `TaskList` con estado vacío diferenciado por filtro y botón `Ver todas`.
  - `DashboardPage` mantiene únicamente `activeFilter` y `sortBy` como estado local, derivando estadísticas sobre todas las tareas (independientes del filtro) y la lista visible en render.
- **Comandos, resultados y pruebas manuales:**
  - `npm run build` (`tsc -b && vite build`) → exit code `0` (54 módulos transformados).
  - `npm run lint` (`eslint .`) → exit code `0` (0 errores/advertencias).
  - `npm run test` (`vitest run`) → exit code `0` (7 archivos de prueba, 30/30 tests aprobados).
  - Verificación visual en navegador: pendiente de comprobación manual por el usuario con `npm run dev` (filtros sin alterar totales `12/7/5` ni `58%`, selector de orden en mobile 360px sin overflow, vencidas vs completadas, títulos largos y estado vacío filtrado).
- **Limitaciones y pendientes:**
  - Verificación visual manual en navegador pendiente (Chrome DevTools no conectado en este entorno).
  - Aprobación humana de la etapa 1.4 y autorización explícita de commit (`feat: add task statistics and filters`).
  - Próxima etapa tras aprobación: 1.5 (`MockAuthService`, login/registro/logout, sesión y rutas protegidas, menú usuario).
- **Aprobación del usuario:** Pendiente.

## Registro Etapa 1.3
- **Fecha, rama/commit, etapa:** 2026-12-15 · rama `feat/stage-1-3-mock-tasks` (creada desde `feat/stage-1-2-dashboard-layout` `2d193d8`, sin commit aún) · Etapa 1.3.
- **Cambios y decisiones:**
  - Tipos de dominio en `src/types/task.ts` (`Priority`, `DateOnly`, `IsoDateTime`, `Task`, `TaskFormValues`, `CreateTaskInput`, `UpdateTaskInput`, `Unsubscribe`, `ErrorHandler`).
  - Utilidades `src/utils/date.ts` (validación calendario `YYYY-MM-DD` y formateo en español sin desfase horario) y `src/utils/taskValidation.ts` (título 1..120 tras trim, descripción 0..2000, prioridad enum, `dueDate` nullable y bloqueo de mutación de `id`/`userId`/`createdAt`).
  - `TaskService` + `DEMO_USER_ID` en `src/services/taskService.ts`, `MockTaskService` en `src/services/mocks/mockTaskService.ts` (claves versionadas `todoapp:v1:tasks:<uid>`, seed inicial opcional solo si no existe clave previa, manejo de JSON corrupto y errores de almacenamiento, `unsubscribe` limpio) y composición en `src/services/index.ts`.
  - Hook `src/hooks/useTasks.ts`: snapshot acotado por `ownerId` y revisión para evitar flash de datos de otra sesión incluso antes de correr el efecto, `unsubscribe` y descarte de callbacks obsoletos, mutaciones delegadas al servicio sin `setTasks` duplicado, y preservación de `{ cause: err }` al relanzar errores.
  - UI CRUD accesible: `Modal` (`role="dialog"`, `aria-modal`, focus trap, restauración de foco y `Escape` seguro), `TaskForm` compartido crear/editar, `DeleteTaskModal`, variante `danger` en `Button`, toggle `role="checkbox"` y menú `•••` (Editar/Eliminar) en `TaskCard`, y estados loading/error con reintento/vacío con CTA en `TaskList`.
- **Comandos, resultados y pruebas manuales:**
  - `npm run build` (`tsc -b && vite build`) → exit code `0` (52 módulos transformados).
  - `npm run lint` (`eslint .`) → exit code `0` (tras corregir 3 avisos de `preserve-caught-error` en `useTasks.ts`).
  - `npm run test` (`vitest run`) → exit code `0` (6 archivos de prueba, 23/23 tests aprobados).
  - Verificación visual en navegador: pendiente de comprobación manual por el usuario con `npm run dev` (crear, editar, cancelar, eliminar, toggle, recarga persistente, modal en mobile/desktop y foco por teclado).
- **Limitaciones y pendientes:**
  - Verificación visual manual en navegador pendiente (Chrome DevTools no conectado en este entorno).
  - Aprobación humana de la etapa 1.3 y autorización explícita de commit (`feat: implement mock task management`).
  - Próxima etapa tras aprobación: 1.4 (Estadísticas derivadas, filtros, orden por prioridad y vencimientos).
- **Aprobación del usuario:** Pendiente.

## Registro Etapa 1.2
- **Fecha, rama/commit, etapa:** 2026-12-15 · rama `feat/stage-1-2-dashboard-layout` (creada desde `feat/stage-1-1-design-system` `2238af3`, sin commit aún) · Etapa 1.2.
- **Cambios y decisiones:**
  - Fixtures estáticas inmutables en `src/data/dashboardFixtures.ts` (12 tareas: 7 completadas y 5 pendientes) y derivaciones de totales (`12/7/5`, `58%`) en render sin estado redundante.
  - Componentes del dashboard en `src/components/dashboard/`: `WorkspaceHeader`, `StatsCards`, `ProgressSection`, `TasksToolbar`, `TaskCard`, `TaskList`, coordinados por `src/pages/DashboardPage.tsx` y montados en `src/App.tsx` (eliminado `src/App.css`).
  - Responsive fiel a `04-UI-DESIGN.md` y `dashboard-reference.html`: mobile (`<=767px`) con estadísticas compactas fijas, Hamburger menu exclusivo del progreso (plegado inicial, transición ~300ms, fondos explícitos `#0F172A` / `#1E293B` + `#334155`, reinicio a plegado al cambiar viewport con `matchMedia` y cleanup); tablet (`768–1024px`) con estadísticas horizontales, progreso siempre detallado sobre `#0F172A`, mayor padding inferior de tarjetas (`20px`) y sin Hamburger menu; desktop (`>=1025px`) apilado original.
  - Barra de progreso con `role="progressbar"` y manejo visual de `0%` (vacío), `1–99%` (fade parcial sin redondear a 100% con pendientes) y `100%` (sólido).
  - Placeholders visuales de etapas futuras claramente inactivos (`+ Nueva tarea`, filtros `Todas/Pendientes/Completadas`, avatar de usuario, menús `•••` y `Enviar resumen por email` deshabilitados; campana puramente decorativa sin botón falso). En tareas completadas se muestra «Completada» junto a prioridad y vencimiento en tono atenuado para mantenerlos accesibles.
  - Testing: separado `tsconfig.test.json` para habilitar `node:fs` en pruebas sin contaminar `src/`; desactivado `css: true` en `vitest.config.ts` porque JSDOM fija el viewport en `1024px` e impedía interactuar con el botón exclusivo mobile en pruebas.
- **Comandos, resultados y pruebas manuales:**
  - `npm run build` (`tsc -b && vite build`) → exit code `0` (40 módulos transformados, build limpio).
  - `npm run lint` (`eslint .`) → exit code `0` (0 errores/advertencias).
  - `npm run test` (`vitest run`) → exit code `0` (4 archivos de prueba, 15/15 tests aprobados).
  - Verificación visual en navegador: pendiente de comprobación manual por el usuario con `npm run dev` en `360x800`, `767/768`, `768x1024`, `1024/1025`, `1440x900`, altura `<=600px`, zoom `200%`, scroll independiente del listado, plegado/desplegado móvil por click y teclado y `prefers-reduced-motion`.
- **Limitaciones y pendientes:**
  - Verificación visual manual en navegador pendiente (en este entorno Chrome DevTools no está conectado).
  - Aprobación humana de la etapa 1.2 y autorización explícita de commit (`feat: implement dashboard layout`).
  - Próxima etapa tras aprobación: 1.3 (Tipos, `MockTaskService`, `useTasks`, CRUD y modales con demo uid).
- **Aprobación del usuario:** Pendiente.

## Registro Etapa 1.1
- **Fecha, rama/commit, etapa:** 2026-12-15 · rama `feat/stage-1-1-design-system` (desde `main` `d68ab26`, sin commit aún) · Etapa 1.1.
- **Cambios y decisiones:**
  - Dependencias de desarrollo agregadas: `vitest` (`^5.1.2`), `jsdom` (`^31.3.0`), `@testing-library/react` (`^16.3.3`), `@testing-library/jest-dom` (`^8.0.0`), `@testing-library/user-event` (`^14.6.15`).
  - Configuración de Vitest (`vitest.config.ts`, `tests/setup.ts`), scripts `test` (`vitest run`) y `test:watch`, y `strict: true` + inclusión de `tests` y `vitest.config.ts` en `tsconfig.app.json` y `tsconfig.node.json`.
  - Tokens CSS (`src/styles/tokens.css`) y estilos globales (`src/styles/global.css`) alineados con `docs/04-UI-DESIGN.md` (paleta oscura, `:focus-visible`, `prefers-reduced-motion`, protección contra overflow horizontal, stack tipográfico local `Inter, system-ui`).
  - Primitivas UI tipadas (`src/components/ui/Icons.tsx`, `Button`, `Card`) y layout mobile-first (`AppHeader`, `AppShell` con `100dvh`, región scrollable independiente `min-height: 0; overflow-y: auto` y fallback `max-height: 600px`).
  - Vista base en `src/App.tsx` sin adelantar fixtures de la etapa 1.2 ni servicios.
- **Comandos, resultados y pruebas manuales:**
  - `npm ci` → exit code `0` (226 paquetes instalados, 0 vulnerabilidades).
  - `npm run build` (`tsc -b && vite build`) → exit code `0` (26 módulos, build limpio).
  - `npm run lint` (`eslint .`) → exit code `0` (0 errores/advertencias).
  - `npm run test` (`vitest run`) → exit code `0` (2 archivos de prueba, 8 tests aprobados: `tests/App.test.tsx` y `tests/components/ui.test.tsx`).
  - `npm run dev -- --port 5173 --strictPort` → levantó correctamente en `http://localhost:5173/`.
  - Verificación visual en navegador: **no ejecutada automáticamente** porque la conexión de Chrome DevTools falló (`DevToolsActivePort` no encontrado). Queda pendiente de comprobación manual por el usuario en `360x800`, `767/768`, `768x1024`, `1024/1025`, `1440x900`, altura `<=600px`, zoom 200%, teclado y `prefers-reduced-motion`.
- **Limitaciones y pendientes:**
  - Verificación visual manual en navegador pendiente.
  - Aprobación humana de la etapa 1.1 y autorización explícita de commit (`feat: establish project layout and design system`).
  - Próxima etapa tras aprobación: 1.2 (Dashboard estático con fixtures 12/7/5).
- **Aprobación del usuario:** Pendiente.

## Plantilla de cierre
- Fecha, rama/commit, etapa:
- Cambios y decisiones:
- Comandos, resultados y pruebas manuales:
- Limitaciones y pendientes:
- Aprobación del usuario:
