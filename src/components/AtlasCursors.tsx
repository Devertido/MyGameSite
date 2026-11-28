import { useEffect } from 'react'
import './AtlasCursors.css'

export function AtlasCursors() {
  useEffect(() => {
    const root = document.documentElement
    const cursor = (name: string, hotspot: string, fallback: string) => `url("${import.meta.env.BASE_URL}cursors/${name}.png") ${hotspot}, ${fallback}`
    root.style.setProperty('--atlas-pointer', cursor('pointer', '9 2', 'default'))
    root.style.setProperty('--atlas-quill', cursor('quill', '10 39', 'text'))
    root.style.setProperty('--atlas-grab', cursor('grab', '25 13', 'grab'))
    root.style.setProperty('--atlas-grabbing', cursor('grabbing', '25 14', 'grabbing'))
    root.classList.add('atlas-cursors')
    function over(event: PointerEvent) {
      if (!(event.target instanceof Element)) return
      const button = event.target.closest('button, a, [role="button"]')
      if (button) {
        const label = `${button.getAttribute('aria-label') ?? ''} ${button.getAttribute('title') ?? ''} ${button.textContent ?? ''}`
        button.toggleAttribute('data-atlas-edit', /редактир|изменить.*карточ|edit\b/i.test(label))
      }
    }
    function down(event: PointerEvent) {
      if (event.button !== 0 || !(event.target instanceof Element)) return
      const mode = getComputedStyle(event.target).cursor
      if (mode.includes('grab') || event.target.closest('[draggable="true"]')) root.dataset.atlasDragging = 'true'
    }
    function release() { delete root.dataset.atlasDragging }
    document.addEventListener('pointerover', over)
    document.addEventListener('pointerdown', down, true)
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
    window.addEventListener('blur', release)
    return () => {
      root.classList.remove('atlas-cursors'); release()
      document.removeEventListener('pointerover', over)
      document.removeEventListener('pointerdown', down, true)
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', release)
      window.removeEventListener('blur', release)
    }
  }, [])
  return null
}
