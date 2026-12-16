# Estado de implementación
Fecha: 2026-12-15. Etapa actual: 1.3 — implementada en `feat/stage-1-3-mock-tasks`, pendiente de verificación visual manual y aprobación del usuario.
Base técnica (1.0) en `main` (`d68ab26`), Etapa 1.1 commiteada (`2238af3`) y Etapa 1.2 commiteada (`2d193d8`). En `feat/stage-1-3-mock-tasks` se implementaron tipos de dominio, validación, `MockTaskService` con persistencia versionada por `uid`, punto de composición, hook `useTasks`, CRUD completo con modales accesibles, toggle y estados de carga/error/vacío. Sin filtros funcionales (1.4), auth mock (1.5), email mock (1.6) ni servicios reales todavía.

| Etapa | Estado |
|---|---|
| 1.0 | Integrada en `main` (`d68ab26`) |
| 1.1 | Commiteada en `feat/stage-1-1-design-system` (`2238af3`) |
| 1.2 | Commiteada en `feat/stage-1-2-dashboard-layout` (`2d193d8`) |
| 1.3 | Implementada en `feat/stage-1-3-mock-tasks`; build/lint/tests en verde; pendiente verificación visual en navegador y aprobación humana |
| 1.4–1.7 | Pendientes |
| 2.1–2.4 | Pendientes |
| 3.1–3.3 | Pendientes |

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
