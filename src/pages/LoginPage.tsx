import { useEffect, useId, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { EyeIcon, EyeOffIcon, GoogleIcon, TodoIcon } from '../components/ui/Icons'
import { useAuth } from '../hooks/useAuth'
import { DEMO_USER_EMAIL } from '../services'
import {
  hasAuthFormErrors,
  validateLoginFields,
  type AuthFormErrors,
} from '../utils/authValidation'
import './AuthPages.css'

export function LoginPage() {
  const navigate = useNavigate()
  const {
    login,
    loginWithGoogle,
    isSubmitting,
    isDemoMode,
    error: authError,
    clearError,
  } = useAuth()

  const idPrefix = useId()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isGooglePending, setIsGooglePending] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<AuthFormErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)

  const emailId = `${idPrefix}-email`
  const emailErrorId = `${idPrefix}-email-error`
  const passwordId = `${idPrefix}-password`
  const passwordErrorId = `${idPrefix}-password-error`

  useEffect(() => {
    clearError()
    return () => {
      clearError()
    }
  }, [clearError])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitError(null)
    clearError()

    const errors = validateLoginFields(email, password)
    if (hasAuthFormErrors(errors)) {
      setFieldErrors(errors)
      return
    }

    setFieldErrors({})

    try {
      await login({ email, password })
      navigate('/', { replace: true })
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'No pudimos iniciar sesión.',
      )
    }
  }

  const handleGoogleSignIn = async () => {
    setSubmitError(null)
    setFieldErrors({})
    clearError()
    setIsGooglePending(true)

    try {
      await loginWithGoogle()
      navigate('/', { replace: true })
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'No pudimos iniciar sesión con Google.',
      )
    } finally {
      setIsGooglePending(false)
    }
  }

  const visibleError = submitError ?? authError

  return (
    <main className="auth-page">
      <Card as="section" padding="none" className="auth-card" aria-labelledby="login-heading">
        <div className="auth-card__brand">
          <TodoIcon className="auth-card__logo" size={24} />
          <span>TodoApp</span>
        </div>

        <div className="auth-card__header">
          <h1 id="login-heading">Iniciar sesión</h1>
          <p className="auth-card__subtitle">
            Accedé a tu espacio de trabajo y continuá organizando tus tareas.
          </p>
        </div>

        {isDemoMode ? (
          <p className="auth-card__demo-notice">
            <strong>Modo demo:</strong> autenticación local simulada sin guardar contraseñas.
            Podés ingresar con <strong>{DEMO_USER_EMAIL}</strong> o crear una cuenta nueva.
          </p>
        ) : null}

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="auth-form__field">
            <label className="auth-form__label" htmlFor={emailId}>
              Email
            </label>
            <input
              id={emailId}
              type="email"
              autoComplete="email"
              className="auth-form__input"
              placeholder={isDemoMode ? DEMO_USER_EMAIL : 'tu@email.com'}
              value={email}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? emailErrorId : undefined}
              onChange={(event) => {
                setEmail(event.target.value)
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: undefined }))
                }
              }}
            />
            {fieldErrors.email ? (
              <p id={emailErrorId} className="auth-form__error" role="alert">
                {fieldErrors.email}
              </p>
            ) : null}
          </div>

          <div className="auth-form__field">
            <label className="auth-form__label" htmlFor={passwordId}>
              Contraseña
            </label>
            <div className="auth-form__password-wrap">
              <input
                id={passwordId}
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                className="auth-form__input"
                placeholder="Mínimo 6 caracteres"
                value={password}
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={fieldErrors.password ? passwordErrorId : undefined}
                onChange={(event) => {
                  setPassword(event.target.value)
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({ ...prev, password: undefined }))
                  }
                }}
              />
              <button
                type="button"
                className="auth-form__toggle-password"
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
              </button>
            </div>
            {fieldErrors.password ? (
              <p id={passwordErrorId} className="auth-form__error" role="alert">
                {fieldErrors.password}
              </p>
            ) : null}
          </div>

          {visibleError ? (
            <p className="auth-form__submit-error" role="alert">
              {visibleError}
            </p>
          ) : null}

          <Button type="submit" variant="primary" fullWidth disabled={isSubmitting}>
            {isSubmitting && !isGooglePending ? 'Iniciando sesión...' : 'Iniciar sesión'}
          </Button>
        </form>

        <div className="auth-divider" aria-hidden="true">
          <span>o</span>
        </div>

        <Button
          variant="secondary"
          fullWidth
          className="auth-google-btn"
          disabled={isSubmitting}
          aria-busy={isGooglePending}
          onClick={() => {
            void handleGoogleSignIn()
          }}
        >
          <GoogleIcon size={18} />
          <span>
            {isGooglePending ? 'Conectando con Google...' : 'Continuar con Google'}
          </span>
        </Button>

        <p className="auth-card__footer">
          ¿No tenés cuenta?{' '}
          <Link to="/register" className="auth-card__link">
            Registrate
          </Link>
        </p>
      </Card>
    </main>
  )
}
