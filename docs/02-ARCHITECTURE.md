# Arquitectura
## Stack y separación de responsabilidades
React/TS/Vite; React Router; Firebase Auth + Firestore; Vercel Functions en api/ + AWS SES; Vitest/RTL. Mantener npm y lockfile. No incorporar Redux, framework CSS ni backend propio sin necesidad aprobada.

```text
src/
  pages/         LoginPage, RegisterPage, DashboardPage
  components/    UI compartida, layout, TaskCard, TaskList, TaskForm, dialogs
  hooks/         useAuth, useTasks, useEmailSummary, useUserPreferences
  services/      contratos, selección de implementación
    mocks/       adaptadores simulados
  routes/        ProtectedRoute y navegación
  types/         tipos de dominio
  utils/         validación, fechas, estadísticas, orden
  styles/        tokens y estilos reutilizables
api/             funciones de Vercel (bloque B)
tests/           pruebas y setup cuando se incorpore testing
```
No crear carpetas o capas vacías por obligación; crearlas cuando tengan una responsabilidad. Mantener nombres coherentes. Las páginas coordinan, los componentes reciben datos/callbacks, los hooks gestionan estado y ciclo de vida, los servicios acceso a datos. Un punto de composición elige mocks o adaptadores reales; UI no importa implementaciones concretas.

## Estado, configuración de entorno y sincronización
- **Selección segura de servicios (sin fallback silencioso):** `resolveRuntimeConfig` (`src/services/firebase/firebaseConfig.ts`) exige las 6 variables públicas `VITE_FIREBASE_*` completas y un `VITE_FIREBASE_AUTH_DOMAIN` válido (host sin `https://` ni rutas) en producción/Preview de Vercel. Una configuración faltante en producción o parcial en cualquier entorno renderiza `ConfigurationErrorView` (indicando solo nombres de variables faltantes/inválidas, jamás valores) en lugar de activar mocks silenciosamente. El modo demo/mock queda disponible intencionalmente en desarrollo sin `.env`, tests o `VITE_USE_MOCKS=true` fuera de producción.
- **Estado y suscripción de tareas:** `tasks` es la fuente local de lectura; total, pendientes, completadas, porcentaje y lista filtrada/ordenada se derivan, no se guardan como estado independiente. Suscribir por `userId` en efecto, retornar `unsubscribe`, ignorar callbacks obsoletos y limpiar/gatear datos de sesión anterior. CRUD modifica el servicio; la suscripción actualiza UI, sin `setTasks` duplicado.
- **Validación de fechas:** en frontend (`date.ts`, `taskValidation.ts`, `TaskForm`) y servicios cliente se exige calendario real (incluyendo años bisiestos) y rango dinámico `[hoy, hoy + 5 años]` en el selector y la validación, manteniendo `dueDate` opcional (`null`) y permitiendo editar/completar tareas vencidas conservando su fecha original. **Limitación documentada (pendiente para Etapa 3.1):** `firestore.rules` aún no fue modificada con validación avanzada de calendario ni rango dinámico; hasta la etapa 3.1 estos límites se aplican únicamente en cliente y no están garantizados por las reglas actuales de Firestore.
- **Notificaciones de verificación de correo:** `useEmailSummary` actúa como fuente única de estado para la campana del header (`NotificationBell` con indicador ámbar, glow, animación finita, panel accesible y aviso temporal de ~5 s una sola vez por sesión) y el panel compacto del footer (`EmailSummaryPanel`), evitando consultas duplicadas y sin bloquear nunca el uso del dashboard.
- **Dashboard compacto por ancho/altura y preferencias locales (`feat/compact-dashboard`, post-entrega):**
  - Estrategia visual sin fondos diferenciados en contenedores secundarios (`StatsCards` como fila única con divisores verticales, `ProgressSection` sin fondo conservando el degradado violeta parcial y el relleno sólido al 100%, selector de ordenamiento sin fondo en reposo con opciones legibles, y acciones independientes Editar/Eliminar en `>= 768px` manteniendo el menú desplegable en `<= 767px`).
  - Optimización por altura disponible en `AppShell.css` y componentes superiores: modo compacto en `@media (max-height: 800px)` manteniendo scroll independiente de `.app-shell__scroll`, y respaldo de scroll general (`height: auto; overflow-y: visible`) en `@media (max-height: 600px)` para evitar que el listado se comprima o quede inaccesible en pantallas bajas.
  - Preferencia de confirmación de eliminación gestionada mediante `useUserPreferences` (`src/hooks/useUserPreferences.ts`) en `localStorage` bajo `todoapp:preferences:${uid}:confirmDelete` (local al navegador, aislada por `uid`, valor seguro `true` por defecto ante ausencia/corrupción/bloqueo de almacenamiento, sincronizada entre `DeleteTaskModal` y el switch en `UserMenu`, sin tocar Firestore ni sus reglas).

