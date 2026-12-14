import {supplies,stockOrder} from 'tide/stock.js';
import {perks,devices,defaults,parseKit,kitOf,plan,lifetime} from 'tide/loadouts.js';
import {guns} from 'tide/shared.js';

const icons={
  med:'M3 9h26v19H3zM10 9V5h12v4M11 18h10m-5-5v10',
  plate:'M6 6l5-3q5 10 10 0l5 3-2 7 4 4-1 11H5L4 17l4-4zm6 7h8M10 18h12M10 23h12',
  life:'M16 27C-9 12 10-2 16 10 22-2 41 12 16 27zM4 16h8l2-4 4 9 2-5h7',
  wire:'M6 29V3h20v26H6M2 7l28 2v5L2 12ZM2 20l28-3v5L2 25ZM6 9v1m20 1v1M6 22v1m20-4v1',
  grenade:'M9 6h11v6c13 6 7 18-4 18S-1 18 9 12zM8 13h14M6 21h20M16 13v16M21 6l6 8',
  rocket:'M4 20 20 4h8v8L12 28H4zm6 3 13-13M14 10l-6 1-5 5 6-1m8 8-1 6 5-5 1-6',
  lure:'M8 26h16l-3-5v-7a5 5 0 0 0-10 0v7zM13 29h6M6 18Q3 10 10 6m12 0q7 4 4 12M2 8l4-5m20 0 4 5',
  medic:'M4 6h20v20H4zM14 10v12M8 16h12M24 11h4v10h-4',
  engineer:'M4 27l10-11a9 9 0 0 1 11-12l-6 6 3 3 6-6a9 9 0 0 1-11 12L7 29z',
  chance:'M3 17h7l4-10 4 18 4-10 2 2h5M8 10a11 11 0 1 1-1 12',
  salvage:'M5 12l11-7 11 7-11 7zm0 6 11 7 11-7M5 23l11 7 11-7',
  rescue:'M4 4h8M20 4h8M4 28h8M20 28h8M8 4v5l4 4m12-9v5l-4 4M8 28v-5l4-4m12 9v-5l-4-4M16 10l6 6-6 6-6-6z',
  cache:'M3 9h26v4H3zm2 4v14h22V13M10 9v18m12-18v18M12 6h8',
  sentry:'M3 6h12v11H3zm3 4h6M15 8h15m-15 3.5h15M15 15h15M18 6v11m9-11v11M10 17v12m-8 0 8-9 8 9'
};
const icon=k=>`<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${icons[k]}"/></svg>`;
export const tabs=`<nav aria-label="Loadout center" class="dt-tabs">
  <button data-tab="5" aria-pressed="true">Squad</button>
  <button data-tab="3" aria-pressed="false">Field supplies</button>
  <button data-tab="0" aria-pressed="false">Weapons &amp; upgrades</button>
  <button data-tab="4" aria-pressed="false">Attachments</button>
  <button data-tab="1" aria-pressed="false">Perks &amp; support</button>
  <button data-tab="2" aria-pressed="false">Saved kits</button>
</nav>`;
export const lockerStyles=`
#dt-armory .dt-tabs{display:flex;flex-wrap:wrap;align-items:stretch;column-gap:var(--pad);border-bottom:1px solid var(--line)}
#dt-armory .dt-tabs button{color:var(--muted);font:clamp(16px,min(2.5vh,2.5vw),25px)/1.1 Cond,sans-serif;padding:1.05vh 0;letter-spacing:.7px;white-space:nowrap;text-transform:uppercase;background:none;border:0;border-bottom:3px solid transparent}
#dt-armory .dt-tabs [aria-pressed=true]{color:var(--paper);border-color:var(--hot)}
#dt-armory .dt-tabs button:hover{color:var(--hot)}
#dt-armory .dt-locker{display:grid;gap:var(--pad);grid-template-columns:repeat(2,minmax(0,1fr));margin:var(--margin) 0;min-height:min(52vh,530px)}
#dt-armory .dt-locker.dt-kits{grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--inset)}
#dt-armory .dt-category{display:grid;grid-template-rows:auto repeat(var(--rows),1fr);gap:var(--gap)}
#dt-armory .dt-category header,#dt-armory .dt-kit header{position:static;display:flex;align-items:center;justify-content:space-between;gap:6px}
#dt-armory .dt-category .dt-label{color:var(--mint);text-align:right}
#dt-armory .dt-option{display:grid;align-items:center;grid-template-columns:8% 1fr auto;padding:var(--inset);gap:var(--inset);text-align:left}
#dt-armory .dt-option .dt-copy{white-space:normal;gap:5px}
#dt-armory .dt-option .dt-info{line-height:1.18;text-wrap:pretty}
#dt-armory .dt-option svg{width:100%;stroke:#cfccb2;stroke-width:1.65;stroke-linejoin:round;fill:none}
#dt-armory .dt-option.is-on{background:#34674a4a;border-color:#95eccf99}
#dt-armory .dt-option.is-on :is(svg,.dt-price,.dt-state){stroke:var(--mint);color:var(--mint)}
#dt-armory .dt-spec{font:var(--mini) Mono,monospace;color:#ebc697}
#dt-armory .dt-kit{padding:var(--inset);background:linear-gradient(135deg,#4c594d40,#09100f90);border:1px solid var(--line);display:flex;gap:var(--inset);flex-direction:column}
#dt-armory .dt-kit h3{margin:0}
#dt-armory .dt-kit header .dt-label{color:var(--money)}
#dt-armory .dt-kit-pair{background:#050b0b66;display:grid;grid-template-columns:1fr 1fr;text-align:center;gap:var(--inset);padding:var(--inset);border-block:1px solid var(--line)}
#dt-armory .dt-kit-pair svg{display:block;margin:0 auto 5px;height:clamp(40px,8.8vh,96px);max-width:152px}
#dt-armory .dt-kit .dt-info{display:grid;gap:4px;font-size:calc(var(--body) * 1.1);color:#e4e4d8}
#dt-armory .dt-kit .dt-row{display:flex;justify-content:space-between;gap:5px;padding:var(--inset);font:var(--name) Cond,sans-serif;letter-spacing:.6px}
#dt-armory .dt-kit .dt-apply{margin-top:auto;background:#984223;border-color:var(--hot)}
#dt-armory .dt-kit .dt-apply:disabled{background:#1e2926;color:var(--muted);border-color:var(--line)}
#dt-armory .dt-kit .dt-save{display:flex;gap:var(--gap)}
#dt-armory .dt-kit .dt-save .dt-row{font-size:calc(var(--name) * .84);padding:var(--gap);justify-content:center}
#dt-armory .dt-kit .dt-save [data-save]{flex:1}
@media(max-height:730px){
 #dt-armory .dt-top{padding-bottom:5px}
 #dt-armory .dt-rack{grid-template-rows:repeat(6,minmax(37px,1fr))}
 #dt-armory .dt-option{padding-block:6px}
 #dt-armory .dt-tabs button{padding:6px 0}
}
@media(max-width:780px){
 #dt-armory .dt-locker,#dt-armory .dt-locker.dt-kits{grid-template-columns:1fr}
 #dt-armory .dt-tabs{column-gap:12px}
}
@media(max-width:620px){
 #dt-armory .dt-tabs{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));column-gap:4px}
 #dt-armory .dt-tabs button{grid-column:span 2;white-space:normal;letter-spacing:.4px;padding:6px 0;min-height:38px}
 #dt-armory .dt-locker{grid-template-columns:1fr}
 #dt-armory .dt-tabs button{grid-column:span 2}
}
`;

