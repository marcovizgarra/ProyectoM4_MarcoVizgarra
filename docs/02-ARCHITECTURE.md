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

## Email real
Cliente envía POST /api/send-summary con ID token Firebase en Authorization Bearer. Servidor verifica token con Firebase Admin, deriva uid y email del usuario autenticado (verificar email según política elegida), consulta sus tareas, valida payload y construye resumen; nunca confiar en uid, destinatario o listado arbitrario enviados por cliente. Limitar abuso, no loguear secretos, devolver errores sanitizados. AWS SES solo servidor, credenciales en entorno y permisos mínimos. En desarrollo mock no manda correos. En deploy configurar SPA fallback sin interceptar /api, verificar URLs directas y variables. Configuración pública SDK Firebase no equivale a secreto; Admin/AWS jamás en VITE_*.
