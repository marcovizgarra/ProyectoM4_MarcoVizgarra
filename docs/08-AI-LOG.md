# Registro de uso crítico de IA
Este archivo registra hechos y reflexiones, no inventar revisiones, resultados ni comprensión del usuario.

## 2026-12-17 — ChatGPT / revisión independiente y documentación de cierre

- El usuario solicitó que ChatGPT auditara el trabajo implementado por Antigravity para separar implementación y revisión. Se revisó la rama `feat/stage-3-1-security-audit` (`ad5b645`), su diferencia con la rama anterior, código de reglas, servicios, hooks, funciones serverless y casos de prueba, y se contrastó la entrega con la presentación y rúbrica de Henry.
- Evidencia: estado Vercel exitoso informado por GitHub; resultados automatizados registrados por Antigravity (102/102 Vitest y 14/14 Emulator); comprobación matemática independiente en Python de 438.291 combinaciones de fechas sin fallos de inclusión de rango. No se repitieron Vitest, Emulator ni npm audit por falta de acceso al clon desde el entorno de revisión. El usuario confirmó publicación y funcionamiento real de reglas y reenvío SES.
- Hallazgos: README y estado de IAM desactualizados, diferencia entre tolerancia sobre fecha de referencia y límite superior, cuotas globales independientes por endpoint y falta de cuenta regresiva exacta de reenvío. Se propuso documentar estas limitaciones, no añadir funcionalidades ni modificar código central.
- La actualización de documentación preserva el registro objetivo del trabajo, decisiones y pruebas, sin atribuir opiniones ni aprendizaje no expresados por el usuario.
- La integración en `main`, ejecución independiente de comandos y comprobación de producción quedan pendientes de autorización y evidencia.

## 2026-12-15 — ChatGPT / preparación
- Usuario definió el enfoque incremental: frontend con mocks, revisión y testing por etapa, luego Firebase y AWS.
- El usuario indicó que tenía en mente una arquitectura basada en la separación de responsabilidades (páginas, componentes, rutas, hooks, servicios y tipos). ChatGPT concretó esa intención en una estructura técnica y diseñó una maqueta de dashboard. Usuario aprobó la estética y pidió encabezado fijo, scroll exclusivo del listado y barra compacta con extremos redondeados, fade parcial y sólida al completar.
- ChatGPT preparó las especificaciones y la documentación de la base técnica en una rama de trabajo.
- Patrón de uso: pedir pasos concretos, separar requisitos, contrastar con consigna/rúbrica, revisar antes de integrar y probar en cada etapa.
- Usuario confirmó auditoría npm, build y lint satisfactorios tras corregir dependencias; ChatGPT verificó lockfile del commit 06f9cae. Tests todavía pendientes de configurar.
- Revisión de UI: usuario aprobó mobile con estadísticas compactas fijas, Hamburger menu exclusivo del progreso, barra sin fondo gris al plegar y transición al desplegar; aprobó tablet con estadísticas horizontales (icono/número apilados a la izquierda), progreso detallado sin fondo gris, mayor padding inferior de tareas y sin Hamburger menu. Desktop permanece original. ChatGPT actualizó referencia HTML y especificaciones; breakpoints propuestos 768/1025 px. El usuario confirmó la revisión visual del HTML en el navegador y aprobó el diseño. Antigravity aún no implementó etapas del proyecto. Pendiente aprobación final de la base.

- Revisión documental del usuario: reordenar el roadmap después de arquitectura, precisar los casos de testing y la descripción de la separación de responsabilidades, y unificar el término Hamburger menu. ChatGPT aplicó las correcciones.

## 2026-12-15 — Antigravity / Etapa 1.1
- **Fecha / herramienta / etapa:** 2026-12-15 / Antigravity / Etapa 1.1 (Base visual, estructura, tokens, layout, UI base y Vitest/RTL).
- **Solicitud y contexto:** El usuario solicitó leer `AGENTS.md`, `docs/` en orden y `docs/assets/dashboard-reference.html`, presentar plan completo de la etapa 1.1 antes de editar y luego aprobó iniciar la implementación en la rama `feat/stage-1-1-design-system`.
- **Propuesta de IA:** Crear tokens CSS y estilos globales en `src/styles/`, componentes UI base (`Icons`, `Button`, `Card`) y layout mobile-first (`AppHeader`, `AppShell`), configurar Vitest + RTL (`jsdom`, `jest-dom`, `user-event`) y cubrir render base, tokens, foco por teclado y prevención de overflow horizontal sin adelantar fixtures ni servicios de etapas posteriores.
- **Decisión humana y justificación:** El usuario aprobó el plan y eligió trabajar en la rama dedicada `feat/stage-1-1-design-system`. Se mantuvo el stack tipográfico local (`Inter, system-ui`) sin agregar fuentes externas ni dependencias de producción.
- **Código revisado y explicación propia:** Pendiente de revisión y notas propias del usuario.
- **Pruebas reales y errores/correcciones:** `npm ci` (0 vulnerabilidades), `npm run build`, `npm run lint` y `npm run test` (8/8 tests en 2 archivos) finalizaron con exit code `0`. `npm run dev` inició en `http://localhost:5173/`, pero la verificación automatizada en Chrome falló al no encontrarse `DevToolsActivePort`; se reportó el error sin afirmar pruebas visuales no ejecutadas.
- **Aprendizaje y pendientes:** Queda pendiente la verificación visual manual del usuario en los viewports definidos (mobile, tablet, desktop, límites 767/768 y 1024/1025, altura reducida y zoom 200%), su revisión del código y la autorización del commit de cierre.