## Autenticación y seguridad
Mock: sesión y datos ficticios locales por usuario, sin guardar contraseñas ni tokens reales. Mostrar modo demo. Ruta protegida espera resolución de sesión. En 2.1 utilizar Firebase Auth real, observer y cleanup; no backend propio. En 2.2 Firestore consulta por userId, onSnapshot y adaptador de fechas. Aplicar reglas de propietario **desde la primera conexión** (2.3 profundiza y verifica); nunca usar reglas abiertas. En create validar request.resource.data.userId == request.auth.uid; read/delete comprobar resource.data.userId; update validar ambos y que userId e identidad/creación no cambien; exigir auth y campos/tipos permitidos. Consultas filtradas no son autorización. Error de permiso no implica logout.

## Email real y verificación AWS SES Sandbox
- **Restricción Sandbox (sin dominio propio):** AWS SES en Sandbox (`us-east-2`, cuota 200 correos/24h y 1 correo/seg) exige verificar tanto el remitente (`SES_FROM_EMAIL`) como cada destinatario.
- **Diferencia entre verificaciones:**
  1. **Verificación en Firebase Auth (`email_verified`):** automática al ingresar con Google; en cuentas con email/contraseña (nuevas o previas) puede requerir confirmar el enlace de Firebase (`sendEmailVerification`) y refrescar el ID token (`reload()` + `getIdToken(true)`) sin cerrar sesión.
  2. **Verificación de destinatario en AWS SES (`VerifiedForSendingStatus`):** comprobación efectiva de disponibilidad en SES v2 (`GetEmailIdentityCommand`). No se interpreta `TEMPORARY_FAILURE` como enlace expirado.
- **Endpoints serverless (`api/`):**
  - `GET /api/verify-email` y `POST /api/verify-email`: validan Bearer token de Firebase Admin, exigen `email_verified === true` antes de invocar SES, derivan `uid` y `email` exclusivamente del token y rechazan payloads con destinatarios/UIDs ajenos (`400`). Usan `@aws-sdk/client-sesv2` (`GetEmailIdentityCommand`, `CreateEmailIdentityCommand`, manejando `NotFoundException` y `AlreadyExistsException` concurrente) y reenvío **no destructivo** con `VerifyEmailIdentityCommand` (`@aws-sdk/client-ses`) para identidades pendientes o expiradas sin eliminar identidades ni exponer el remitente.
  - `POST /api/send-summary`: verifica el Bearer token, valida payload vacío `{}`, exige `email_verified === true` y comprueba en backend `VerifiedForSendingStatus === true` en AWS SES antes de consultar tareas del usuario en Firestore y enviar por `@aws-sdk/client-ses` (`SendEmailCommand`). Nunca confía en el estado habilitado/deshabilitado del frontend ni en datos arbitrarios del cliente.
- **Límites persistentes y concurrencia:** colección server-only `rateLimits` en Firestore (bloqueada a clientes por `match /{document=**} { allow read, write: if false; }`) con transacciones atómicas por usuario y límite global de aplicación para `GET /api/verify-email`, `POST /api/verify-email` y `POST /api/send-summary`, limitando solicitudes entre instancias serverless. Los límites globales de verificación y resumen son independientes: no garantizan una separación común de un segundo entre endpoints. AWS puede rechazar temporalmente solicitudes concurrentes; el backend maneja el error. La API devuelve `Retry-After` ante límites, aunque la UI no muestra una cuenta regresiva exacta.
- **Secretos y deploy:** AWS SES y Firebase Admin solo en servidor (jamás en `VITE_*`), no loguear secretos y devolver errores sanitizados. En Vercel configurar SPA fallback sin interceptar `/api`, verificar URLs directas y variables. Configuración pública SDK Firebase no equivale a secreto.

### IAM de AWS SES (configuración confirmada por el usuario, 2026-12-17)

Las tres políticas se encuentran asociadas a `todoapp-ses` en `us-east-2`. Sustituir `ACCOUNT_ID` y `SES_FROM_EMAIL` por los valores propios al reproducir la configuración; no publicar credenciales.

| Política | Acción | Recurso / condición |
|---|---|---|
| `TodoAppSESSendEmail` | `ses:SendEmail` | `arn:aws:ses:us-east-2:ACCOUNT_ID:identity/*`, `StringEquals` sobre `ses:FromAddress` con el remitente configurado |
| `TodoAppSESVerifyEmail` | `ses:CreateEmailIdentity`, `ses:GetEmailIdentity` | `arn:aws:ses:us-east-2:ACCOUNT_ID:identity/*@*` |
| `TodoAppSESResendVerification` | `ses:VerifyEmailIdentity` | `Resource: "*"`, `StringEquals` sobre `aws:RequestedRegion` = `us-east-2` |

No se concede `ses:DeleteEmailIdentity`. La política de envío se ajustó para permitir los destinatarios verificados manteniendo la restricción de remitente. El usuario confirmó un envío real después de ese ajuste y, el 17/12/2026, el reenvío real de verificación sin modificar credenciales ni código.
