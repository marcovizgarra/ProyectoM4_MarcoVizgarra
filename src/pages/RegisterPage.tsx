import { useEffect, useId, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { EyeIcon, EyeOffIcon, GoogleIcon, TodoIcon } from '../components/ui/Icons'
import { useAuth } from '../hooks/useAuth'
import {
  hasAuthFormErrors,
  validateRegisterFields,
  type AuthFormErrors,
} from '../utils/authValidation'
import './AuthPages.css'

export function RegisterPage() {
  const navigate = useNavigate()
  const {
    register,
    loginWithGoogle,
    isSubmitting,
    isDemoMode,
    error: authError,
    clearError,
  } = useAuth()

  const idPrefix = useId()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isGooglePending, setIsGooglePending] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<AuthFormErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)

  const emailId = `${idPrefix}-email`
  const emailErrorId = `${idPrefix}-email-error`
  const passwordId = `${idPrefix}-password`
  const passwordErrorId = `${idPrefix}-password-error`
  const confirmId = `${idPrefix}-confirm-password`
  const confirmErrorId = `${idPrefix}-confirm-password-error`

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

    const errors = validateRegisterFields(email, password, confirmPassword)
    if (hasAuthFormErrors(errors)) {
      setFieldErrors(errors)
      return
    }

    setFieldErrors({})

    try {
      await register({ email, password })
      navigate('/', { replace: true })
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'No pudimos crear tu cuenta.',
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
      <Card
        as="section"
        padding="none"
        className="auth-card"
        aria-labelledby="register-heading"
      >
        <div className="auth-card__brand">
          <TodoIcon className="auth-card__logo" size={24} />
          <span>TodoApp</span>
        </div>

        <div className="auth-card__header">
          <h1 id="register-heading">Crear cuenta</h1>
          <p className="auth-card__subtitle">
            {isDemoMode
              ? 'Creá tu espacio personal para gestionar tareas en modo demo.'
              : 'Creá tu cuenta personal para gestionar tus tareas.'}
          </p>
        </div>

        {isDemoMode ? (
          <p className="auth-card__demo-notice">
            <strong>Modo demo:</strong> las cuentas se guardan localmente solo con email e
            identificador ficticio; no se almacenan contraseñas.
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
              placeholder="tu@email.com"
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
                autoComplete="new-password"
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

          <div className="auth-form__field">
            <label className="auth-form__label" htmlFor={confirmId}>
              Confirmar contraseña
            </label>
            <div className="auth-form__password-wrap">
              <input
                id={confirmId}
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                className="auth-form__input"
                placeholder="Repetí tu contraseña"
                value={confirmPassword}
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.confirmPassword)}
                aria-describedby={fieldErrors.confirmPassword ? confirmErrorId : undefined}
                onChange={(event) => {
                  setConfirmPassword(event.target.value)
                  if (fieldErrors.confirmPassword) {
                    setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }))
                  }
                }}
              />
              <button
                type="button"
                className="auth-form__toggle-password"
                aria-label={
                  showConfirmPassword
                    ? 'Ocultar confirmación de contraseña'
                    : 'Mostrar confirmación de contraseña'
                }
                aria-pressed={showConfirmPassword}
                onClick={() => setShowConfirmPassword((prev) => !prev)}
              >
                {showConfirmPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
              </button>
            </div>
            {fieldErrors.confirmPassword ? (
              <p id={confirmErrorId} className="auth-form__error" role="alert">
                {fieldErrors.confirmPassword}
              </p>
            ) : null}
          </div>

          {visibleError ? (
            <p className="auth-form__submit-error" role="alert">
              {visibleError}
            </p>
          ) : null}

          <Button type="submit" variant="primary" fullWidth disabled={isSubmitting}>
            {isSubmitting && !isGooglePending ? 'Creando cuenta...' : 'Crear cuenta'}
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
          ¿Ya tenés cuenta?{' '}
          <Link to="/login" className="auth-card__link">
            Iniciá sesión
          </Link>
        </p>
      </Card>
    </main>
  )
}
