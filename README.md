# TodoApp — Proyecto Integrador M4
Gestor de tareas en React + TypeScript. Proyecto en reconstrucción incremental; actualmente solo base técnica y documentación, no aplicación funcional ni integraciones reales.

## Inicio local
Revisar versión de Node compatible con las dependencias existentes (Vite) y npm.
```bash
npm ci
npm run dev
npm run build
npm run lint
```
Testing se incorpora en etapa 1.1; aún no existe script test. Las verificaciones locales están pendientes.
## Documentación
Leer [AGENTS.md](AGENTS.md) y [roadmap](docs/05-ROADMAP.md). Diseño: [especificación](docs/03-UI-DESIGN.md), referencia HTML en docs/assets/dashboard-reference.html (abrir localmente). Estado: [progreso](docs/07-PROGRESS.md). [Arquitectura](docs/02-ARCHITECTURE.md).
## Alcance previsto
Autenticación, CRUD Firestore por usuario, resumen email vía Vercel Functions y AWS SES, testing, deploy. Inicialmente mocks desacoplados para desarrollo, no autenticación segura. No configurar credenciales hasta bloque B. Consultar .env.example (solo nombres previstos).
## Entrega
URL producción, setup final, flujo de email, evidencia de seguridad y reflexión de IA se completarán cuando existan. [Registro de IA](docs/08-AI-LOG.md).
