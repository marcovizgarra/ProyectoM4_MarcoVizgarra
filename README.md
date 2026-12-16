# TodoApp — Proyecto Integrador M4
Gestor de tareas en React + TypeScript. Proyecto en desarrollo incremental; actualmente solo base técnica y documentación, no aplicación funcional ni integraciones reales.

## Inicio local
Revisar versión de Node compatible con las dependencias existentes (Vite) y npm.
```bash
npm ci
npm run dev
npm run build
npm run lint
```
Testing se incorpora en etapa 1.1; aún no existe script test. El usuario confirmó auditoría de dependencias, build y lint satisfactorios durante la preparación de la base.
## Documentación
Leer primero [AGENTS.md](AGENTS.md). Documentación en orden de lectura:
1. [Requisitos](docs/01-REQUIREMENTS.md)
2. [Arquitectura](docs/02-ARCHITECTURE.md)
3. [Roadmap](docs/03-ROADMAP.md)
4. [Diseño UI](docs/04-UI-DESIGN.md) y [referencia HTML](docs/assets/dashboard-reference.html) (abrir localmente)
5. [Modelos de datos](docs/05-DATA-MODELS.md)
6. [Testing](docs/06-TESTING.md)
7. [Progreso](docs/07-PROGRESS.md)
8. [Registro de IA](docs/08-AI-LOG.md)
## Alcance previsto
Autenticación, CRUD Firestore por usuario, resumen email vía Vercel Functions y AWS SES, testing, deploy. Inicialmente mocks desacoplados para desarrollo, no autenticación segura. No configurar credenciales hasta bloque B. Consultar .env.example (solo nombres previstos).
## Entrega
URL producción, setup final, flujo de email, evidencia de seguridad y reflexión de IA se completarán cuando existan. [Registro de IA](docs/08-AI-LOG.md).