const key='deadtide-kits-1';
const money=n=>Math.abs(n).toLocaleString('en-US')+' CR';
const cost=n=>(n<0?'+':'')+money(n);
export function locker(badge){
  let stored=[];
  try{
    const data=JSON.parse(localStorage.getItem(key));
    stored=defaults.map((_,i)=>parseKit(data?.[i])?data[i]:null);
  }catch{}
  function save(i,p){
    const next=stored.slice();next[i]=p?kitOf(p):null;
    try{localStorage.setItem(key,JSON.stringify(next));stored=next;return true}catch{return false}
  }
  function render(tab,p,busy){
    if(tab===3){
      const row=k=>{
        const def=supplies[k],q=stockOrder(p,k),poor=q.cost>p.points,held=p.bag[k];
        const action=q.blocked?'Full':poor?'Need '+money(q.cost-p.points):k==='plate'?'Fit plate':k==='rocket'&&p.loadout[2]?'Charge':'Buy';
        return `<button class="dt-row dt-option ${q.blocked?'is-on':''} ${poor?'dt-poor':''}" data-stock="${k}" ${q.blocked||poor||busy?'disabled':''}>
          ${icon(k)}<span class="dt-copy"><span class="dt-name">${def.name} <span class="dt-rank">${held}/${def.max}</span></span>
          <span class="dt-info">${def.desc}</span></span>
          <span class="dt-price"><span class="dt-state">${action}</span>${q.blocked?'✓':money(q.cost)}<span class="dt-spec">${def.key}</span></span>
        </button>`;
      };
      return `<div class="dt-category" style="--rows:4"><header><h3>Survival</h3><span class="dt-label">Personal gear</span></header>${['med','plate','life','wire'].map(row).join('')}</div>
        <div class="dt-category" style="--rows:3"><header><h3>Specials</h3><span class="dt-label">Gear & charges</span></header>${['grenade','rocket','lure'].map(row).join('')}</div>`
    }
    const option=k=>{
      const device=devices[k],def=device||perks[k],on=device?p.cargo===k:p.perks.includes(k);
      const q=plan(p,k),poor=q.cost>p.points;
      const action=q.blocked?'2 active':poor?'Need '+money(q.cost-p.points):on?(device?'Return':'Unequip'):
        device&&p.cargo?'Exchange':q.cost>0?'Buy':device?'Exchange':'Equip';
      const sub=q.blocked?'Full':q.cost?cost(q.cost):on?'Active':device?'Even':'Owned';
      return `<button class="dt-row dt-option ${on?'is-on':''} ${poor?'dt-poor':''}" data-order="${k}" aria-pressed="${on}" ${q.blocked||poor||busy?'disabled':''}>
        ${icon(k)}<span class="dt-copy"><span class="dt-name">${def.name}</span><span class="dt-info">${def.desc}</span>
        ${device?`<span class="dt-spec">${lifetime(k,p)}s duration  ·  ${def.reach}m range</span>`:''}</span>
        <span class="dt-price"><span class="dt-state">${action}</span>${sub}</span></button>`
    };
    if(tab===1)return `<div class="dt-category" style="--rows:4"><header><h3>Perks</h3><span class="dt-label">${p.perks.length} / 2 active · Owned for this match</span></header>${Object.keys(perks).map(option).join('')}</div>
      <div class="dt-category" style="--rows:3"><header><h3>Support</h3><span class="dt-label">One charge · Deploy with V</span></header>${Object.keys(devices).map(option).join('')}</div>`;
    return defaults.map(({code,name},i)=>{
      const id=stored[i]||code,q=plan(p,id),poor=q.cost>p.points,active=kitOf(p)===id&&p.gun===q.pair[0];
      return `<article class="dt-kit">
        <header><h3>${stored[i]?'Custom '+(i+1):name}</h3><span class="dt-label">Kit 0${i+1}</span></header>
        <div class="dt-kit-pair">${q.pair.map(k=>`<span class="dt-name"><svg class="dt-drawing" viewBox="0 0 100 44" aria-hidden="true">${badge[k]}</svg>${guns[k].name}</span>`).join('')}</div>
        <div class="dt-info"><span class="dt-label">Perks</span>${q.list.map(k=>perks[k].name).join(' + ')||'None'}</div>
        <div class="dt-info"><span class="dt-label">Support</span>${devices[q.cargo]?.name||'None'}</div>
        <button class="dt-row dt-apply" data-order="${id}" ${busy||poor||active?'disabled':''}>${active?'Equipped':poor?'Need '+money(q.cost-p.points):'Equip kit'}<span class="dt-price">${active?'✓':q.cost?cost(q.cost):'Free'}</span></button>
        <div class="dt-save"><button class="dt-row" data-save="${i}" ${busy?'disabled':''}>${stored[i]?'Overwrite with current':'Save current here'}</button>${stored[i]?`<button class="dt-row" data-reset="${i}">Reset</button>`:''}</div>
      </article>`
    }).join('')
  }
  return {render,save}
}
