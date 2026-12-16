export type EmailVerificationStatus =
  | 'verified'
  | 'pending'
  | 'not_verified'
  | 'expired'
  | 'temporary_failure'
  | 'firebase_unverified'

export interface EmailVerificationResult {
  readonly status: EmailVerificationStatus
  readonly firebaseEmailVerified: boolean
  readonly verifiedForSending: boolean
  readonly canSendSummary: boolean
  readonly verificationSent?: boolean
  readonly resent?: boolean
  readonly alreadyVerified?: boolean
  readonly alreadyPending?: boolean
}

export interface EmailVerificationCheckOptions {
  readonly forceRefreshToken?: boolean
}

export interface RequestEmailVerificationOptions {
  readonly resend?: boolean
}

export interface EmailService {
  readonly isDemo?: boolean
  getVerificationStatus?(
    options?: EmailVerificationCheckOptions,
  ): Promise<EmailVerificationResult>
  requestEmailVerification?(
    options?: RequestEmailVerificationOptions,
  ): Promise<EmailVerificationResult>
  sendSummary(): Promise<void>
}
