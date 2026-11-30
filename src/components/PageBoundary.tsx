import { Component, type ReactNode } from 'react'
import { t } from '../i18n'

/** A missing page chunk should leave navigation and saved data available. */
export class PageBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() { return { failed: true } }

  render() {
    if (!this.state.failed) return this.props.children
    return <section className="study-parchment atlas-loading-state" role="alert">
      <p>{t('Не удалось открыть страницу. Обновите Атлас и повторите попытку.')}</p>
      <button type="button" onClick={() => window.location.reload()}>{t('Обновить Атлас')}</button>
    </section>
  }
}
