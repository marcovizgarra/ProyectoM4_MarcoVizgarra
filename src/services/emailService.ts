export interface EmailService {
  readonly isDemo?: boolean
  sendSummary(): Promise<void>
}
