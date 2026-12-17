export const PASSWORD_MIN_LENGTH = 6

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export interface AuthFormErrors {
  email?: string
  password?: string
  confirmPassword?: string
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(normalizeEmail(email))
}

export function validateLoginFields(email: string, password: string): AuthFormErrors {
  const errors: AuthFormErrors = {}

  if (!email.trim()) {
    errors.email = 'Ingresá tu email.'
  } else if (!isValidEmail(email)) {
    errors.email = 'Ingresá un email válido.'
  }

  if (!password) {
    errors.password = 'Ingresá tu contraseña.'
  } else if (password.length < PASSWORD_MIN_LENGTH) {
    errors.password = `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`
  }

  return errors
}

export function validateRegisterFields(
  email: string,
  password: string,
  confirmPassword: string,
): AuthFormErrors {
  const errors = validateLoginFields(email, password)

  if (!confirmPassword) {
    errors.confirmPassword = 'Confirmá tu contraseña.'
  } else if (password !== confirmPassword) {
    errors.confirmPassword = 'Las contraseñas no coinciden.'
  }

  return errors
}

export function hasAuthFormErrors(errors: AuthFormErrors): boolean {
  return Object.values(errors).some(Boolean)
}
