import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './app'
import { ErrorBoundary } from './components/ErrorBoundary'
import { installPreloadErrorHandler } from './domain/preload'
import './styles/base.css'
import './styles/variants-1.css'
import './styles/variants-2.css'
import './styles/night.css'
import './styles/final.css'
import './styles/uchens.css'

installPreloadErrorHandler()

const container = document.getElementById('root')
if (!container) throw new Error('Нет корневого узла #root')

createRoot(container).render(
  <StrictMode>
    <ErrorBoundary title="Хэндбук не открылся">
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
