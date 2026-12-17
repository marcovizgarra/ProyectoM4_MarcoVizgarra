import { Navigate, Route, Routes } from 'react-router-dom'
import { ConfigurationErrorView } from './components/ui/ConfigurationErrorView'
import { AuthProvider } from './context/AuthContext'
import { DashboardPage } from './pages/DashboardPage'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { ProtectedRoute } from './routes/ProtectedRoute'
import { PublicOnlyRoute } from './routes/PublicOnlyRoute'
import {
  runtimeConfig as defaultRuntimeConfig,
  type AuthService,
  type EmailService,
  type RuntimeConfigResult,
  type TaskService,
} from './services'

export interface AppProps {
  authService?: AuthService
  taskService?: TaskService
  emailService?: EmailService
  runtimeConfig?: RuntimeConfigResult
}

function App({
  authService,
  taskService,
  emailService,
  runtimeConfig = defaultRuntimeConfig,
}: AppProps) {
  const hasInjectedServices = Boolean(authService || taskService || emailService)
  if (!hasInjectedServices && runtimeConfig.status === 'error') {
    return <ConfigurationErrorView configError={runtimeConfig} />
  }

  return (
    <AuthProvider service={authService}>
      <Routes>
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <DashboardPage service={taskService} emailService={emailService} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/login"
          element={
            <PublicOnlyRoute>
              <LoginPage />
            </PublicOnlyRoute>
          }
        />
        <Route
          path="/register"
          element={
            <PublicOnlyRoute>
              <RegisterPage />
            </PublicOnlyRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  )
}

export default App