## 2026-12-15 — Antigravity / Etapa 1.2
- **Fecha / herramienta / etapa:** 2026-12-15 / Antigravity / Etapa 1.2 (Dashboard estático con fixtures 12/7/5 y responsive aprobado).
- **Solicitud y contexto:** Tras commitear la Etapa 1.1 (`2238af3`), el usuario pidió pasar a la Etapa 1.2, consultó si convenía trabajar en nueva rama y aprobó crear `feat/stage-1-2-dashboard-layout`.
- **Propuesta de IA:** Componer `DashboardPage` con `WorkspaceHeader`, `StatsCards`, `ProgressSection`, `TasksToolbar`, `TaskCard` y `TaskList` sobre `AppShell`/`AppHeader`, utilizando fixtures estáticas `12/7/5`, controles placeholder claramente inactivos y el comportamiento responsive completo de mobile/tablet/desktop.
- **Decisión humana y justificación:** El usuario optó por crear una rama dedicada por etapa (`feat/stage-1-2-dashboard-layout`) y avanzar con el plan presentado (incluyendo mantener prioridad y vencimiento accesibles en tareas completadas).
- **Código revisado y explicación propia:** Pendiente de revisión y notas propias del usuario.
- **Pruebas reales y errores/correcciones:** En la primera corrida de tests falló el test del botón Hamburger móvil porque `css: true` en Vitest hace que JSDOM evalúe `@media` contra su ancho fijo interno (`1024px`). Se ajustó `WorkspaceHeader.css` (`display: none` por defecto, `display: grid` en `@media (max-width: 767px)` como la referencia), se removió `css: true` en `vitest.config.ts` y se creó `tsconfig.test.json` para leer los archivos CSS reales con `node:fs` en pruebas sin agregar tipos de Node a `src/`. Luego `npm run build`, `npm run lint` y `npm run test` (4 archivos, 15/15 tests) pasaron con exit code `0`.
- **Aprendizaje y pendientes:** JSDOM no simula viewports responsivos en CSS; conviene verificar visualmente en navegador real (`npm run dev`) antes de aprobar y commitear la Etapa 1.2.

## 2026-12-15 — Antigravity / Etapa 1.3
- **Fecha / herramienta / etapa:** 2026-12-15 / Antigravity / Etapa 1.3 (Tipos, `MockTaskService`, `useTasks`, CRUD y modales con demo uid).
- **Solicitud y contexto:** Tras commitear la Etapa 1.2 (`2d193d8`), el usuario solicitó pasar a la Etapa 1.3 y estableció como regla trabajar creando una nueva rama por etapa salvo indicación contraria (`feat/stage-1-3-mock-tasks`).
- **Propuesta de IA:** Implementar tipos de dominio, validación de tareas y fechas calendario, `MockTaskService` versionado por `uid` en `localStorage`, punto de composición en `src/services/index.ts`, hook `useTasks` con gating de sesión/cleanup, modales accesibles (`Modal`, `TaskForm`, `DeleteTaskModal`), menú Editar/Eliminar, toggle completado y estados loading/error/vacío.
- **Decisión humana y justificación:** El usuario aprobó el plan completo de la Etapa 1.3 y el flujo de una rama dedicada por etapa.
- **Código revisado y explicación propia:** Pendiente de revisión y notas propias del usuario.
- **Pruebas reales y errores/correcciones:** En la primera corrida `eslint .` reportó 3 errores de la regla `preserve-caught-error` en `src/hooks/useTasks.ts`; se agregó `{ cause: err }` al relanzar errores. Tras la corrección, `npm run build`, `npm run lint` y `npm run test` (6 archivos, 23/23 tests) finalizaron con exit code `0`.
- **Aprendizaje y pendientes:** Queda pendiente la verificación visual manual del flujo CRUD y persistencia tras recarga en navegador (`npm run dev`), la revisión humana y la autorización del commit.

