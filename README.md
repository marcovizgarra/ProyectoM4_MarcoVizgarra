# TodoApp — Proyecto Integrador M4

Gestor de tareas personal desarrollado por Marco Vizgarra con React, TypeScript y Firebase. Permite gestionar tareas en la nube, consultar el progreso del espacio de trabajo y recibir por correo un resumen de todas las tareas propias mediante AWS SES y Vercel Functions.

**Repositorio:** [ProyectoM4_MarcoVizgarra](https://github.com/marcovizgarra/ProyectoM4_MarcoVizgarra)  
**Despliegue:** [Preview verificada por el usuario](https://vercel.com/marcovizgarras-projects/proyecto-m4-marco-vizgarra/6dDVvC48aFeyve1KMF7pUdQ8Hxmu) (panel de despliegue de Vercel, no URL pública de la aplicación). URL pública de producción definitiva pendiente de registrar en la etapa 3.2.

## Funcionalidades

- Registro, inicio de sesión con email y contraseña o Google, cierre de sesión y rutas protegidas.
- CRUD de tareas propias, persistencia en Cloud Firestore y actualización automática con `onSnapshot`.
- Prioridades, vencimientos opcionales, filtros por estado, ordenamiento y estadísticas de progreso compactas.
- Diseño adaptable por ancho y altura (mobile, tablet, desktop y notebooks de altura reducida), acciones independientes de edición y eliminación desde tablet/desktop, confirmación de eliminación con preferencia local por usuario en el menú del perfil, estados de carga, error y vacío, y controles accesibles.
- Envío real de un resumen de todas las tareas al correo autenticado, con verificación autónoma del destinatario y reenvío no destructivo de enlaces de AWS SES.

## Stack y arquitectura

React + TypeScript estricto + Vite, React Router, Firebase Authentication, Cloud Firestore, Firebase Admin, Vercel Functions, AWS SES, Vitest y React Testing Library.

```text
src/
  pages/           Vistas y coordinación de la interfaz
  components/      Componentes reutilizables de UI y dashboard
  context/         Contexto de autenticación
  hooks/           Estado, suscripciones y lógica de aplicación
  routes/          Protección y navegación
  services/        Contratos y adaptadores Firebase, API y mocks
  types/           Tipos de dominio
  utils/           Validaciones, fechas, filtros y estadísticas
api/               Funciones serverless y utilidades de servidor
  _lib/            Identidad, cuotas, handlers y plantilla de email
tests/             Tests de unidades, componentes, servicios y reglas
docs/              Especificaciones, progreso y registro de IA
firestore.rules    Autorización y validación de escrituras
```

**Decisiones técnicas:** los contratos de servicios desacoplan la UI de las integraciones externas y permiten inyectar mocks en desarrollo y pruebas. Firebase Auth resuelve la sesión mediante un observador; Firestore es la fuente de datos y `onSnapshot` sincroniza cambios, con limpieza de suscripciones. Las estadísticas y los filtros se derivan del listado sin duplicar estado. Las reglas son la frontera de autorización; filtrar una consulta por `userId` en el cliente no reemplaza la seguridad del servidor. Las credenciales privadas y el envío SES permanecen exclusivamente en las funciones serverless.

## Instalación y ejecución local

Requisitos: Git, npm y una versión de Node.js compatible con el lockfile y Vite (se utilizó Node 26 en el entorno de despliegue). Para pruebas de reglas, Java 21 compatible con la versión fijada de Firebase Emulator.

```bash
git clone https://github.com/marcovizgarra/ProyectoM4_MarcoVizgarra.git
cd ProyectoM4_MarcoVizgarra
npm ci
npm run dev
```

- **Demo local:** sin variables Firebase, el entorno de desarrollo usa mocks identificados explícitamente. No envía correos reales ni ofrece autenticación segura. También puede activarse con `VITE_USE_MOCKS=true` fuera de producción.
- **Integración real:** copiar `.env.example` a `.env`, completar las variables y configurar los proveedores Email/Password y Google en Firebase Authentication, Cloud Firestore y las reglas del repositorio. Autorizar el host utilizado en Authentication → Settings → Authorized domains. Con configuración Firebase completa, la UI usa los servicios reales.
- **API local:** `npm run dev` ejecuta Vite, no las funciones serverless de Vercel. Para probar correo real, usar Vercel Preview o un entorno Vercel local debidamente configurado.
- **Producción:** la configuración pública incompleta o ausente muestra un error explícito; no activa mocks silenciosamente.

## Variables de entorno

Ver [`.env.example`](.env.example). No subir `.env`, claves privadas ni credenciales al repositorio.

| Variable | Alcance / propósito |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | Cliente: configuración SDK Firebase |
| `VITE_FIREBASE_AUTH_DOMAIN` | Cliente: host de Auth, sin protocolo ni rutas |
| `VITE_FIREBASE_PROJECT_ID` | Cliente: identificador del proyecto |
| `VITE_FIREBASE_STORAGE_BUCKET` | Cliente: configuración SDK |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Cliente: configuración SDK |
| `VITE_FIREBASE_APP_ID` | Cliente: identificador de aplicación |
| `FIREBASE_PROJECT_ID` | Servidor: Firebase Admin |
| `FIREBASE_CLIENT_EMAIL` | Servidor: cuenta de servicio |
| `FIREBASE_PRIVATE_KEY` | Servidor: clave privada de la cuenta de servicio |
| `AWS_REGION` | Servidor: región de SES (`us-east-2` en este proyecto) |
| `AWS_ACCESS_KEY_ID` | Servidor: credencial IAM |
| `AWS_SECRET_ACCESS_KEY` | Servidor: secreto IAM |
| `SES_FROM_EMAIL` | Servidor: remitente verificado en SES |

Las variables `VITE_*` de Firebase son configuración pública del SDK, no credenciales administrativas. Las siete variables de servidor nunca deben tener el prefijo `VITE_`. En Vercel, configurar los valores para los entornos correspondientes (Preview y Production) y volver a desplegar si se modifican variables de build.

## Flujo de email

1. El usuario inicia sesión. Para utilizar correo, su email debe estar verificado en Firebase Auth; las cuentas con contraseña pueden solicitar y confirmar el enlace desde la app.
2. `GET /api/verify-email` recibe el token Bearer de Firebase y consulta el estado efectivo `VerifiedForSendingStatus` en SES. Si falta verificar al destinatario, `POST /api/verify-email` solicita el enlace. Para reenvío, acepta `{ "resend": true }`.
3. El usuario confirma el enlace de AWS y comprueba la verificación desde TodoApp. En Sandbox, tanto el remitente como cada destinatario deben estar verificados en la región configurada.
4. `POST /api/send-summary` recibe el token Bearer y un cuerpo vacío `{}`. Firebase Admin valida la identidad, comprueba ambas verificaciones, aplica cuotas persistentes y obtiene todas las tareas del `uid` autenticado; no acepta destinatarios, tareas ni UID arbitrarios del cliente.
5. La función construye un resumen en texto y HTML escapado y lo envía con SES. La UI muestra carga, éxito o error.

Las políticas IAM separan envío, consulta/creación de identidad y reenvío. El remitente se restringe mediante `ses:FromAddress`; no se requiere `ses:DeleteEmailIdentity`. El reenvío utiliza `VerifyEmailIdentityCommand` sin eliminar identidades. Ver [arquitectura](docs/02-ARCHITECTURE.md) para el detalle y límites.

## Seguridad y datos

- [`firestore.rules`](firestore.rules): autenticación obligatoria, aislamiento de tareas por propietario, `userId` y `createdAt` inmutables, campos y tipos validados, timestamps del servidor y denegación por defecto. `rateLimits` solo es accesible mediante Admin SDK.
- Vencimientos `YYYY-MM-DD` o `null`: calendario real y rango local de hoy a cinco años. Las reglas aplican la tolerancia UTC sobre la fecha de referencia antes de sumar cinco años. Se pueden conservar vencimientos antiguos sin introducir nuevas fechas inválidas.
- Las cuotas transaccionales de correo limitan solicitudes por usuario y globales por endpoint. El Sandbox sigue sujeto a los límites de AWS; los cooldowns de envío y verificación son independientes.
- La publicación de reglas se realiza en Firebase Console, separada del deploy de Vercel. No abrir reglas ni usar credenciales administrativas en el cliente.

## Testing

```bash
npm run test                # Vitest + React Testing Library
npm run test:watch          # Modo interactivo
npm run test:rules:emulator # Firebase Emulator, proyecto demo aislado
npm run build               # TypeScript + Vite
npm run lint                # ESLint
npm audit                   # Dependencias instaladas
```

Últimos resultados registrados en la etapa 3.1: 102/102 tests de Vitest, 14/14 de reglas, build y lint correctos, y cero vulnerabilidades reportadas por `npm audit`. Son resultados registrados por Antigravity, no una nueva ejecución independiente. El usuario confirmó el funcionamiento real de las reglas publicadas y el reenvío SES. Consultar [evidencia y limitaciones](docs/07-PROGRESS.md) y [plan de pruebas](docs/06-TESTING.md).

## Despliegue en Vercel

Importar el repositorio en Vercel (Vite), configurar las 13 variables correspondientes, verificar las reglas publicadas en Firebase y autorizar el dominio final de la app en Firebase Auth. El archivo `vercel.json` permite rutas SPA directas sin interceptar `/api`. Verificar registro/login, CRUD y correo real sobre la URL pública definitiva. La integración en `main` y esa validación pertenecen a la etapa 3.2.

## Uso de IA y documentación

ChatGPT participó en la definición incremental, preparación de especificaciones y revisión independiente del código; Antigravity implementó cambios por etapas y registró las pruebas. El flujo incluyó planes previos, aprobación humana, mocks antes de integraciones reales, pruebas por etapa y corrección de problemas concretos de compatibilidad, permisos IAM y validación. Las pruebas manuales y la autorización de cambios corresponden al usuario. El registro objetivo de decisiones y resultados está en [08-AI-LOG.md](docs/08-AI-LOG.md).

Documentación adicional: [requisitos](docs/01-REQUIREMENTS.md), [arquitectura](docs/02-ARCHITECTURE.md), [roadmap](docs/03-ROADMAP.md), [diseño](docs/04-UI-DESIGN.md), [modelos](docs/05-DATA-MODELS.md), [testing](docs/06-TESTING.md), [progreso](docs/07-PROGRESS.md) y [protocolo de agentes](AGENTS.md).
