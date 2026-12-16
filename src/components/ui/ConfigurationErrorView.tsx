import type { RuntimeConfigError } from '../../services/firebase/firebaseConfig'
import { Card } from './Card'
import { TodoIcon } from './Icons'
import './ConfigurationErrorView.css'

export interface ConfigurationErrorViewProps {
  configError: RuntimeConfigError
}

export function ConfigurationErrorView({ configError }: ConfigurationErrorViewProps) {
  return (
    <main className="config-error-page">
      <Card className="config-error-card" role="alert">
        <div className="config-error-card__brand">
          <TodoIcon size={24} />
          <span>TodoApp</span>
        </div>

        <h1 className="config-error-card__title">Configuración de entorno requerida</h1>
        <p className="config-error-card__message">{configError.message}</p>

        {configError.missingKeys.length > 0 ? (
          <div className="config-error-card__section">
            <h2 className="config-error-card__subtitle">Variables faltantes</h2>
            <ul className="config-error-card__list">
              {configError.missingKeys.map((key) => (
                <li key={key}>
                  <code>{key}</code>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {configError.invalidKeys.length > 0 ? (
          <div className="config-error-card__section">
            <h2 className="config-error-card__subtitle">Variables con formato inválido</h2>
            <ul className="config-error-card__list">
              {configError.invalidKeys.map((key) => (
                <li key={key}>
                  <code>{key}</code>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <p className="config-error-card__hint">
          La aplicación evita activar servicios simulados en este entorno para no operar con datos locales ficticios.
        </p>
      </Card>
    </main>
  )
}
