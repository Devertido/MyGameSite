export function StudyIcon({ name }: { name: 'book' | 'desk' | 'home' | 'library' | 'castle' | 'gear' | 'archive' | 'pencil' }) {
  const paths = {
    pencil: 'm15 4 5 5M4 20l2-6L17 3a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3L10 18l-6 2Zm2-6 4 4M4 20l3-1',
    book: 'M12 5C8 2 4 3 2 4v15c4-2 7-1 10 1 3-2 6-3 10-1V4c-3-1-6-2-10 1Zm0 0v15',
    desk: 'M3 9h18v4H3zM5 13v8m14-8v8M5 4h14v5M3 21h4m10 0h4',
    home: 'm2 11 10-8 10 8M5 9v12h14V9M10 21v-7h4v7',
    library: 'M3 3h4v18H3zM9 3h4v18H9zM15 4l4-1 4 17-4 1zM3 7h4m2 0h4',
    castle: 'M3 21V9h5v12m8 0V9h5v12M8 21V6l4-4 4 4v15M1 21h22M3 5v4m5-4v4m8-4v4m5-4v4M11 21v-5h2v5',
    gear: 'm9 3 1-1h4l1 3 3 1 3-1 2 4-2 2v3l2 2-2 4-3-1-3 1-1 3h-4l-1-3-3-1-3 1-2-4 2-2v-3L1 9l2-4 3 1 3-1zM15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0',
    archive: 'M3 3h18v5H3zM5 8v13h14V8M9 12h6',
  }
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}
