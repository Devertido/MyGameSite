import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import SiteEntry from './SiteEntry.tsx'
import { AtlasCursors } from './components/AtlasCursors'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AtlasCursors />
    <SiteEntry />
  </StrictMode>,
)
