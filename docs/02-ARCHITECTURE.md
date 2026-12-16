# Arquitectura
## Stack y separación de responsabilidades
React/TS/Vite; React Router; Firebase Auth + Firestore; Vercel Functions en api/ + AWS SES; Vitest/RTL. Mantener npm y lockfile. No incorporar Redux, framework CSS ni backend propio sin necesidad aprobada.

```text
src/
  pages/         LoginPage, RegisterPage, DashboardPage
  components/    UI compartida, layout, TaskCard, TaskList, TaskForm, dialogs
  hooks/         useAuth, useTasks, useEmailSummary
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

## Estado y sincronización
tasks es la fuente local de lectura; total, pendientes, completadas, porcentaje y lista filtrada/ordenada se derivan, no se guardan como estado independiente. En etapa 1.2 se usan fixtures estáticas; en 1.3 la suscripción del mock alimenta tasks. Suscribir por userId en efecto, retornar unsubscribe, ignorar callbacks obsoletos, limpiar/gatear datos de sesión anterior incluso antes de que el nuevo efecto corra. CRUD modifica el servicio; la suscripción actualiza UI, sin setTasks duplicado. Manejar error, loading y acciones pendientes.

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
- **Límites persistentes y concurrencia:** colección server-only `rateLimits` en Firestore (bloqueada a clientes por `match /{document=**} { allow read, write: if false; }`) con transacciones atómicas por usuario y límite global de aplicación para `GET /api/verify-email`, `POST /api/verify-email` y `POST /api/send-summary`, protegiendo las cuotas de SES Sandbox entre instancias serverless.
- **Secretos y deploy:** AWS SES y Firebase Admin solo en servidor (jamás en `VITE_*`), no loguear secretos y devolver errores sanitizados. En Vercel configurar SPA fallback sin interceptar `/api`, verificar URLs directas y variables. Configuración pública SDK Firebase no equivale a secreto.