## 2026-12-15 — Antigravity / Etapa 1.4
- **Fecha / herramienta / etapa:** 2026-12-15 / Antigravity / Etapa 1.4 (Estadísticas derivadas, filtros, orden por prioridad y vencimientos).
- **Solicitud y contexto:** Tras commitear la Etapa 1.3 (`c34dd17`), el usuario aprobó avanzar a la Etapa 1.4 en una nueva rama (`feat/stage-1-4-stats-filters`).
- **Propuesta de IA:** Extraer utilidades puras (`taskStats.ts`, `taskFilters.ts`, `isTaskOverdue` por día local en `date.ts`), activar filtros `Todas/Pendientes/Completadas` y selector de orden estable (`Recientes`, `Prioridad`, `Vencimiento`) en `TasksToolbar`, resaltar tareas vencidas pendientes con texto explícito «Vencida» en `TaskCard` y agregar estado vacío filtrado con `Ver todas` en `TaskList`, manteniendo totales y progreso derivados sobre todas las tareas.
- **Decisión humana y justificación:** El usuario aprobó el plan sin cambios.
- **Código revisado y explicación propia:** Pendiente de revisión y notas propias del usuario.
- **Pruebas reales y errores/correcciones:** `npm run build`, `npm run lint` y `npm run test` (7 archivos, 30/30 tests incluyendo `taskStatsAndFilters.test.ts` y casos de integración en `DashboardPage.test.tsx`) pasaron al primer intento con exit code `0`.
- **Aprendizaje y pendientes:** Queda pendiente la verificación visual manual en navegador (`npm run dev`), especialmente el selector de orden en mobile `360px` y zoom `200%`, la revisión humana y la autorización del commit.

## 2026-12-15 — Antigravity / Etapa 1.5
- **Fecha / herramienta / etapa:** 2026-12-15 / Antigravity / Etapa 1.5 (`MockAuthService`, login/registro/logout, sesión, rutas protegidas y menú de usuario).
- **Solicitud y contexto:** Tras commitear la Etapa 1.4 (`f06cadb`), el usuario aprobó avanzar a la Etapa 1.5 creando la rama `feat/stage-1-5-mock-auth` e instalando `react-router-dom`.
- **Propuesta de IA:** Implementar `MockAuthService` guardando solo `{ uid, email }` sin contraseñas ni tokens, `AuthProvider`/`useAuth`, `ProtectedRoute`/`PublicOnlyRoute` esperando resolución de `loading`, pantallas `LoginPage`/`RegisterPage` con aviso de modo demo y toggle de visibilidad de contraseña, y `UserMenu` conectado a `DashboardPage` con aislamiento de tareas por `user.uid`.
- **Decisión humana y justificación:** El usuario aprobó el plan completo e instalación de `react-router-dom`.
- **Código revisado y explicación propia:** Pendiente de revisión y notas propias del usuario.
- **Pruebas reales y errores/correcciones:** `npm ci` devolvió `EPERM` en Windows sobre `rolldown-binding.win32-x64-msvc.node` (bloqueado por un proceso local en uso) y se restauró con `npm install` (0 vulnerabilidades). En tests, el orden de `Tab` en `DashboardPage.test.tsx` pasó a enfocar primero el botón `Menú de usuario` recién habilitado antes del toggle móvil del progreso; se actualizó la prueba. Luego `npm run build`, `npm run lint` y `npm run test` (9 archivos, 38/38 tests) pasaron con exit code `0`.
- **Aprendizaje y pendientes:** Queda pendiente la verificación visual manual en navegador (`npm run dev`), la revisión del usuario y la autorización del commit.

## 2026-12-16 — Antigravity / Etapa 1.6
- **Fecha / herramienta / etapa:** 2026-12-16 / Antigravity / Etapa 1.6 (`MockEmailService`, estados y toasts).
- **Solicitud y contexto:** Tras commitear y pushear la Etapa 1.5 (`5769710`), el usuario aprobó avanzar con la Etapa 1.6 en la nueva rama `feat/stage-1-6-mock-email`.
- **Propuesta de IA:** Implementar el contrato `EmailService`, `MockEmailService` determinístico sin red ni correo real, hook `useEmailSummary` con guarda contra envíos duplicados, componente accesible `Toast` (`role="status"` / `role="alert"` + auto-cierre con cleanup) y activar el botón del footer en `DashboardPage`.
- **Decisión humana y justificación:** El usuario aprobó el plan sin cambios.
- **Código revisado y explicación propia:** Pendiente de revisión y notas propias del usuario.
- **Pruebas reales y errores/correcciones:** `npm run build`, `npm run lint` y `npm run test` (11 archivos, 43/43 tests incluyendo `mockEmailService.test.ts`, `useEmailSummary.test.tsx` y flujo completo en `DashboardPage.test.tsx`) finalizaron al primer intento con exit code `0`.
- **Aprendizaje y pendientes:** Queda pendiente la verificación visual manual en navegador (`npm run dev`), la revisión humana y la autorización del commit antes de pasar a la auditoría frontend (Etapa 1.7).

