# Tipos y contratos (propuesta técnica)
Adaptar detalles a las versiones instaladas. Estos son contratos previstos, no código existente.

```ts
type Priority = 'low' | 'medium' | 'high';
type DateOnly = string; // YYYY-MM-DD, validar calendario
type IsoDateTime = string; // ISO UTC
interface Task {
  readonly id: string;
  readonly userId: string;
  title: string;
  description: string;
  completed: boolean;
  readonly createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
  dueDate: DateOnly | null;
  priority: Priority;
}
type TaskFormValues = Pick<Task, 'title' | 'description' | 'dueDate' | 'priority'>;
type CreateTaskInput = TaskFormValues;
type UpdateTaskInput = Partial<TaskFormValues & Pick<Task, 'completed'>>;
interface AuthUser { readonly uid: string; email: string | null }
interface Credentials { email: string; password: string }
type Unsubscribe = () => void;
type ErrorHandler = (error: Error) => void;
interface AuthService {
  readonly isDemo?: boolean;
  register(credentials: Credentials): Promise<AuthUser>;
  login(credentials: Credentials): Promise<AuthUser>;
  loginWithGoogle(): Promise<AuthUser>;
  logout(): Promise<void>;
  sendAccountVerificationEmail?(): Promise<void>;
  refreshSessionVerification?(): Promise<boolean>;
  subscribe(onChange: (user: AuthUser | null) => void, onError: ErrorHandler): Unsubscribe;
}
interface TaskService {
  subscribe(userId: string, onChange: (tasks: Task[]) => void, onError: ErrorHandler): Unsubscribe;
  create(userId: string, values: CreateTaskInput): Promise<void>;
  update(userId: string, id: string, values: UpdateTaskInput): Promise<void>;
  remove(userId: string, id: string): Promise<void>;
}
type EmailVerificationStatus =
  | 'verified'
  | 'pending'
  | 'not_verified'
  | 'expired'
  | 'temporary_failure'
  | 'firebase_unverified';
interface EmailVerificationResult {
  readonly status: EmailVerificationStatus;
  readonly firebaseEmailVerified: boolean;
  readonly verifiedForSending: boolean;
  readonly canSendSummary: boolean;
  readonly verificationSent?: boolean;
  readonly resent?: boolean;
  readonly alreadyVerified?: boolean;
  readonly alreadyPending?: boolean;
}
interface EmailService {
  readonly isDemo?: boolean;
  getVerificationStatus?(options?: { readonly forceRefreshToken?: boolean }): Promise<EmailVerificationResult>;
  requestEmailVerification?(options?: { readonly resend?: boolean }): Promise<EmailVerificationResult>;
  sendSummary(): Promise<void>;
}
```
Colección server-only `rateLimits/{namespace}_{scope}` en Firestore (acceso exclusivo vía Firebase Admin SDK; denegada a clientes por `firestore.rules`) almacena `{ namespace, scope, timestamps: number[], updatedAtMs }` para aplicar cuotas persistentes atómicas por usuario y globales en `/api/verify-email` y `/api/send-summary`.
MockTaskService persiste localStorage con claves versionadas y separadas por uid, emite snapshot inicial y tras cada mutación, devuelve cleanup; manejar JSON inválido/errores almacenamiento. Demo uid temporal hasta etapa 1.5; después uid de sesión. No migrar datos ficticios a producción. MockAuthService usa cuentas ficticias, no persiste password ni pretende validar credenciales de manera segura. EmailService obtiene contexto por inyección de dependencia; adaptador real agrega token y llama serverless. Mock puede simular éxito/fallo determinísticamente para tests. 
Validar título no vacío tras trim, descripción editable (decisión: puede estar vacía), prioridad enum, fechas de calendario reales (meses de 28/29/30/31 días y años bisiestos) y rango dinámico `[hoyLocal, hoyLocal + 5 años]` en cliente/servicios manteniendo `dueDate` opcional (`null`) y permitiendo editar/completar tareas vencidas conservando su fecha original. En `firestore.rules` (Etapa 3.1, implementadas, probadas en Emulator y publicadas manualmente en Firebase Console; funcionamiento real confirmado por el usuario el 17/12/2026), se replica la validación de calendario real y rango dinámico tomando `request.time` (UTC) con tolerancia de ±1 día sobre la fecha de referencia (`[hoyUTC - 1d, (hoyUTC + 1d) + 5 años]` con ajuste `29/02 → 28/02` en años destino no bisiestos) para absorber husos horarios `UTC-12` a `UTC+14` sin modificar el rango exacto del frontend; en `update` se permite conservar `dueDate` sin cambios (tareas vencidas o documentos legacy) o limpiarlo con `null`, sin permitir introducir nuevas fechas inválidas o fuera de rango. Límites título 120 y descripción 2000 caracteres aplicados en cliente y reglas. `dueDate` nullable evita `undefined` de Firestore. Fechas de creación y actualización generadas por servicio, en Firestore preferir `serverTimestamp` y convertir `Timestamp` a ISO en adaptador; manejar timestamps pendientes. `id` viene del documento. No aceptar `id`/`userId`/`createdAt` en update. Toggle usa valor deseado explícito. `readonly` es tipado, no seguridad.

La tolerancia se aplica antes de sumar los cinco años; en transiciones de febrero el límite superior puede diferir en dos días respecto de `hoyUTC + 5 años`. El campo `dueDate` es obligatorio en el documento, pero su valor puede ser `null`. La excepción legacy permite conservar valores antiguos de tipo string o null sin modificarlos; no permite introducir valores inválidos nuevos.
