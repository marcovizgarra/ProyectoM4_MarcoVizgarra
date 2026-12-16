import { useState } from 'react'
import { AppHeader } from './components/layout/AppHeader'
import { AppShell } from './components/layout/AppShell'
import { Button } from './components/ui/Button'
import { Card } from './components/ui/Card'
import { CheckCircleIcon, ClockIcon, TodoIcon } from './components/ui/Icons'
import './App.css'

interface ColorTokenPreview {
  name: string
  variable: string
  hex: string
}

const COLOR_TOKENS: readonly ColorTokenPreview[] = [
  { name: 'Fondo', variable: '--color-bg', hex: '#0F172A' },
  { name: 'Superficie', variable: '--color-surface', hex: '#1E293B' },
  { name: 'Borde', variable: '--color-border', hex: '#334155' },
  { name: 'Acento', variable: '--color-accent', hex: '#8B5CF6' },
  { name: 'Primario', variable: '--color-primary', hex: '#7C3AED' },
  { name: 'Completado', variable: '--color-success', hex: '#10B981' },
  { name: 'Pendiente', variable: '--color-warning', hex: '#F59E0B' },
  { name: 'Alta / vencida', variable: '--color-danger', hex: '#EF4444' },
]

function App() {
  const [showTokens, setShowTokens] = useState(false)

  return (
    <AppShell
      header={<AppHeader />}
      top={
        <div className="foundation-intro">
          <h1>Sistema base de TodoApp</h1>
          <p className="foundation-intro__subtitle">
            Etapa 1.1 · Tokens de diseño, shell responsive y componentes UI base.
          </p>
        </div>
      }
      contentLabel="Base del sistema de diseño"
      footer={
        <div className="foundation-footer">
          <span>Etapa 1.1 · Layout responsive activo</span>
          <span>Siguiente: Etapa 1.2 (Dashboard)</span>
        </div>
      }
    >
      <div className="foundation-grid">
        <Card as="article" className="foundation-card">
          <div className="foundation-card__header">
            <TodoIcon />
            <h2 className="foundation-card__title">Shell responsive</h2>
          </div>
          <p className="foundation-card__text">
            Altura disponible en 100dvh, cabecera y pie fijos y área central preparada para
            scroll independiente sin desborde horizontal.
          </p>
        </Card>

        <Card as="article" className="foundation-card">
          <div className="foundation-card__header">
            <CheckCircleIcon />
            <h2 className="foundation-card__title">Tokens y accesibilidad</h2>
          </div>
          <p className="foundation-card__text">
            Paleta oscura consistente, contraste legible, foco visible por teclado y soporte
            para prefers-reduced-motion.
          </p>
        </Card>

        <Card as="article" className="foundation-card">
          <div className="foundation-card__header">
            <ClockIcon />
            <h2 className="foundation-card__title">UI reutilizable</h2>
          </div>
          <p className="foundation-card__text">
            Primitivas tipadas sin lógica de negocio (Button, Card, Icons y Layout) listas
            para componer las pantallas siguientes.
          </p>
        </Card>
      </div>

      <Card as="section" className="foundation-tokens" aria-labelledby="tokens-heading">
        <div className="foundation-tokens__header">
          <div>
            <h2 id="tokens-heading">Paleta de tokens</h2>
            <p className="foundation-card__text">
              Variables CSS definidas en src/styles/tokens.css según 04-UI-DESIGN.md.
            </p>
          </div>
          <Button
            variant="secondary"
            aria-expanded={showTokens}
            aria-controls="tokens-preview-list"
            onClick={() => setShowTokens((prev) => !prev)}
          >
            {showTokens ? 'Ocultar tokens' : 'Ver tokens'}
          </Button>
        </div>

        {showTokens ? (
          <ul id="tokens-preview-list" className="foundation-swatches">
            {COLOR_TOKENS.map((token) => (
              <li key={token.variable} className="foundation-swatch">
                <span
                  className="foundation-swatch__dot"
                  style={{ backgroundColor: `var(${token.variable})` }}
                  aria-hidden="true"
                />
                <div className="foundation-swatch__meta">
                  <span className="foundation-swatch__name">{token.name}</span>
                  <span className="foundation-swatch__value">{token.hex}</span>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </Card>
    </AppShell>
  )
}

export default App
