'use strict'
// All three scenes are drawn in the hero's 550 × 170 viewBox.
const themeScenes=(()=>{
 const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('')
 const shade=(id,a,b)=>'<linearGradient id="'+id+'" x2="0" y2="1"><stop stop-color="'+a+'"/><stop offset="1" stop-color="'+b+'"/></linearGradient>'
 const alpine=`
 <defs>
 ${shade('mistPeak','#b3aad9','#ebe9fb')}
 ${shade('darkPeak','#6365a0','#a4b9dc')}
 ${shade('pines','#625b94','#2a2955')}
 <linearGradient id="valley"><stop stop-color="white" stop-opacity="0"/><stop offset=".23" stop-color="white"/></linearGradient>
 <mask id="fadeRange"><rect width="550" height="170" fill="url(#valley)"/></mask>
 <path id="silverPine" d="M0 0l-3 10 1-1-4 10 3-2-5 11 7-2v5h2v-5l7 2-5-11 3 2-4-10 1 1z"/>
 </defs>
 <g mask="url(#fadeRange)">
 <rect width="550" height="170" fill="url(#mistPeak)"/>
 <circle cx="300" cy="52" r="34" fill="#fff7ed" opacity=".84"/>
 <path fill="#fff" opacity=".31" d="M88 50q37-11 67-8t54 5l74 6zm254-24q37-10 55-5l61 7z"/>
 <path fill="#a1a9d5" d="M0 99 99 42 128 56 160 43 201 79 236 61 263 81 315 58 340 78 378 53 409 77 550 25V170H0Z"/>
 <path fill="url(#darkPeak)" d="M0 21 48 42 79 33 125 77 153 69 222 122 294 111 393 70 405 57 422 61 466 19 484 40 506 27 550 60V170H0Z"/>
 <path fill="#dce4f8" d="M70 46 79 33 125 77 88 54 94 66ZM393 70 405 57 422 61 466 19 484 40 506 27 550 60 510 44 522 65 491 43 460 63 472 47 465 32 440 71 444 51 408 82 416 67Z"/>
 <path fill="#515689" opacity=".62" d="M99 66 153 69 222 122 155 89 189 115 124 95ZM465 32 422 92 372 111 440 71ZM506 42 507 82 470 96Z"/>
 <path fill="#8182b8" d="M0 69Q163 86 221 126Q356 159 550 70V170H0Z"/>
 <path fill="url(#pines)" d="M0 91Q109 77 239 145Q277 155 311 149Q443 120 550 131V170H0Z"/>
 ${repeat(127,i=>{
  const x=i*4.4,y=146-Math.abs(x-271)*.17+5*Math.sin(i/8),h=(14+(i*37)%35)*(.3+Math.abs(x-271)/244)
  return '<use href="#silverPine" fill="'+(i%3?'#353258':'#4d487d')+'" transform="translate('+x+' '+(y-h)+') scale('+h/28+')"/>'
 })}
 <path fill="#30294f" d="M0 94Q170 118 253 144Q315 153 550 92V170H0Z"/>
 <path fill="#c6c8fa" opacity=".72" d="M295 151q-26 5 4 8t7 11h-28q46-8 7-10t10-9"/>
 <g fill="none" stroke="white" opacity=".58">
 ${repeat(3,i=>'<path d="M45 '+(32+i*9)+'C190 '+(138+i*5)+' 340 '+(174+i*9)+' 550 '+(33+i*13)+'"/>')}
 </g></g>`
 const mono=`
 <defs>
 <radialGradient id="stone" cx=".29" cy=".2" r=".8"><stop stop-color="#fff"/><stop offset=".48" stop-color="#e5e4e1"/><stop offset=".85" stop-color="#aaa8a7"/><stop offset="1" stop-color="#706f70"/></radialGradient>
 <radialGradient id="coal" cx=".32" cy=".18" r=".9"><stop stop-color="#737373"/><stop offset=".48" stop-color="#242424"/><stop offset="1" stop-color="#040405"/></radialGradient>
 <radialGradient id="ground"><stop stop-color="#000" stop-opacity=".33"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
 </defs>
 <ellipse cx="334" cy="153" rx="213" ry="14" fill="url(#ground)"/>
 <circle fill="url(#stone)" cx="211" cy="110" r="42"/>
 <g transform="translate(365 83) rotate(-26)">
 ${repeat(48,i=>{
 const angle=i*Math.PI/24,l=Math.round(129+105*Math.sin(angle-1.5))
 return '<ellipse rx="76" ry="45" transform="rotate('+i*7.5+') translate(0 9)" stroke="rgb('+l+','+l+','+l+')" fill="none" stroke-width="10"/>'
 })}
 <circle r="33" fill="url(#stone)"/></g>
 <circle cx="483" cy="130" r="23" fill="url(#coal)"/>
 <circle cx="262" cy="38" r="11" fill="url(#coal)"/>`
 const astral=`
 <defs><radialGradient id="aura"><stop stop-color="#e1ffff"/><stop offset=".16" stop-color="#74eeff"/><stop offset=".45" stop-color="#4777f5" stop-opacity=".72"/><stop offset="1" stop-color="#3851f2" stop-opacity="0"/></radialGradient>
 ${shade('shard','#ffffff','#63dcff')}${shade('facet','#43c7ff','#473195')}</defs>
 ${repeat(73,i=>'<circle cx="'+(38+i*71%511)+'" cy="'+(i*i*3%170)+'" r="'+(.3+i%4*.27)+'" fill="#cfffff" opacity="'+(.35+(i%5)*.12)+'"/>')}
 <g transform="translate(335 85)">
 <circle r="126" fill="url(#aura)"/>
 <g fill="none" stroke="#85ecff"><circle r="77" opacity=".65"/><circle r="72" stroke-dasharray="1 5"/><circle r="62" stroke-dasharray="67 14 4 13"/><circle r="57" opacity=".4"/>
 <path d="M-275 0H-160L-145 -15H-76M76 15H145L160 0H220M-260 6H-156L-141 -9H-100M100 9H141L156 -6H220" opacity=".74"/>
 <ellipse rx="158" ry="34" transform="rotate(-14)" opacity=".54"/></g>
 ${repeat(8,i=>'<path transform="rotate('+i*45+')" d="M0-83 4-77 0-71 -4-77Z" fill="#d7faff"/>')}
 <path fill="url(#shard)" stroke="#c1fdff" d="M0-49 27-3 0 49 -27-3Z"/>
 <path fill="url(#facet)" d="M0-49 0 12 -27-3ZM0 12 27-3 0 49Z"/>
 <path fill="#424ca6" d="M0 12 -27-3 0 49Z"/>
 <path fill="white" d="M0-30 3-6 15-3 3 0 0 19 -3 0 -15-3 -3-6Z"/>
 </g>
 ${repeat(2,i=>'<g transform="translate('+(i?477:193)+' '+(i?52:118)+')"><circle r="27" fill="url(#aura)"/><path d="M0-12 3-3 11 0 3 3 0 12 -3 3 -11 0 -3-3Z" fill="white"/></g>')}`
 return {alpine,mono,astral}
})()
