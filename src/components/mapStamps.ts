import { stampById, type MapAsset } from '../domain/mapCatalog.ts'
import { shape, type Context, type Ink } from './mapArt.ts'
import { drawBuilding } from './mapBuildings.ts'

export async function loadAssets(assets: MapAsset[] = []) {
  const images = new Map<string, ImageBitmap>()
  for (const { id, src } of assets) {
    try {
      const bytes = Uint8Array.from(atob(src.slice(src.indexOf(',') + 1)), c => c.charCodeAt(0))
      images.set(id, await createImageBitmap(new Blob([bytes], { type: src.slice(5, src.indexOf(';')) })))
    } catch {
      images.forEach(image => image.close())
      throw new Error('Не удалось открыть изображение карты.')
    }
  }
  return images
}

// A miniature is a collection of ink paths in a 100 × 100 local frame.
// The same motifs are composed into larger scenes in each category.
export function drawStamp(ctx: Context, ink: Ink, id: string, image?: ImageBitmap) {
  if (image?.width) {
    const k = 98 / Math.max(image.width, image.height)
    ctx.drawImage(image, -image.width * k / 2, -image.height * k / 2, image.width * k, image.height * k)
    return
  }
  const entry = stampById.get(id)
  if (!entry) return
  const { group, index: n } = entry
  const { outline: dark, sun, stone, snow, slate, spire, glint, pine, needles, evergreen, tile, roof, tileShade, water, river, sand } = ink
  const p = (path: string, fill = '', stroke = dark, weight = 2) => shape(ctx, path, fill, stroke, weight)
  function oval(x: number, y: number, a: number, b: number, fill: string, stroke = dark) {
    ctx.beginPath()
    ctx.ellipse(x, y, a, b, 0, 0, Math.PI * 2)
    ctx.fillStyle = fill
    ctx.fill()
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.8; ctx.stroke() }
  }
  function at(x: number, y: number, s: number, render: () => void, rotate = 0) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(s, s)
    if (rotate) ctx.rotate(rotate)
    render()
    ctx.restore()
  }
  function waves() {
    p('M-43 24q7-6 14 0t14 0 14 0 14 0 14 0 14 0M-32 32q8-6 16 0t16 0 16 0 16 0M-14 40q7-6 14 0t14 0', '', river, 4)
    p('M-33 25l10 1m21 6h13m7-7h12', '', snow)
  }
  function tree(type = n) {
    p('M-6 37L-2 9 -19-8 -15-9 0 1 9-20 13-17 4 5 6 37Z', tileShade)
    p('M0 32V12', '', stone, 2.5)
    if (type === 0 || type === 2) {
      const fir = () => {
        p('M0-26L-19 5 -11 2 -27 22 -7 17 0 21 29 16 12 1 19 6Z', evergreen)
        p('M0-20L-13 1 -5-3 -19 15 0 9 6 11 1 2 9 3Z', pine, '')
        p('M-1-16L-9-1M-6 1L-13 10', '', needles, 3)
      }
      if (type === 0) { at(0, 8, 1.1, fir); at(0, -10, .91, fir); at(0, -23, .7, fir) }
      else { at(-9, -8, .77, fir); at(9, -12, .9, fir); at(0, -25, .65, fir) }
    } else if (type === 4) {
      p('M-9 36Q8 6 0-16Q17 6 2 36Z', stone)
      for (const a of [-2.2,-1.4,-.6,.45,1.5,2.35]) at(2, -12, .93, () => {
        p('M0 0Q10-34 32-22L17-16 21-13 7-9Z', pine)
        p('M4-5L18-19', '', needles)
      }, a)
    } else if (type === 8) {
      p('M0 20L-4-21 4-38M-3-14L-20-25 -23-38M-1 10L24-10 28-28M15-4V-17M-12-3L-28-4 -37-13', '', dark, 4)
    } else if (type === 7) {
      p('M0-44Q28 22 0 28Q-26 21 0-44Z', evergreen)
      p('M-1-29Q-15 8-5 19', '', needles, 4)
    } else {
      if (type === 6) p('M-19 37Q-7 8-11-16H11Q7 13 19 37L5 34-3 39Z', tileShade)
      if (type === 3) { p('M0 34V-9', '', snow, 6); p('M-3 24H1M0 17H3M-3 10H1') }
      if (type === 5) for (let x = -27; x < 32; x += 9) at(x, -5, 1, () => p('M-9-5Q-9 16-4 35Q6 21 5-4Z', pine))
      const s = type === 6 ? .62 : type === 3 ? .8 : 1
      for (const [x,y,r] of [[-18,-6,17],[16,-9,19],[0,-22,19],[0,-3,16]]) {
        oval(x * s, y - (type === 6 ? 10 : 0), r * s, r * s, evergreen)
        oval(x * s - 3, y - (type === 6 ? 14 : 4), r * s * .8, r * s * .75, type === 3 ? needles : pine, '')
      }
      p('M-26-9l6-3M-10-26l6-5M10-15l6-4M-9 0l8-4', '', needles, 4)
      if (type === 9) for (const [x,y] of [[-19,-11],[5,-24],[14,-3],[-4,1],[23,-15]]) oval(x,y,4,4,tile)
    }
  }
  function peak(type = n) {
    p('M-45 28L-24 1 -17-3 -3-37 5-28 16-6 23-3 43 28 12 24 1 31-13 25Z', stone)
    p('M-3-35L2-2 14 11 12 0 40 27 12 22 2 29-7 23 0 16-9 17Z', slate, '')
    p('M-30 20L-14-1 -19 13 -8 1M10 4L21 15 19 10M-34 25L-24 22')
    if (type !== 1 && type !== 2 && type !== 6) p('M-20 1L-4-38 5-29 17-4 4-10 6-1 -3-13 -9 1-10-8Z', snow)
    if (type === 1) {
      p('M-14-17L-11-31 8-31 17-14 8-16 19 6 4-1 1 25 -5-5 -16 8 -10-19Z', tile, roof, 3)
      oval(-1,-32,10,3,sand)
      for (const x of [-10,2,14]) oval(x,-41,6,4,slate)
    }
    if (type === 6) {
      p('M-23 27Q-20-7-4-7Q13-6 20 25Z', sun)
      p('M-17 28Q-14 0-3 0Q9 1 14 26Z', dark)
    }
  }
  function hill() {
    p('M-39 23Q-10-27 15 3L40 27Z', pine)
    p('M-32 20Q-13-9 3 0Q-14 5-18 21Z', needles, '')
  }
  function rock() {
    p('M-38 25L-21-18 15-18 29-4 38 26Z', stone)
    p('M-20-17L15-17 26-5 -8-4Z', sun)
    p('M-8-4L-12 25M12-4L19 26M20-4L31 23', '', slate, 4)
  }
  function mast() {
    p('M0 2V-32L22-24 0-16', roof)
    p('M0-31V1', '', dark, 3)
  }
  function tower() {
    p('M-16 30L-13-19H13L16 30Z', sun)
    p('M3-17L12-16 15 29H5Z', slate, '')
    p('M-17-13L0-41 17-13Z', spire)
    p('M-11-17L0-34 -4-17Z', glint, '')
    p('M-6-4V3M6-4V3M-16 8H16M-4 29V20Q0 13 4 20V29', dark)
  }
  function house() {
    p('M-25-5V22L-7 29 26 21V-5L-7-23Z', sun)
    p('M-7-6V29L26 21V-9Z', stone)
    p('M-32-2L-16-26 12-30 32-7 -4 0 -15-17 -25-2Z', roof)
    p('M-12-23L12-27 21-16 -6-12Z', tile, '')
    p('M-18 24V9H-11V26M2 6V12M16 3V9', '', dark, 4)
  }
  function tent() {
    p('M-30 23L-5-24 30 21 3 27Z', sand)
    p('M-5-21L6 25 -8 26 -6 7-14 25 -23 23Z', roof)
    p('M-6-19L-10-32M-6-22L1-34')
  }
  function boat() {
    p('M-39 4Q-1 13 38 2L24 21 -20 23Z', tileShade)
    p('M-31 10L22 12', '', sand, 3)
    p('M0 10V-40M-4-38L-29-5 -4-1Z', snow)
    p('M4-35Q28-21 31-5L4 0Z', roof)
  }
  function columns() {
    for (const x of [-24,-8,8,24]) at(x,0,1,()=>p('M-7 23L-4 15V-15H-7V-21H7V-15H4V15L7 23Z', sun))
    p('M-36 22H36V29H-36Z', stone)
  }
  function wheel() {
    oval(0,0,25,25,stone)
    oval(0,0,19,19,slate)
    p('M0-23V23M-23 0H23M-16-16L16 16M16-16L-16 16', '', sun, 4)
    oval(0,0,6,6,tileShade)
  }
  const castle = () => drawBuilding(ctx, 'castle', ink)
  const town = () => drawBuilding(ctx, 'city', ink)
  const pineTree = () => tree(0)
  const oak = () => tree(1)
  const palm = () => tree(4)
  const ruins = () => drawBuilding(ctx, 'ruins', ink)
  if (group !== 'sea') oval(0,31,group === 'tree' ? 24 : 44,7,'#34281957','')

  if (group === 'tree') tree()
  if (group === 'grove') {
    for (const [x,y] of [[-14,-18],[14,-16],[-26,0],[0,0],[26,0],[-14,18],[14,17]]) {
      at(x, n === 7 ? x / 3 : y, .55, () => tree(n))
    }
    if (n === 5) waves()
  }
  if (group === 'peak') {
    if ([0,1,2,6].includes(n)) peak()
    if (n === 3 || n === 7) {
      at(4,-16,.94,hill)
      at(-17,5,.76,hill)
      at(19,12,.71,hill)
      if (n === 7) {
        p('M-44 20Q-22-16-2 10Q20-12 44 18L35 32H-37Z', sand)
        p('M-39 17Q-19 3-6 20M-12 27Q17 4 36 13', '', stone, 4)
      }
    }
    if (n === 4) { at(-22,1,.63,peak); at(21,3,.65,peak); p('M-12 37Q11 20 2 11T6-7', '', roof, 4) }
    if (n === 5 || n === 9) {
      for (const [x,y,s] of [[-25,1,.78],[22,9,.87],[0,-5,1]]) at(x,y,s,()=>{
        p('M-11 28L-18-20 0-40 15-17 8 36Z', n === 5 ? glint : pine)
        p('M-18-20L0-40 15-17 0-9Z', snow)
        p('M-16-19L0-9 -2 31-10 27Z', n === 5 ? snow : water, '')
      })
    }
    if (n === 8) { at(0,-8,1.05,rock); at(0,13,1.15,rock) }
  }
  if (group === 'town' || group === 'keep' || group === 'hamlet') {
    const scenes = {
      town: [castle, boat, tower, mast, peak, tower, oak, palm, rock, hill],
      keep: [tower, tower, mast, rock, tower, boat, tower, pineTree, peak, tower],
      hamlet: [oak, house, pineTree, boat, peak, tent, hill, tower, palm, boat],
    }
    const motif = scenes[group][n]
    const port = motif === boat || (group === 'town' && (n === 7 || n === 9))
    if (motif !== boat && !(group === 'keep' && n === 6)) {
      if (n % 2 === 0 || n === 1) at(-21,-12,.57,motif)
      at(n % 3 === 0 ? 0 : 20,-12,.65,motif)
    }
    if (group === 'town') {
      if (n === 2 || n === 8) at(0,-5,1,tower)
      at(-10,10,.67,town)
      if (n !== 1) at(21,17,.47,n === 5 ? castle : house)
      if (n === 0 || n === 3) at(-4,-27,.64,mast)
    } else if (group === 'keep') {
      p('M-40 24V1H40V24Z', stone)
      for (let x=-36; x<40; x+=12) at(x,0,1,()=>p('M-4 3V-5H4V3', sun))
      if (n === 6) {
        p('M-22 19V-17H22V19Z', sun)
        p('M-24-16A24 24 0 0 1 24-16Z', tile)
        p('M0-40V-47M-16-11V4M-8-11V4M8-11V4M16-11V4', '', dark, 2.8)
        p('M-8 20V10Q0-3 8 10V20Z', tileShade)
      } else if (n === 9) {
        p('M-20 23V-9H20V23Z', stone)
        p('M-12 25V12Q0-10 12 12V25Z', tileShade)
        p('M-9 12H9M-8 10V19M0 5V19M8 10V19', '', sun, 2)
      } else at(0, n === 0 ? -1 : 10, n === 0 ? .94 : .64, castle)
      if ([1,4,6,9].includes(n)) for (const x of [-31,31]) at(x,n === 4 ? 11 : 1,n === 4 ? .52 : .83,tower)
      if (n === 3 || n === 8) at(-16,25,.5,rock)
    } else {
      at(-14,11,.82,n === 5 ? tent : house)
      if (n !== 0) at(19,16,.66,n === 5 ? tent : n === 6 ? oak : house)
      if (n === 6) for (const x of [2,20]) at(x,22,.67,()=>{
        p('M-12 9Q-13-15 0-16Q13-15 12 9Z',sand)
        p('M-10-3H10M-11 3H11M0 5V9')
      })
      if (n === 9) at(23,6,.53,tower)
    }
    if (port) {
      waves()
      if (motif === boat) at(24,22,.52,boat)
    }
  }
  if (group === 'house') {
    if (n === 0) {
      at(0,5,1,tower)
      for (let j=0;j<4;j++) at(0,-8,1,()=>p('M0 0L-28-19 -20-29 -6-9Z',sand),j*Math.PI/2)
      oval(0,-8,5,5,tileShade)
    }
    if (n === 1) {
      p('M-17 28L-10-23H10L17 28Z',snow)
      p('M-11-9H11V1H-11ZM-14 11H14V21H-14Z',roof)
      p('M-13-22V-33H13V-22Z',sand)
      p('M-16-33L0-44 16-33Z',spire)
      p('M-37-35L-20-29 -37-22M37-35L20-29 37-22','',sand,4)
      waves()
    }
    if (n === 2) { peak(6); p('M-24 30V0H19V30M-28 1H24M-14 37L-6 14M9 37L4 14','',tileShade,5) }
    if (n >= 3 && n !== 8) {
      if (n === 4 || n === 9) at(-22,-6,.84,pineTree)
      if (n === 6) { p('M4-6V-31H17V1Z',slate); oval(18,-36,8,6,glint) }
      at(n === 7 ? -12 : 3,6,.92,house)
      if (n === 3) { p('M30 29V-15H10M29-7H43V8H28Z',sand); oval(35,0,4,3,tile) }
      if (n === 4) for (const x of [-31,-20,-9]) oval(x,24,6,6,stone)
      if (n === 5) for (const x of [-24,-9,6,21]) at(x,0,1,()=>p('M-8-16H8L10 2Q0 14-8 2Z',x>0 ? sand : snow))
      if (n === 6) p('M-37 14H-8L-19 21 -13 31H-31L-26 21Z',slate)
      if (n === 7) { at(21,14,.83,wheel); waves() }
    }
    if (n === 8) { columns(); p('M-32-16A32 27 0 0 1 32-16Z',spire); p('M-8-18L30-40 37-29 0-10Z',sand) }
  }
  if (group === 'temple') {
    if (n <= 2) {
      if (n === 2) at(-20,8,.76,house)
      if (n === 1) for (const x of [-23,23]) at(x,5,.78,tower)
      at(n===2 ? 12 : 0,1,1,tower)
      at(n===2 ? 12 : 0,0,1,()=>p('M0-45V-28M-7-37H7','',tileShade,3))
    }
    if (n === 3 || n === 8) for (let y=21;y>=-22;y-=14) at(0,y,.85+y/80,()=>{
      p('M-28 9V-4H28V9Z',stone)
      p(n===3?'M-38-12Q-28-2 0-24Q30-2 38-12L28-2H-28Z':'M-34 1L-28-10H28L34 1Z', n===3?roof:sand)
    })
    if (n === 4 || n === 6) {
      if (n===6) oval(0,-25,19,19,tile)
      columns()
      p('M-38-21L0-40 38-21Z',sun)
      oval(0,-28,4,4,n===6?roof:spire)
    }
    if (n===5) { p('M-46 21L3-38 47 24 5 35Z',sand); p('M3-37L46 24 5 35Z',stone); p('M-11-19L3-38 17-19Z',snow) }
    if (n===7) for (let j=0;j<9;j++) at(34*Math.cos(j*.7),24*Math.sin(j*.7),.65,()=>p('M-9 14L-7-21 7-23 9 14Z',slate))
    if (n===9) { at(0,24,.53,rock); p('M-12 21L-7-28 0-44 8-28 12 21Z',sun); p('M0-44L8-28 12 21H0Z',slate) }
  }
  if (group === 'relic') {
    if (n===0) { at(-8,-9,.8,tower); at(0,4,1,ruins) }
    if (n===1) { at(-16,-7,.76,hill); at(16,7,.81,hill); p('M12 21V13H24V21Z',dark) }
    if (n===2 || n===6) {
      oval(0,-3,30,39,stone)
      oval(0,-1,20,28,n===6 ? river : slate)
      if (n===6) { oval(0,0,13,22,water); oval(0,0,5,13,snow) }
      p('M-37 30H37V39H-37Z',slate)
    }
    if (n===3) p('M-33 26L-29-17H-14L-11 26ZM10 26L16-19H29L34 26ZM-40-16L-35-29 32-34 39-17Z',stone)
    if (n===4) for (const x of [-22,0,22]) at(x,x===0?-9:10,.9,()=>p('M-6 23V-1H-16V-10H-6V-23H6V-10H16V-1H6V23Z',slate))
    if (n===5 || n===8) {
      at(0,19,.74,rock)
      if(n===5) { p('M-14 12L-11-23H12L19 12Z',slate); oval(0,-30,11,13,stone) }
      else { p('M-25 4H25V-4H-25Z',sun); p('M-10-5Q-17-14 1-36Q0-22 14-15L9-5Z',tile) }
    }
    if (n===7) columns()
    if (n===9) { at(0,-5,.95,ruins); waves() }
  }
  if (group === 'sea') {
    if (n===0) boat()
    if (n===1) { at(16,-14,.59,boat); at(-20,-2,.63,boat); at(16,11,.68,boat) }
    if (n===2) { p('M-42 3H41L29 21H-25Z',tileShade); p('M-26-15L19 32M-7-15L38 32','',stone,4) }
    if (n===3) at(-6,7,.93,boat,-.52)
    if (n===4) { at(-20,0,.56,rock); at(14,-5,.65,peak) }
    if (n===5) for (let j=0;j<3;j++) at(0,0,1,()=>p('M-3 1Q-39-1-18-35Q-24-9 3-7Z',water,river),j*2.09)
    if (n===6) { oval(0,14,40,14,sand); at(0,-10,.75,palm) }
    if (n===7) { rock(); p('M-20-17H11L24 24H-15Z',water); p('M-13-15L-9 20M0-12L7 16','',snow,3) }
    if (n===8) { p('M-39 17L-22-5 -17-34 0-19 15-26 37 18Z',snow); p('M-16-33L-9 18 5 18 0-19Z',glint) }
    if (n===9) { oval(0,15,36,14,water); p('M0 10Q-24-39-34-13M0 11Q28-37 34-9M0 7V-30','',river,4) }
    waves()
  }
}
