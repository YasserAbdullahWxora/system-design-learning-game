import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@legacy/css/styles.css'
import './index.css'
import App from './app/App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
