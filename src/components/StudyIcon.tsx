const paths = {
    map: 'm3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2ZM9 3v15m6-12v15',
    skills: 'M9 3h6v5H9ZM3 16h6v5H3Zm12 0h6v5h-6ZM12 8v5m-6 3v-3h12v3',
    pencil: 'm15 4 5 5M4 20l2-6L17 3a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3L10 18l-6 2Zm2-6 4 4M4 20l3-1',
    book: 'M12 5C8 2 4 3 2 4v15c4-2 7-1 10 1 3-2 6-3 10-1V4c-3-1-6-2-10 1Zm0 0v15',
    desk: 'M3 9h18v4H3zM5 13v8m14-8v8M5 4h14v5M3 21h4m10 0h4',
    home: 'm2 11 10-8 10 8M5 9v12h14V9M10 21v-7h4v7',
    library: 'M3 3h4v18H3zM9 3h4v18H9zM15 4l4-1 4 17-4 1zM3 7h4m2 0h4',
    castle: 'M3 21V9h5v12m8 0V9h5v12M8 21V6l4-4 4 4v15M1 21h22M3 5v4m5-4v4m8-4v4m5-4v4M11 21v-5h2v5',
    gear: 'm9 3 1-1h4l1 3 3 1 3-1 2 4-2 2v3l2 2-2 4-3-1-3 1-1 3h-4l-1-3-3-1-3 1-2-4 2-2v-3L1 9l2-4 3 1 3-1zM15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0',
    archive: 'M3 3h18v5H3zM5 8v13h14V8M9 12h6',
    folder: 'M3 6h7l2 2h9v12H3Z',
    folderPlus: 'M3 6h7l2 2h9v12H3ZM12 11v6m-3-3h6',
    hourglass: 'M6 3h12M6 21h12M7 3v4c0 3 3 3 5 5-2 2-5 2-5 5v4m10-18v4c0 3-3 3-5 5 2 2 5 2 5 5v4M8 18h8',
    person: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-3a8 8 0 0 1 16 0v3H4Z',
    card: 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 9h3v3H7ZM13 10h4m-4 4h4',
    splitRight: 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM12 4v16',
    splitDown: 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM3 12h18',
    calendar: 'M4 5h16v16H4zM8 2v6m8-6v6M4 10h16M8 14h2m4 0h2m-8 4h2m4 0h2',
    flag: 'M5 22V3m0 1c5-3 9 3 14 0v11c-5 3-9-3-14 0',
    scroll: 'M6 4a2 2 0 1 1 4 0v2H4V4a2 2 0 0 1 2-2h12v16m-12-12v12a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-1h-6v1a3 3 0 0 0 3 3M9 10h6m-6 4h6',
    tree: 'M12 22v-9m0 6-6-4m6 2 6-4M7 13a4 4 0 0 1-3-7 4 4 0 0 1 7-3 4 4 0 0 1 7 1 4 4 0 0 1 2 7 4 4 0 0 1-6 2 4 4 0 0 1-7 0Z',
    swords: 'm3 3 7 2 10 14-2 2L4 7 3 3Zm18 0-7 2-3 4m-3 3-4 6 2 2 5-5M2 17l5 5m10-5 5 5M2 22l3-3m14 0 3 3',
    spark: 'm12 2 2.7 7.3L22 12l-7.3 2.7L12 22l-2.7-7.3L2 12l7.3-2.7L12 2Zm7 1v3m-1.5-1.5h3',
    temple: 'm2 8 10-6 10 6H2Zm2 13h16M5 10v8m5-8v8m4-8v8m5-8v8M3 18h18v3H3z',
    paw: 'M8 15c2-5 6-5 8 0 1 1 3 2 2 5-1 2-4 0-6 0s-5 2-6 0c-1-3 1-4 2-5ZM6 8c0 2-1 3-2 2S2 6 3 5s3 1 3 3Zm5-3c0 2-1 4-2 3S7 3 8 2s3 1 3 3Zm7 3c0 2 1 3 2 2s2-4 1-5-3 1-3 3Zm-5-3c0 2 1 4 2 3s2-5 1-6-3 1-3 3Z',
    gem: 'm6 3 12 0 4 6-10 13L2 9l4-6Zm-4 6h20M6 3l6 19L18 3M8 9l4-6 4 6',
    pin: 'M19 9c0 5-7 13-7 13S5 14 5 9a7 7 0 1 1 14 0Zm-4 0a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z',
    search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 7 7',
    chevron: 'm7 9 5 5 5-5',
    compass: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-6-4-3 5-5 3 3-5 5-3ZM12 2v3m10 7h-3M12 22v-3M2 12h3',
} as const

export type StudyIconName = keyof typeof paths

export function StudyIcon({ name, viewBox = '0 0 24 24' }: { name: StudyIconName; viewBox?: string }) {
  return <svg viewBox={viewBox} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}