## 2026-12-16 — Antigravity / Etapa 1.7
- **Fecha / herramienta / etapa:** 2026-12-16 / Antigravity / Etapa 1.7 (Auditoría frontend y regresión del Bloque A).
- **Solicitud y contexto:** Tras commitear y pushear la Etapa 1.6 (`266706d`), el usuario aprobó ejecutar la auditoría frontend de la Etapa 1.7 en `refactor/stage-1-7-frontend-audit`.
- **Propuesta de IA:** Auditar `src/` (tipado estricto, desacoplamiento de mocks, secretos y vulnerabilidades), corregir detalles reales de accesibilidad/consistencia (limpieza de error entre `/login` y `/register`, retorno de foco al disparador en `UserMenu` y menú de `TaskCard` al pulsar `Escape`, bloqueo de scroll de fondo en `Modal` y áreas táctiles mobile) y agregar suites de accesibilidad y flujo completo demo.
- **Decisión humana y justificación:** El usuario aprobó el plan de auditoría y sus correcciones acotadas.
- **Código revisado y explicación propia:** Pendiente de revisión y notas propias del usuario.
- **Pruebas reales y errores/correcciones:** En la primera ejecución, `DemoFlow.test.tsx` superó los `5000ms` por defecto al simular ~250 pulsaciones de teclado con `userEvent.setup()`; se configuró `userEvent.setup({ delay: null })` y timeout de `15000ms`, pasando luego en `1.8s`. `npm run build`, `npm run lint`, `npm audit` (0 vulnerabilidades) y `npm run test` (13 archivos, 48/48 tests) finalizaron con exit code `0`.
- **Aprendizaje y pendientes:** Bloque A completo en frontend mock y verificado con 48 tests; queda pendiente la revisión visual manual del usuario, el cierre/commit de la Etapa 1.7 y la decisión sobre el inicio del Bloque B (Etapa 2.1 Firebase Auth real).

## 2026-12-16 — Antigravity / Etapa 2.1
- **Fecha / herramienta / etapa:** 2026-12-16 / Antigravity / Etapa 2.1 (Integración de Firebase Auth real).
- **Solicitud y contexto:** Tras commitear y pushear la Etapa 1.7 (`0fc4c41`), el usuario consultó por el manejo seguro de las variables `VITE_FIREBASE_*` (confirmándose que no deben compartirse por chat y se cargan localmente en `.env` ignorado por Git) y aprobó iniciar la Etapa 2.1 en `feat/stage-2-1-firebase-auth`.
- **Propuesta de IA:** Instalar `firebase`, crear `firebaseConfig.ts` y `firebaseAuthService.ts` implementando `AuthService` con `onAuthStateChanged` + cleanup, proyección estricta a `{ uid, email }` sin tokens y traducción de códigos `auth/*`, conectar la selección automática en `src/services/index.ts` y ocultar los avisos de modo demo cuando corre Firebase real.
- **Decisión humana y justificación:** El usuario aprobó implementar primero la integración con pruebas unitarias mockeadas y cargar luego `.env` local para su prueba manual real en navegador.
- **Código revisado y explicación propia:** Pendiente de revisión y notas propias del usuario.
- **Pruebas reales y errores/correcciones:** En el primer build `tsc -b` señaló `ImportMetaEnv` sin las claves `VITE_FIREBASE_*` y JSX en archivo `.ts`; se agregó `src/vite-env.d.ts` y se renombró el test a `firebaseAuthService.test.tsx`. Tras eso, `npm run build`, `npm run lint`, `npm audit` (0 vulnerabilidades) y `npm run test` (14 archivos, 53/53 tests) finalizaron con exit code `0`.
- **Aprendizaje y pendientes:** Pendiente prueba manual del usuario contra Firebase Auth real (tras crear `.env` local con las 6 variables `VITE_FIREBASE_*`), revisión humana y autorización de commit antes de pasar a Firestore (Etapa 2.2).

## 2026-12-16 — Antigravity / Etapa 2.2
- **Fecha / herramienta / etapa:** 2026-12-16 / Antigravity / Etapa 2.2 (Cloud Firestore real, `onSnapshot` y reglas de propietario iniciales).
- **Solicitud y contexto:** El usuario confirmó que el login real con Firebase Authentication funciona con su usuario de prueba en `.env` y aprobó el plan de la Etapa 2.2 en `feat/stage-2-2-firestore-tasks`.
- **Propuesta de IA:** Crear `firestore.rules` estrictas por propietario desde la primera conexión, implementar `firestoreTaskService.ts` (`where('userId', '==', userId)`, `onSnapshot` con cleanup, `serverTimestamp()` y manejo de timestamps pendientes), conectarlo en `src/services/index.ts` y cubrirlo con pruebas unitarias mockeadas.
- **Decisión humana y justificación:** El usuario aprobó el plan sin cambios.
- **Código revisado y explicación propia:** Pendiente de revisión y notas propias del usuario.
- **Pruebas reales y errores/correcciones:** Al correr `vitest run` con `.env` ya presente en disco, `AuthFlow.test.tsx` detectó que `AuthProvider` leía `authMode === 'firebase'` incluso con `MockAuthService` inyectado; se agregó `isDemo?: boolean` en `AuthService` (`true` en mock, `false` en Firebase) para aislar el modo en `AuthProvider`. Tras ajustar también un tipado de callback en el test de Firestore, `npm run build`, `npm run lint`, `npm audit` (0 vulnerabilidades) y `npm run test` (15 archivos, 57/57 tests) pasaron con exit code `0`.
- **Aprendizaje y pendientes:** El usuario creó la base Firestore `(default)` en modo producción, publicó `firestore.rules`, confirmó el rechazo `permission-denied` previo a publicar y luego verificó CRUD y sincronización en vivo con `onSnapshot` entre dos pantallas. Aprobado el cierre de la Etapa 2.2 para pasar a la Etapa 2.3.

