import { useEffect, useRef, useState } from 'react'

const landscapes = ['world-portal', 'constellation']
const storageKey = 'arena-atlas:cabinet-landscape:v1'

export function CabinetLivingBook() {
  const [page, setPage] = useState(() => {
    try { return Math.max(0, landscapes.indexOf(localStorage.getItem(storageKey) ?? 'world-portal')) }
    catch { return 0 }
  })
  const [turning, setTurning] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    const change = (event: Event) => { const index = landscapes.indexOf((event as CustomEvent<string>).detail); if (index >= 0) { clearTimeout(timer.current); setTurning(false); setPage(index) } }
    window.addEventListener('atlas-landscape', change)
    return () => window.removeEventListener('atlas-landscape', change)
  }, [])
  const scene = `${import.meta.env.BASE_URL}backgrounds/${landscapes[page]}.png`
  function turnPage() {
    if (turning) return
    setTurning(true)
    timer.current = setTimeout(() => {
      const next = (page + 1) % landscapes.length
      setPage(next)
      try { localStorage.setItem(storageKey, landscapes[next]) } catch { /* View remains usable without browser storage. */ }
      timer.current = setTimeout(() => setTurning(false), 450)
    }, 450)
  }
  return <svg className="cabinet-living-scene" viewBox="0 0 1672 941" preserveAspectRatio="xMidYMid slice" aria-label="Книга пейзажей и окно">
    <defs>
      <clipPath id="cabinet-window-scene"><path d="M1045 500V260Q1045 110 1205 110Q1365 110 1365 260V500Z" /></clipPath>
      <clipPath id="cabinet-illustration"><path d="M1145 484L1194 402Q1236 385 1273 398L1239 491Q1190 478 1145 484Z" /></clipPath>
    </defs>
    <image href={scene} x="1035" y="105" width="345" height="405" preserveAspectRatio="xMidYMid slice" clipPath="url(#cabinet-window-scene)" />
    <image href={`${import.meta.env.BASE_URL}backgrounds/cabinet-room-wide.png`} width="1672" height="941" />
    <image href={scene} x="1130" y="388" width="155" height="110" preserveAspectRatio="xMidYMid slice" clipPath="url(#cabinet-illustration)" />
    <g key={turning ? 'turn' : 'rest'} className={turning ? 'cabinet-turning-page' : 'cabinet-resting-page'}>
      <path d="M1244 500L1280 389Q1333 375 1395 386L1369 504Q1305 490 1244 500Z" fill="#e8d3a8" stroke="#bda170" strokeWidth="2" />
      <path d="M1260 482L1289 405Q1330 395 1377 400L1357 485Q1310 478 1260 482Z" fill="none" stroke="#c0a376" />
      <path d="M1292 441L1312 414L1322 427L1339 406L1355 444ZM1276 461Q1320 449 1360 463" fill="none" stroke="#977d54" strokeWidth="2" opacity=".65" />
    </g>
    <path className="cabinet-book-hit" d="M1125 499L1181 386L1407 376L1378 518Z" role="button" tabIndex={0} aria-label="Перелистнуть книгу и сменить вид за окном" aria-disabled={turning} onClick={turnPage} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); turnPage() } }}>
      <title>Перелистнуть книгу — сменить пейзаж за окном</title>
    </path>
  </svg>
}
