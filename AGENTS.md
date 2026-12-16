# TodoApp — instrucciones para agentes

Leer primero este archivo. Para conocer el proyecto, seguir el orden de los documentos: [requisitos](docs/01-REQUIREMENTS.md), [arquitectura](docs/02-ARCHITECTURE.md), [roadmap](docs/03-ROADMAP.md), [diseño UI](docs/04-UI-DESIGN.md), [modelos](docs/05-DATA-MODELS.md), [testing](docs/06-TESTING.md), [estado](docs/07-PROGRESS.md) y [registro de IA](docs/08-AI-LOG.md). Antes de cada tarea consultar la etapa solicitada en el roadmap, el estado actual y las especificaciones pertinentes. La referencia visual es docs/assets/dashboard-reference.html (abrir en navegador). Los documentos son especificaciones, no prueba de funcionalidades implementadas.

## Protocolo obligatorio
1. Inspeccionar rama, git status, código y dependencias. No tocar cambios ajenos ni secretos.
2. Trabajar solo en la etapa solicitada. Presentar plan breve, archivos y criterios de aceptación; esperar aprobación antes de editar. Si hay conflicto de especificaciones, preguntar.
3. Implementar con cambios pequeños; no avanzar a otra etapa ni cambiar requisitos, diseño o dependencias sin justificación y autorización. Las dependencias previstas se agregan cuando corresponda.
4. Ejecutar build, lint y tests disponibles, agregar pruebas de la etapa y verificar manualmente lo visual. Informar comandos, resultados reales y errores; no afirmar pruebas no ejecutadas.
5. Actualizar 07-PROGRESS.md y 08-AI-LOG.md con evidencia y pendientes (no marcar aprobado sin revisión humana). No modificar otros documentos sin autorización.
6. Detenerse. No hacer commit, push, merge, force push, reset destructivo o deploy sin autorización explícita. Proponer commit semántico.

## Reglas técnicas
React + TypeScript estricto + Vite. SPA con React Router cuando se necesite. Componentes reutilizables, props tipadas, estado mínimo, derivaciones en render, actualizaciones inmutables. Separar páginas, componentes, hooks, servicios y tipos. No any salvo excepción justificada. Efectos solo para sincronización externa y limpiar suscripciones. Mantener UI desacoplada de Firebase/AWS, mocks sustituibles. No secretos en frontend ni repo; no guardar contraseñas en mocks; no considerar mock auth seguridad real. No activar servicios reales hasta bloque B. No publicar material privado de Henry.
Priorizar accesibilidad, responsive, errores y estados vacíos. Evitar sobreingeniería y nuevas funcionalidades fuera de alcance. No usar agentes para ocultar autoría o inventar evidencia.

## Cierre
Resumen, archivos creados/modificados/eliminados, decisiones y motivos, pruebas y resultados, limitaciones, tareas pendientes y commit sugerido. El usuario aprueba el cierre.