## 2026-12-16 — Antigravity / Etapa 2.3
- **Fecha / herramienta / etapa:** 2026-12-16 / Antigravity / Etapa 2.3 (Reglas de seguridad y pruebas con Firestore Emulator).
- **Solicitud y contexto:** Tras commitear y pushear la Etapa 2.2 (`23a08f3`), se detectó ausencia de Java/Firebase CLI y el usuario aprobó instalar Eclipse Temurin JRE 21 y `@firebase/rules-unit-testing` para ejecutar pruebas reales de reglas contra el Firestore Emulator.
- **Propuesta de IA:** Endurecer el regex de `dueDate` en `firestore.rules`, configurar `firebase.json` + `vitest.rules.config.ts` y escribir `tests/rules/firestore.rules.test.ts` cubriendo todos los casos de seguridad, acceso cruzado, inmutabilidad, datos inválidos, dos sesiones y `unsubscribe`.
- **Decisión humana y justificación:** El usuario optó por instalar los prerequisitos reales para no depender únicamente de verificación manual ni mocks de frontend.
- **Código revisado y explicación propia:** Pendiente de revisión y notas propias del usuario.
- **Pruebas reales y errores/correcciones:** En el primer intento de `npm run test:rules:emulator`, el puerto `8080` estaba ocupado localmente; se configuró el puerto `8088` en `firebase.json` y el test. Tras el ajuste, el Firestore Emulator `v1.22.0` ejecutó `tests/rules/firestore.rules.test.ts` (6/6 tests en verde), además de `npm run build`, `npm run lint`, `npm audit` (0 vulnerabilidades) y `npm run test` (57/57 tests en verde).
- **Aprendizaje y pendientes:** Queda pendiente republicar en Firebase Console el ajuste menor del regex en `firestore.rules`, la revisión del usuario y la autorización del commit antes de pasar a la Etapa 2.4 (Vercel Function + AWS SES).

## 2026-12-16 — Antigravity / Etapa 2.4
- **Fecha / herramienta / etapa:** 2026-12-16 / Antigravity / Etapa 2.4 (Vercel Function + AWS SES y validación de identidad).
- **Solicitud y contexto:** Tras republicar `firestore.rules` y autorizar commit/push de la Etapa 2.3 (`34bb26e`), el usuario aprobó implementar el endpoint serverless `POST /api/send-summary` con Firebase Admin y AWS SES en `feat/stage-2-4-aws-ses-email`.
- **Propuesta de IA:** Implementar el handler desacoplado `api/_lib/sendSummaryHandler.ts`, el generador de plantilla con escape HTML (`api/_lib/summaryTemplate.ts`), los clientes Firebase Admin + AWS SES (`api/_lib/serverClients.ts`), el entrypoint `api/send-summary.ts`, `vercel.json` sin interceptar `/api` y el adaptador cliente `ApiEmailService`.
- **Decisión humana y justificación:** El usuario aprobó el plan completo de la Etapa 2.4.
- **Código revisado y explicación propia:** Pendiente de revisión y notas propias del usuario.
- **Pruebas reales y errores/correcciones:** Al instalar `@vercel/node`, `npm audit` reportó 7 vulnerabilidades (2 moderate, 5 high) en 104 paquetes transitivos; se desinstaló `@vercel/node` y se tipó el entrypoint con las interfaces estructurales `ApiRequestLike`/`ApiResponseLike`, manteniendo 0 vulnerabilidades. `npm run build`, `npm run lint`, `npm audit` (0 vulnerabilidades) y `npm run test` (17 archivos, 66/66 tests) finalizaron con exit code `0`.
- **Aprendizaje y pendientes:** Queda pendiente configurar las credenciales privadas de Firebase Admin y AWS SES (solo servidor, en `.env` local con `vercel dev` o en Vercel) para ejecutar el envío real controlado, la revisión humana y la autorización del commit de cierre del Bloque B.

