// Avatar, markers, and wheel resolve the same version of a reaction locally.
// A friendly filter never allows untrusted text into a marker or its SVG.
export const reactions=['wave','laugh','flip','moon','dance','salute','heart','panic'];
export const names={wave:'Hey there',laugh:'Cackling',flip:'The bird',moon:'Full moon',dance:'Disco fever',salute:'Respect',heart:'Love ya',panic:'Nope nope'};
let friendly=()=>false;
export function filterEmotes(read){friendly=typeof read==='function'?read:()=>false}
export function shownEmote(key){
  if(typeof key!=='string'||!Object.hasOwn(names,key))return '';
  if((key==='flip'||key==='moon')&&friendly())return key==='moon'?'dance':'wave';
  return key;
}
export function activeEmote(p,age){
  if(!p||!(p.hp>0)||!p.emote||p.vault||!Number.isFinite(p.emoteAt))return '';
  return age>=p.emoteAt&&age<p.emoteAt+2.8?shownEmote(p.emote):'';
}

// Reserve the same rectangle when finding space for a teammate marker.
export function replayBounds(width,height,scoped){
  const compact=scoped||height<530||width<765;
  const w=compact?94:Math.min(160,Math.round(height*.179)),h=compact?42:Math.round(w*1.16);
  return {compact,w,h,left:width-w-Math.round(width*.034),top:Math.round(height*.47-h*.42)};
}

// Small inline vector stickers stay legible even on systems with no emoji font.
const face='<circle cx="24" cy="24" r="19.5" fill="#ffb02d"/><circle cx="24" cy="22" r="17.7" fill="#ffcf4f" stroke="none"/>';
const hand='#fed051', shine='#fff1be', ink='#382016';
const drawings={
  wave:'<g transform="rotate(-23 24 24)" fill="'+hand+'"><path d="M12 25V11a3 3 0 0 1 6 0v11V7a3 3 0 0 1 6 0v15V8a3 3 0 0 1 6 0v15-10a3 3 0 0 1 6 0v16q0 13-13 13-8 0-13-8l-5-9c-2-4 2-6 5-3l5 6"/><path d="M14 28q4 2 5 7M22 27q5-3 9-2" fill="none" stroke="#c4781c"/></g><path d="M3 16q0-6 5-9m29 0q7 4 7 12m-3-1q-1-5-5-7" fill="none" stroke="#78dff3" stroke-width="2.7"/>',
  laugh:'<g transform="rotate(-10 24 24)">'+face+'<path d="m12 15 7 4-8 2m25-6-7 4 8 2" stroke-width="3.1"/><path d="M11 25q13 4 26 0-1 13-13 13T11 25Z" fill="'+ink+'"/><path d="M14 27q10 3 20 0l-2 4-16 0z" stroke="none" fill="#fff"/><path d="M18 36q6-6 12 0-6 3-12 0" stroke="none" fill="#ff7964"/></g><path d="M8 24q-8 7-5 10t7-1q2-3-2-9ZM39 18q8 4 7 8t-6 3q-3-1-1-11Z" fill="#66dfff" stroke="#19698c"/>',
  flip:'<path d="M13 40v-5q-5-6-5-13c0-5 7-6 8-1 0-4 5-5 6-3V6c0-5 7-5 7 0v12c4-3 7-1 7 4 5-1 6 6 3 11l-5 6v3H13Z" fill="'+hand+'"/><path d="M16 21v6q0 5 6 2V18m0 11q4 3 7-1V18m0 10q4 0 6-3M12 26q-2 4 4 6" fill="none" stroke="#9e571e"/><path d="M4 11 1 6m10 3 3-5m24 9 5-4" stroke="#ff7957" stroke-width="3"/><path d="M24 7V6" stroke="'+shine+'" stroke-width="2.6"/>',
  moon:'<path d="M23 12C2 4-3 28 10 36c9 6 10 5 14 9 4-5 15-6 18-14 7-16-7-25-19-19Z" fill="#ff9666"/><path d="M24 14C35 8 44 15 42 25c-2 9-13 13-18 18 4-8-4-9 0-29Z" fill="#ff7253" stroke="none"/><path d="M23 14q7 10 2 19" stroke="#c23c33"/><path d="M23 12Q17 1 7 4q3 11 16 8Zm2 1Q36 12 35 2 24 3 25 13Z" fill="#8fd169"/><path d="M8 23q0-5 4-6" stroke="#ffdec0" stroke-width="3"/>',
  dance:'<g fill="#67e0dd" stroke="#124846"><path d="M14 30V10l24-6v25h-5V14l-14 3v17z"/><ellipse cx="11" cy="34" rx="8" ry="6" transform="rotate(-25 11 34)"/><ellipse cx="30" cy="29" rx="8" ry="6" transform="rotate(-25 30 29)"/></g><path d="m6 4 1 4 4 1-4 2-1 5-2-5-4-2 4-1Zm33 28 2 5 6 1-6 2-2 6-2-6-5-2 5-1Z" stroke="none" fill="#ffcc4b"/>',
  salute:face+'<path d="M12 29h13m-9-9h0m13 0h0" stroke-width="3.5"/><path d="M41 12q-2-4-12-2L16 13q-4 4 2 5l13-2 6 7q4 6 10-1Z" fill="'+hand+'"/><path d="m28 14 9-1" stroke="#ce8128"/>',
  heart:'<path d="M24 42 8 28C-7 13 12-2 24 11 35-2 54 13 40 28Z" fill="#ff5b79"/><path d="M9 17q0-5 6-6" stroke="#fff2dd" stroke-width="4"/><path d="m38 2 1 5 5 1-5 2-1 5-2-5-5-2 5-1Z" fill="#fce3a9" stroke="none"/>',
  panic:face+'<path d="M6 20C8 0 37-2 42 20q-19-7-36 0" stroke="none" fill="#72cadf"/><g fill="#fff"><ellipse cx="15" cy="19" rx="5" ry="7"/><ellipse cx="32" cy="19" rx="5" ry="7"/></g><ellipse cx="24" cy="32" rx="5" ry="8" fill="'+ink+'"/><path d="M8 42Q-2 29 4 25q4-2 7 4l5 11ZM40 42q10-13 4-17-4-2-7 4l-5 11Z" fill="'+hand+'"/>'
};
export function sticker(key){
  return Object.hasOwn(drawings,key)?'<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="'+ink+'" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">'+drawings[key]+'</svg>':'';
}
