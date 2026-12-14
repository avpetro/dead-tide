import {arenaFor,nearRescue,sameLevel,dist,clear} from 'tide/shared.js';
import {nearPost} from 'tide/holdouts.js';
import {nearKeep,keepChoices,keepCatalog} from 'tide/keep-sites.js';

// Stay in pointer lock. Use the normal HUD prompt so a rescue always takes priority.
const symbols={
  sentry:'M2 12Q12 -1 22 12Q12 25 2 12ZM15 12a3 3 0 1 0-6 0a3 3 0 1 0 6 0',
  minigun:'M2 14l7-8m-5 13L18 4m-7 15 10-11m-5 13 5-5',
  comet:'M5 12Q0 18 6 21Q11 23 14 18L22 2ZM10 16a2 2 0 1 0-4 0a2 2 0 1 0 4 0M3 8l6-4m9 16 4-6',
  wire:'M2 15q2-10 5-9c5 1-1 16-3 11S15 0 14 9 8 20 11 13 21 2 20 10s-8 11-5 4l7-6',
  fence:'M4 21V5l2-2 2 2v16m8 0V5l2-2 2 2v16M2 9h20M2 16h20',
  repair:'M12 4v16M4 12h16',
  remove:'M4 7h16m-14 0 1 14h10l1-14M9 7V3h6v4m-5 5v5m4-5v5'
};
const key=k=>'<kbd>'+k+'</kbd>';
const price=n=>'$'+n.toLocaleString('en-US');
const unitAt=(s,q)=>s.keep.units[q.index];
const find=(s,p,solid)=>s?.keep&&p?.hp>0&&p.post==null&&!p.held&&!p.vault&&nearKeep(p,s.keep,solid);
const occupied=(s,q)=>s.players.some(o=>o.post===q.index);
const status=u=>keepCatalog[u.kind].name+'  ·  '+Math.ceil(100*u.hp/u.max)+'% intact';
const title=q=>q.name+'  /  '+String(q.index+(q.type==='roof'?1:-7)).padStart(2,'0');
function actions(s,q){
  const choices=keepChoices(q,s.keep);
  return occupied(s,q)?choices.filter(c=>c.id==='repair'):choices;
}
let menu=null;
export function closeKeep(){menu=null}
function signature(s,q,choices){
  return [q.index,unitAt(s,q)?.kind,...choices.map(c=>c.id)].join('/');
}
function choose(send,q,c){send({type:'interact',choice:'keep:'+q.index+':'+c.id})}

export function keepKey(code,s,p,solid,send){
  if(code!=='KeyE'&&!menu)return false;
  if(menu&&['Escape','KeyE','KeyP'].includes(code)){
    closeKeep();return code!=='KeyP';
  }
  const number=/^(?:Digit|Numpad)([1-3])$/.exec(code);
  if(!number&&code!=='KeyE')return false;
  const q=find(s,p,solid);
  if(!q||nearRescue(p,s.players,solid)||s.players.some(o=>o.id!==p.id&&!o.hp&&sameLevel(p,o)&&dist(o,p)<2.65&&clear(p,o,0,solid))){
    closeKeep();return !!number;
  }
  const choices=actions(s,q),id=signature(s,q,choices);
  if(number){
    // Another survivor may have built, repaired or lost this unit since the last frame.
    if(menu.id===id){
      const c=choices[Number(number[1])-1];
      if(c&&p.points>=c.cost){choose(send,q,c);closeKeep()}
      else menu.short=c?.id;
    }else closeKeep();
  }else if(q.type==='radio'||q.type==='drop'){
    if(choices.length)choose(send,q,choices[0]);
  }else if(choices.length)menu={id};
  return true;
}
function buildMenu(p,q,u,choices){
  const rows=choices.map((c,i)=>{
    const need=c.cost-p.points,short=need>0&&menu.short===c.id;
    const glyph=symbols[c.id],detail=c.id==='remove'?'Builder only · no refund':c.detail;
    return '<div class="keep-row '+(need>0?'locked':c.id==='remove'?'scrap':'')+'">'+key(i+1)+
      '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+glyph+'"/></svg>'+
      '<div>'+c.name+'<small>'+detail+'</small></div><b>'+(short?'Need '+price(need):c.cost?price(c.cost):'')+'</b></div>';
  }).join('');
  return '<div class="keep-menu"><div class="keep-title">'+title(q)+'<span>'+price(p.points)+'</span></div>'+
    rows+'<div class="keep-foot">'+(u?status(u):'Press a number to build')+'<span>'+key('E')+'Close</span></div></div>';
}
export function keepHint(s,p,solid,blocked){
  const q=!blocked&&find(s,p,solid);
  if(!q){closeKeep();return null}
  const k=s.keep,u=unitAt(s,q),choices=actions(s,q),busy=occupied(s,q);
  if(menu&&signature(s,q,choices)!==menu.id)closeKeep();
  if(menu)return buildMenu(p,q,u,choices);
  if(q.type==='radio'||q.type==='drop'){
    const radio=q.type==='radio';
    if(!choices.length){
      if(k.eta>0)return 'Supply drop  ·  '+Math.ceil(k.eta)+'s<small>Collect on the roof</small>';
      if(k.drop)return 'Supplies ready on the roof';
      if(k.ordered)return 'Radio reopens next wave';
      return radio?'Radio offline':'Supply zone<small>Order at the ground floor radio</small>';
    }
    return key('E')+(radio?'Request free airdrop  ·  Roof in 12s':'Collect supplies')+
      '<small>'+k.weapon+' or Comet ammo  ·  Squad ammo, medkits and boards</small>';
  }
  if(!u)return key('E')+'Build  /  '+title(q)+'<small>'+(q.type==='field'?'Wire  ·  Fence':'Sentry  ·  Minigun  ·  Comet')+'</small>';
  if(busy)return (choices.length?key('E')+'Repair  ·  ':'')+status(u)+'  /  In use';
  const manage=key('E')+(u.hp<u.max?'Repair or remove':'Manage');
  const left=s.banks?.[q.index]?.[0]||0;
  if(u.kind==='sentry')return manage+'  /  '+status(u)+'<small>'+
    (left?left+' pulses remaining':'Recharges next wave')+'</small>';
  if(q.type==='field')return manage+'  /  '+status(u);
  const mount=left?nearPost(p,arenaFor(s.map),solid,s.keep)?.index===q.index?
    key('P')+'Mount':'Move closer to mount':'Recharges next wave';
  return mount+'  ·  '+manage+'<small>'+status(u)+'  ·  '+left+(left===1?' charge':' charges')+'</small>';
}