## 2026-12-16 — Antigravity / Etapa 2.4 (Incidente `ERR_REQUIRE_ESM` en Vercel)
- **Fecha / herramienta / etapa:** 2026-12-16 / Antigravity / Etapa 2.4 (Corrección de incidente en entorno real Vercel).
- **Solicitud y contexto:** En las pruebas reales en Vercel (Auth, Firestore y frontend funcionando), `POST /api/send-summary` falló con `ERR_REQUIRE_ESM` desde `jwks-rsa/src/utils.js` al cargar `jose@6.3.1` desde `firebase-admin@14.7.0`. El usuario ya había descartado Node 24/26, `NODE_OPTIONS=--experimental-require-module` y redeploy.
- **Propuesta de IA:** Investigar la cadena real `firebase-admin@14.7.0 → jwks-rsa@4.1.0 (CJS require) → jose@6.3.1 (ESM-only)`, evaluar override transitivo (`jwks-rsa > jose: ^5.10.0` dual CJS/ESM) frente a downgrade a `firebase-admin@^13.10.0`, aplicar el override en `package.json` + `package-lock.json`, validar la carga real sin mocks bajo `--no-experimental-require-module` y agregar un smoke test real del entrypoint `api/send-summary.ts`.
- **Decisión humana y justificación:** El usuario aprobó aplicar el override específico `jwks-rsa > jose: ^5.10.0` en la misma rama `feat/stage-2-4-aws-ses-email` para redeploy directo en Vercel manteniendo `firebase-admin@14.7.0` y sin debilitar validaciones ni seguridad.
- **Código revisado y explicación propia:** Pendiente de notas propias del usuario.
- **Pruebas reales y errores/correcciones:** Confirmado `npm ls` (`jose@5.10.0`), carga real bajo `node --no-experimental-require-module` resolviendo `jose` a `dist/node/cjs/index.js`, `npm audit` (0 vulnerabilidades), `npm run build`, `npm run lint` y `npm run test` (18 archivos, 68/68 tests incluyendo `tests/api/sendSummaryEntrypoint.test.ts`). Confirmado que `NODE_OPTIONS` deja de ser necesario en Vercel (mantener Node 24.x limpio).
- **Aprendizaje y pendientes:** Lección clave sobre dependencias transitivas y compatibilidad CJS/ESM: los tests unitarios con mocks no sustituyen pruebas de carga real del entrypoint ni pruebas en Preview/producción. Tras agregar logging sanitizado por código de error (`011c67a`), se identificó `app/invalid-credential` en `FIREBASE_PRIVATE_KEY` en Vercel Preview; al corregirlo, el usuario confirmó envío real exitoso («Resumen enviado!»).

## 2026-12-16 — Antigravity / Etapa 2.5 (Autenticación con Google)
- **Fecha / herramienta / etapa:** 2026-12-16 / Antigravity / Etapa 2.5 (GoogleAuthProvider + signInWithPopup).
- **Solicitud y contexto:** Tras validar el envío real de resumen con AWS SES en Vercel, el usuario solicitó incorporar autenticación con Google como Etapa 2.5 antes de avanzar al Bloque C (3.1), autorizando actualizar `03-ROADMAP.md`, `07-PROGRESS.md` y `08-AI-LOG.md`.
- **Propuesta de IA:** Extender `AuthService` con `loginWithGoogle()`, implementar `GoogleAuthProvider` (`prompt: 'select_account'`) + `signInWithPopup` en `firebaseAuthService.ts` con proyección `{ uid, email }` y manejo de errores/cancelación del popup, reutilizar `uid` en `mockAuthService.ts` para cuentas previas con el mismo correo, agregar el botón «Continuar con Google» en `LoginPage` y `RegisterPage` y documentar la configuración de Firebase Console y Authorized domains de Vercel.
- **Decisión humana y justificación:** El usuario aprobó el plan completo para implementarlo en la nueva rama `feat/stage-2-5-google-auth`.
- **Código revisado y explicación propia:** Pendiente de revisión y notas propias del usuario.
- **Pruebas reales y errores/correcciones:** `npm audit` (0 vulnerabilidades), `npm run build`, `npm run lint` y `npm run test` (18 archivos, 71/71 tests incluyendo `signInWithPopup`, errores de popup, reutilización de `uid` en mock y flujo UI en Login/Register) pasaron al primer intento con exit code `0`.
- **Aprendizaje y pendientes:** Etapa 2.5 commiteada y pusheada (`20ba543`), validada por el usuario en Vercel (Google Auth operativo; envío exitoso para `marcovizgarra@gmail.com` y fallo esperado en Sandbox para direcciones aún no verificadas en SES).

