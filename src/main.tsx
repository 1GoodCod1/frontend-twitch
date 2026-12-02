import React from 'react'
import ReactDOM from 'react-dom/client'
import './i18n'
import { hydrateAppearanceFromStorage } from './store/appearanceStore'
import App from './App.tsx'
import './index.css'

hydrateAppearanceFromStorage()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
