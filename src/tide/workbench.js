import {parts,quote} from 'tide/attachments.js';
import {damageText} from 'tide/power-readout.js';
import {guns,stats} from 'tide/shared.js';

const icons={
  arc:'<path d="M3 20a13 13 0 0 1 26 0M10 23l6-8 6 8M16 7V2" stroke="#ffda74"/>',
  prism:'<circle cx="16" cy="16" r="13"/><path d="M16 9 9 21H23ZM3 16h4m18 0h4" stroke="#70ffe1"/>',
  surge:'<path d="M9 4h14v23H9zM6 27h20v3H6z"/><path d="m11 19 5-5 5 5m-10-6 5-5 5 5" stroke="#61ead8"/>',
  dense:'<path d="M6 3h20v24H6zM4 27h24v3H4z"/><path d="M10 8h12M10 13h12M10 18h12M10 23h12" stroke="#c490ff"/>',
  ion:'<path d="M9 28V4h14v24ZM18 6l-6 11h5l-2 8 6-12h-5z" stroke="#d5aaff"/>',
  factory:'<path d="M4 9v14h24V9M16 23V12m-4 0h8"/>',
  dot:'<circle cx="16" cy="16" r="13"/><circle cx="16" cy="16" r="2.6" fill="#ff7c62" stroke="none"/>',
  holo:'<rect x="2" y="5" width="28" height="22" rx="5"/><g stroke="#9bf8cf"><circle cx="16" cy="16" r="7"/><path d="M16 7v4m0 10v4M7 16h4m10 0h4"/></g>',
  scope:'<circle cx="16" cy="16" r="13"/><path d="M3 16h26M16 3v26M10 14v4m12-4v4"/>',
  standard:'<path d="M8 5h14v21H8zM6 26h18v3H6zM12 9v13m6-13v13"/>',
  quick:'<path d="M10 5h14v16H10zM8 21h18v3H8zM4 7v10m-3-3 3 3 3-3M13 24v5h8v-5"/>',
  extended:'<path d="M8 2h14v24H8zM6 26h18v4H6zM12 6v16m6-16v16M8 17h14"/>'
};
const sights={dot:'Single red point · open view',holo:'Mint ring · open view',scope:'Magnified view · 2×',arc:'Gold chevron · open view',prism:'Cyan triangle · 3×'};
const seconds=n=>Number(n.toFixed(2))+' s';
export function workbench(p,slot,busy,badge,buffs){
  const clip=p.loadout[slot],spec=stats(clip);
  function option(key,value){
    const code='fit:'+clip.id+':'+key+':'+value;
    const {part,equipped,cost}=quote(p,code);
    const poor=cost>p.points;
    const icon=key==='sight'&&value==='standard'?'factory':value;
    const variant=stats({...clip,[key]:value});
    const effect=({surge:' · faster cycle',dense:' · slower cycle'})[value]||'';
    const desc=key==='sight'?(value==='scope'&&spec.zoom===2?'Amber brackets · 2×':sights[value]||(spec.zoom?'Original '+spec.zoom+'× lens':'Original sight')):
      damageText(variant,buffs)+' DMG · '+variant.mag+' rounds · '+seconds(variant.reload)+' reload'+effect;
    const price=cost?'$'+cost.toLocaleString('en-US'):equipped?'Fitted':'Equip';
    const status=poor?'Short '+(cost-p.points):cost?'Unlock':equipped?'':'Owned';
    return `<button type="button" class="dt-option dt-extra ${equipped?'is-on':''} ${poor?'dt-poor':''}" data-fit="${code}"
      aria-pressed="${equipped}" ${busy||poor||equipped?'disabled':''}>
      <svg aria-hidden="true" viewBox="0 0 32 32">${icons[icon]}</svg>
      <span class="dt-copy"><span class="dt-name">${part.name}</span><span class="dt-info">${desc}</span></span>
      <span class="dt-price"><span class="dt-state">${status}</span><span class="dt-cost">${price}</span></span>
    </button>`;
  }
  const tabs=p.loadout.slice(0,2).map((g,i)=>{
    const selected=i===slot;
    const lens=parts.sight[g.sight]?.name||'Factory',mag=parts.magType[g.magType]?.name||'Standard';
    return `<button type="button" data-bench="${i}" class="dt-slot" aria-pressed="${selected}" ${busy?'disabled':''}>
      <kbd>${i+1}</kbd><svg aria-hidden="true" class="dt-drawing" viewBox="0 0 100 44">${badge[g.id]}</svg>
      <span class="dt-copy"><span class="dt-name">${guns[g.id].name}</span><span class="dt-info">${lens} · ${mag} mag</span></span>
    </button>`;
  }).join('');
  return `<div class="dt-slots dt-bench-slots" role="group" aria-label="Choose a weapon to customize">${tabs}</div>
    <section class="dt-category" style="--rows:6">
      <header><h3>Sights</h3><span class="dt-label">${spec.name}</span></header>
      ${Object.keys(parts.sight).map(v=>option('sight',v)).join('')}
    </section>
    <section class="dt-category" style="--rows:6">
      <header><h3>Magazines</h3><span class="dt-label">${damageText(spec,buffs)} DMG · Lv ${clip.level||0}</span></header>
      ${Object.keys(parts.magType).map(v=>option('magType',v)).join('')}
    </section>`;
}
