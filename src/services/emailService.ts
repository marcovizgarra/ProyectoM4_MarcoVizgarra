export interface EmailService {
  sendSummary(): Promise<void>
}
