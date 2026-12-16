export interface AuthUser {
  readonly uid: string
  readonly email: string | null
}

export interface Credentials {
  email: string
  password: string
}