## 2026-12-16 — Antigravity / Etapa 2.6 (Verificación automática de destinatarios en AWS SES Sandbox)
- **Fecha / herramienta / etapa:** 2026-12-16 / Antigravity / Etapa 2.6 (`@aws-sdk/client-sesv2`, `/api/verify-email`, límites persistentes en Firestore y panel compacto de footer).
- **Solicitud y contexto:** Tras validar Google Auth en Vercel, el usuario solicitó automatizar la verificación de destinatarios en AWS SES Sandbox sin dominio propio, corrigiendo el plan inicial en 9 puntos clave: evaluar `VerifyEmailIdentityCommand` como alternativa no destructiva antes de usar `DeleteEmailIdentityCommand`, conservar sus políticas IAM (`TodoAppSESSendEmail` y `TodoAppSESVerifyEmail`), aplicar límites persistentes en Firestore con cuotas globales y protección de `GET` abusivos, validar verificación también en backend de `/api/send-summary`, usar `VerifiedForSendingStatus` sin clasificar `TEMPORARY_FAILURE` como expirado, soportar cuentas email/contraseña con refresco sin cerrar sesión, mantener el footer compacto/responsive y documentar incidentes reales previos (`ERR_REQUIRE_ESM`, `VITE_FIREBASE_AUTH_DOMAIN`, Authorized domains y Deployment URL vs Git Branch URL).
- **Propuesta de IA:** Investigar `VerifyEmailIdentityCommand` (confirmando que reenvía enlaces pendientes/expirados de forma no destructiva e idempotente), incorporar `@aws-sdk/client-sesv2` para `GetEmailIdentityCommand` y `CreateEmailIdentityCommand`, implementar `api/_lib/rateLimiter.ts` transaccional sobre la colección server-only `rateLimits` en Firestore, reforzar `api/send-summary.ts` con comprobación backend de `email_verified` y `VerifiedForSendingStatus`, agregar soporte de verificación/refresco de cuenta Firebase en `AuthService`/`AuthContext`, crear `EmailSummaryPanel` compacto en el footer y cubrir todo con tests unitarios, de entrypoint real sin mocks y de UI.
- **Decisión humana y justificación:** El usuario aprobó el plan con las 9 correcciones citadas (excelente revisión crítica que evitó introducir permisos destructivos `ses:DeleteEmailIdentity` y reforzó la defensa en profundidad en `/api/send-summary` y el rate limiting global en SES Sandbox).
- **Código revisado y explicación propia:** Pendiente de revisión y notas propias del usuario.
- **Pruebas reales y errores/correcciones:** En la primera ejecución de `eslint .`, `react-hooks/set-state-in-effect` marcó un `setState` síncrono dentro de `useEffect` en `src/hooks/useEmailSummary.ts`; se refactorizó a estado acotado por `scopeKey` derivado en render (eliminando también flashes entre cuentas). Tras el ajuste: `npm audit` (0 vulnerabilidades), carga real en Node con `--no-experimental-require-module` (`{ ses: true, sesv2: true, admin: true }`), `npm run build` (0), `npm run lint` (0) y `npm run test` (**21 archivos, 93/93 tests aprobados**).
- **Aprendizaje y pendientes:** Combinar SES v2 (`GetEmailIdentity`, `CreateEmailIdentity`) con SES v1 (`VerifyEmailIdentity`) permite reenvío no destructivo sin condiciones de carrera de borrado ni exposición del remitente. Etapa 2.6 base commiteada y pusheada (`bdbc66b`), con el flujo principal de verificación autónoma y envío de resúmenes validado exitosamente por el usuario en Vercel; la evaluación del permiso IAM `ses:VerifyEmailIdentity` y la prueba real de reenvío quedaron diferidas a la etapa 3.1.

## 2026-12-16 — Antigravity / Etapa 2.6 — Mejoras UX/UI y endurecimiento técnico
- **Fecha / herramienta / etapa:** 2026-12-16 / Antigravity / Etapa 2.6 (hardening: notificaciones en 3 niveles, fechas dinámicas en cliente, anti-fallback silencioso y reproducibilidad de `firebase-tools`).
- **Solicitud y contexto:** Tras validar el flujo principal de 2.6 en Vercel, el usuario solicitó un plan consolidado y luego aprobó parcialmente su ejecución en una nueva rama `feat/stage-2-6-ux-hardening` (desde `bdbc66b`), excluyendo explícitamente cambios en `firestore.rules` (diferidos a la etapa 3.1) y cambios en IAM/credenciales/variables externas.
- **Propuesta de IA:** Implementar `NotificationBell` (indicador ámbar, glow, animación finita, `prefers-reduced-motion`, panel accesible con `Escape` y aviso temporal de ~5 s una sola vez por sesión) + ajuste de textos en `EmailSummaryPanel` compartiendo `useEmailSummary`; agregar validación dinámica de calendario y rango `[hoy, hoy + 5 años]` en `date.ts`, `taskValidation.ts`, `TaskForm.tsx` y servicios cliente preservando la fecha original de tareas vencidas al editar/completar; reemplazar el fallback silencioso a mocks por `resolveRuntimeConfig()` + `ConfigurationErrorView`; fijar `firebase-tools@15.40.0`; sumar test de reglas en Emulator para `rateLimits/*`; y unificar la documentación.
- **Decisión humana y justificación:** El usuario acotó el alcance con criterio prudente para preservar `firestore.rules` y las políticas IAM ya validadas en producción/Preview, dejando las reglas avanzadas de fechas y la evaluación de `ses:VerifyEmailIdentity` para la etapa 3.1.
- **Código revisado y explicación propia:** Pendiente de revisión y notas propias del usuario.
- **Pruebas reales y errores/correcciones:**
  1. Al probar instalar `firebase-tools@15.40.0` en `devDependencies`, `npm audit` reportó 14 vulnerabilidades (13 moderate, 1 high) y +548 paquetes; siguiendo la condición del usuario se revirtió a 0 vulnerabilidades y se fijó `firebase-tools@15.40.0` en el script `test:rules:emulator`.
  2. `eslint .` reportó `react-refresh/only-export-components` por un helper de test exportado desde `NotificationBell.tsx`; se eliminó el helper usando `sessionStorage` + `useRef`.
  3. Un test de `EmailSummaryPanel.test.tsx` detectó que el aviso temporal (`role="status"`) reaparecía tras pasar por `requesting → pending` solapándose con el `Toast`; se vinculó la visibilidad del aviso al estado inicial detectado para ocultarlo automáticamente apenas el usuario inicia la verificación.
  4. Corrida final: `npm run build` (0), `npm run lint` (0), `npm run test` (**23 archivos, 102/102 tests**), `npm run test:rules:emulator` (**7/7 tests reales con `firebase-tools@15.40.0`**, incluida protección de `rateLimits/*`) y `npm audit` (**0 vulnerabilidades**).
