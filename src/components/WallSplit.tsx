import { useRef } from 'react'
import type { splitBounds } from '../domain/wall'
import { t } from '../i18n'

type DividerProps = ReturnType<typeof splitBounds> & { onMove: (x: number) => void }

export function WallSplit({ min, max, position, onMove }: DividerProps) {
  const drag = useRef<{ id: number; offset: number } | null>(null)
  function move(x: number) {
    onMove(Math.max(min, Math.min(max, x)))
  }
  const middle = (min + max) / 2

  return <div className="wall-split" role="separator" tabIndex={0} style={{ left: position }}
    aria-label={t('Ширина левой части стены')} aria-orientation="vertical"
    aria-controls="wall-left wall-right" aria-valuemin={min} aria-valuemax={max} aria-valuenow={position}
    title={t('Перетащите перегородку. Двойной щелчок разделит стену поровну.')}
    onPointerDown={event => {
      if (event.button !== 0 || drag.current) return
      event.preventDefault()
      event.currentTarget.focus({ preventScroll: true })
      event.currentTarget.setPointerCapture(event.pointerId)
      drag.current = { id: event.pointerId, offset: event.clientX - position }
    }}
    onPointerMove={event => {
      if (drag.current?.id === event.pointerId) move(event.clientX - drag.current.offset)
    }}
    onPointerUp={event => {
      if (drag.current?.id !== event.pointerId) return
      move(event.clientX - drag.current.offset)
      drag.current = null
    }}
    onLostPointerCapture={event => { if (drag.current?.id === event.pointerId) drag.current = null }}
    onPointerCancel={event => { if (drag.current?.id === event.pointerId) drag.current = null }}
    onDoubleClick={() => move(middle)}
    onKeyDown={event => {
      const step = event.shiftKey ? 80 : 10
      switch (event.key) {
        case 'ArrowLeft': move(position - step); break
        case 'ArrowRight': move(position + step); break
        case 'Home': move(min); break
        case 'End': move(max); break
        case 'Enter': move(middle); break
        default: return
      }
      event.preventDefault()
    }}>
    <span aria-hidden="true" />
  </div>
}
