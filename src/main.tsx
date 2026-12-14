import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import Atlas from './Atlas'
import { archiveWorkspaceHash, isArchiveRoute } from './domain/atlasRoute'

const initialUrl = new URL(window.location.href)
if (initialUrl.searchParams.has('archive')) {
  initialUrl.searchParams.delete('archive')
  if (initialUrl.hash !== archiveWorkspaceHash && !isArchiveRoute(initialUrl.hash)) initialUrl.hash = 'cabinet'
  window.history.replaceState(window.history.state, '', initialUrl)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Atlas />
  </StrictMode>,
)