- **Aprendizaje y pendientes:** Queda pendiente la verificación visual manual del usuario, su aprobación de cierre y autorización de commit. Explícitamente diferidos a Etapa 3.1: validación avanzada de fechas en `firestore.rules` y evaluación de `ses:VerifyEmailIdentity` + prueba real de reenvío.

## 2026-12-17 — Antigravity / Etapa 3.1 — Endurecimiento de fechas en `firestore.rules`
- **Fecha / herramienta / etapa:** 2026-12-17 / Antigravity / Etapa 3.1 — Tarea 1 (endurecimiento de validación de fechas de vencimiento en `firestore.rules` y pruebas en Firebase Emulator).
- **Solicitud y contexto:** El usuario inició la etapa 3.1 pidiendo como primera tarea exclusiva endurecer la validación de `dueDate` en `firestore.rules` sobre una nueva rama `feat/stage-3-1-security-audit` desde `0f9e4d1`, sin tocar `src/`, `api/`, AWS, Firebase Auth, Vercel ni publicar reglas. Tras revisar el diagnóstico y plan, aprobó la implementación y la actualización de `05-DATA-MODELS.md`, `06-TESTING.md`, `07-PROGRESS.md` y `08-AI-LOG.md` con 8 precisiones explícitas.
- **Propuesta de IA:** Mantener intactas las reglas de seguridad existentes, desacoplar la validación de `dueDate` fuera de `isValidTaskFields` (preservando la clave obligatoria) para no contradecir la excepción de `update` en tareas vencidas/legacy, validar calendario real (28/29/30/31 y bisiestos) y rango dinámico con `request.time` y tolerancia exclusiva de ±1 día UTC (`[hoyUTC - 1d, (hoyUTC + 1d) + 5 años]`), sin consultas adicionales a Firestore, y reemplazar las fechas fijas de los tests por pruebas dinámicas en Emulator.
- **Decisión humana y justificación:** El usuario aprobó el plan exigiendo mantener la tolerancia horaria únicamente en las reglas (frontend sin cambios), comprobar conversiones numéricas `'08'`/`'09'`, límites exactos, bisiestos, cambios de año y pruebas positivas/negativas independientes, y reservar la publicación en Firebase Console para revisión manual. También autorizó instalar `EclipseAdoptium.Temurin.21.JRE` vía `winget` al detectarse ausencia de Java en esta PC secundaria.
- **Código revisado y explicación propia:** Pendiente de revisión y notas propias del usuario.
- **Pruebas reales y errores/correcciones:**
  1. La primera corrida de `npm run test:rules:emulator` falló en esta PC con `Error: Could not spawn java -version` por falta de Java instalado. Se informó el bloqueo antes de documentar pruebas y, tras autorización del usuario, se instaló Eclipse Temurin 21 JRE (`21.0.13.10002-hotspot`) vía `winget`.
  2. Corrida final completa (exit code `0` en los 5 comandos): `npm run test:rules:emulator` (**1 archivo, 14/14 tests reales** en `cloud-firestore-emulator-v1.22.0.jar`, confirmando parseo decimal correcto de `'08'`/`'09'`, bisiestos, límites de tolerancia ±1 día, tareas vencidas, documentos legacy, aislamiento cruzado, no autenticado y `rateLimits`), `npm run test` (**23 archivos, 102/102 tests**), `npm run build` (107 módulos), `npm run lint` (0 errores) y `npm audit` (**0 vulnerabilidades**).
- **Aprendizaje y pendientes:** Aplicar la tolerancia de ±1 día sobre la fecha de referencia (`request.time.date() ± 1d`) antes de sumar 5 años evita falsos rechazos incluso en transiciones de febrero en años previos a bisiestos para zonas `UTC+14`. El usuario confirmó la publicación manual de las nuevas `firestore.rules` en Firebase Console; queda pendiente la validación en entorno real, la revisión/notas propias del código, la autorización de commit y el resto de tareas de la Etapa 3.1.

## Plantilla por intervención
Fecha / herramienta / etapa:
Solicitud y contexto:
Propuesta de IA:
Decisión humana y justificación:
Código revisado y explicación propia:
Pruebas reales y errores/correcciones:
Aprendizaje y pendientes:

No incluir prompts con secretos, datos privados o material de terceros no autorizado. Resumir en README final las prácticas y decisiones realmente realizadas.
