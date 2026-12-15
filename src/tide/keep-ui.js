import {bindings,keyLabel} from 'tide/bindings.js';
import {arenaFor,nearRescue,sameLevel,dist,clear} from 'tide/shared.js';
import {nearPost} from 'tide/holdouts.js';
import {nearKeep,keepChoices,keepCatalog,deliveryFor} from 'tide/keep-sites.js';

// The normal HUD prompt gives a rescue priority over the build station.
const symbols={
  sentry:'M3 6h11v7H3zM14 8h8m-8 3h6M8 13v3m-5 5 5-5 5 5M8 16v5',
  minigun:'M2 8h7v8H2zM9 9h12v6H9zm0 3h12M17 8v8M5 16l-1 4m3-4 3 4',
  comet:'M4 8h15v8H4zm0 0L2 6v12l2-2m15-8 3 4-3 4M8 8v8M9 16v4h3v-4',
  wire:'M2 15q2-10 5-9c5 1-1 16-3 11S15 0 14 9 8 20 11 13 21 2 20 10s-8 11-5 4l7-6',
  fence:'M4 21V5l2-2 2 2v16m8 0V5l2-2 2 2v16M2 9h20M2 16h20',
  patrol:'M3 8l9-5 9 5M3 14l9-5 9 5M3 20l9-5 9 5',
  frost:'M3 12a9 9 0 1 1 9 9H3M7 12a5 5 0 1 1 5 5H3M12 12l6-6',
  upgrade:'M4 18l8-6 8 6M4 11l8-6 8 6',
  repair:'M12 4v16M4 12h16',
  remove:'M4 7h16m-14 0 1 14h10l1-14M9 7V3h6v4m-5 5v5m4-5v5'
};
const key=k=>'<kbd>'+k+'</kbd>';
const price=n=>'$'+n.toLocaleString('en-US');
const unitAt=(s,q)=>s.keep.units[q.index];
const find=(s,p,solid)=>s?.keep&&p?.hp>0&&p.post==null&&!p.held&&!p.vault&&nearKeep(p,s.keep,solid);
const occupied=(s,q)=>s.players.some(o=>o.post===q.index);
const status=u=>(u.attacked?'Under attack  ·  ':'')+keepCatalog[u.kind].name+'  T'+(1+(u.level||0))+'  ·  '+
  (u.kind==='wire'?u.hp+(u.hp===1?' crossing':' crossings'):(u.hp===u.max?100:Math.min(99,Math.ceil(100*u.hp/u.max)))+'% intact');
// A disappearing repair or upgrade should never move dismantle onto key 1.
const shortcut=(c,i)=>c.id==='remove'?3:i+1;
function icon(id){
  const type=id.replace(/\d.*$/,'');
  const tint=type==='patrol'?'#ffb763':type==='frost'?'#b3c5b6':null;
  return '<svg aria-hidden="true" viewBox="0 0 24 24"'+(tint?' style="stroke:'+tint+'"':'')+
    '><path d="'+symbols[type]+'"/></svg>';
}
const title=q=>q.type==='helipad'?'Choose drone loadout':q.name+'  /  '+String(q.index+(q.type==='roof'?1:-7)).padStart(2,'0');
function actions(s,q,p){
  const choices=keepChoices(q,s.keep,p);
  if(occupied(s,q))return choices.filter(c=>c.id==='repair');
  // Only advertise actions the server will accept. Abandoned sites can
  // still be taken down by anyone once the builder leaves the room.
  const builder=unitAt(s,q)?.builder;
  return builder!=null&&p.slot!==builder?choices.filter(c=>c.id!=='remove'):choices;
}
let menu=null,ui;
export function keepOpen(){return !!menu}
export function closeKeep(resume=false){
  if(!menu)return;
  menu=null;
  ui?.close(resume);
}
function signature(s,q,choices){
  return [q.index,unitAt(s,q)?.kind,unitAt(s,q)?.level,...choices.map(c=>c.id+(c.level||0))].join('/');
}
function choose(send,q,c){send({type:'interact',choice:'keep:'+q.index+':'+c.id})}
function available(s,p,solid){
  const q=find(s,p,solid);
  if(!q||nearRescue(p,s.players,solid)||s.players.some(o=>o.id!==p.id&&!o.hp&&
    sameLevel(p,o)&&dist(o,p)<2.65&&clear(p,o,0,solid)))return;
  return q;
}

// Recheck the current player and station on activation, including clicks.
// A teammate could have built, repaired or lost the unit since menu open.
export function keepClick(id,s,p,solid,send){
  if(!menu)return false;
  const q=available(s,p,solid),choices=q&&actions(s,q,p);
  if(!q||menu.id!==signature(s,q,choices)){closeKeep(true);return true}
  const c=choices.find(option=>option.id===id);
  if(c&&p.points>=c.cost){closeKeep(true);choose(send,q,c)}
  else ui?.update(p,unitAt(s,q),choices);
  return true;
}
export function keepKey(code,s,p,solid,send){
  if(menu){
    if(code==='Escape'||code==='KeyE'){closeKeep(true);return true}
    // A fresh movement key is an immediate way out of the menu.
    if(['KeyW','KeyA','KeyS','KeyD'].includes(code)){closeKeep(true);return false}
    const n=/^(?:Digit|Numpad)([1-3])$/.exec(code);
    if(n)return keepClick(menu.ids[Number(n[1])-1],s,p,solid,send);
    return true;
  }
  if(code!=='KeyE')return false;
  const q=available(s,p,solid);
  if(!q)return false;
  const choices=actions(s,q,p);
  if(q.type==='radio')return false; // The radio opens the full supply menu.
  if(q.type==='drop'){
    if(choices.length)choose(send,q,choices[0]);
  }else if(choices.length){
    ui?.release();
    menu={id:signature(s,q,choices),ids:[]};
    choices.forEach((c,i)=>menu.ids[shortcut(c,i)-1]=c.id);
    ui?.open(p,q,unitAt(s,q),choices);
  }
  return true;
}

// Keep the same button nodes during live cash and health updates. Replacing
// them between pointerdown and click would discard the click or keyboard focus.
export function bindKeep({open,resume,choose}){
  const hud=document.getElementById('hud');
  const layer=document.createElement('section');
  layer.id='keep-build';layer.hidden=true;
  layer.setAttribute('role','dialog');layer.setAttribute('aria-modal','true');
  layer.setAttribute('aria-labelledby','keep-title');layer.tabIndex=-1;
  hud.append(layer);
  layer.addEventListener('contextmenu',e=>e.preventDefault());
  layer.addEventListener('click',e=>{
    if(!menu)return;
    const b=e.target.closest('button');
    if(e.target===layer||b?.hasAttribute('data-close'))closeKeep(true);
    else if(b?.dataset.choice)choose(b.dataset.choice);
  });
  layer.addEventListener('keydown',e=>{
    const action=bindings.resolve(e.code);
    if(action==='KeyE'||/^Digit[1-3]$/.test(action))return;
    const k=e.code;
    if(!menu||!['Tab','ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Space','Enter','NumpadEnter'].includes(k))return;
    e.preventDefault();e.stopPropagation();
    if(k==='Space'||k==='Enter'||k==='NumpadEnter'){
      if(!e.repeat)e.target.closest('button')?.click();
      return;
    }
    const keys=[...layer.querySelectorAll('button:not(:disabled)')];
    const i=keys.indexOf(document.activeElement),prev=e.shiftKey||k==='ArrowUp'||k==='ArrowLeft';
    const n=prev?(i<=0?keys.length-1:i-1):(i+1)%keys.length;
    keys[n]?.focus();
  });
  let rows,balance,footer,latest;
  function update(p,u,choices){
    const token=[p.points,u?.hp,u?.attacked,...choices.map(c=>c.cost)].join('/');
    if(token===latest)return;
    latest=token;
    balance.textContent=price(p.points);
    footer.classList.toggle('keep-threat',!!u?.attacked);
    footer.textContent=u?status(u):choices[0]?.id.startsWith('patrol')?
      'Choose one · '+(choices[0].id==='patrol1'?'First':'Second')+' of two patrols':
      choices.some(c=>c.level)?'Changing type loses the saved tier':
      choices[0]?.id==='wire'?'Surviving defenses recover 25% after each wave':'Click a defense or press its number';
    choices.forEach((c,i)=>{
      const b=rows[i],need=c.cost-p.points;
      b.disabled=need>0;
      b.querySelector('b').textContent=c.cost?price(c.cost):'';
      b.querySelector('em').textContent=need>0?'Need '+price(need):'';
    });
  }
  ui={
    release:open,
    open(p,q,u,choices){
      latest=null;
      layer.innerHTML='<div class="keep-menu"><div class="keep-title"><span id="keep-title">'+title(q)+
        '</span><span class="keep-balance"></span></div>'+
        choices.map((c,i)=>'<button type="button" class="keep-row" data-choice="'+c.id+'">'+
          key(keyLabel(String(shortcut(c,i))))+icon(c.id)+
          '<span>'+c.name+'<small>'+c.detail+'</small></span><span class="keep-price"><b></b><em></em></span></button>').join('')+
        '<div class="keep-foot"><span></span><button data-close type="button">'+key(keyLabel('E'))+'Close</button></div></div>';
      rows=layer.querySelectorAll('.keep-row');
      balance=layer.querySelector('.keep-balance');footer=layer.querySelector('.keep-foot span');
      update(p,u,choices);
      hud.classList.add('keep-building');layer.hidden=false;
      // Enter activates the first affordable, non-destructive option.
      // At a max-tier station it is always safe to dismiss the menu.
      (layer.querySelector('.keep-row:not(:disabled):not([data-choice=remove])')||
        layer.querySelector('[data-close]')).focus({preventScroll:true});
    },
    update,
    close(restore){
      layer.hidden=true;hud.classList.remove('keep-building');
      if(restore)resume();
    }
  };
}
export function keepHint(s,p,solid,blocked){
  const q=!blocked&&find(s,p,solid);
  if(!q){closeKeep(true);return null}
  const k=s.keep,u=unitAt(s,q),choices=actions(s,q,p),busy=occupied(s,q);
  if(menu&&signature(s,q,choices)!==menu.id)closeKeep(true);
  if(menu){ui?.update(p,u,choices);return ''}
  if(q.type==='helipad'){
    if(!choices.length)return 'Both drones on patrol';
    const action=k.drones?.length?'Launch second drone':'Choose drone';
    return key('E')+action+'  ·  '+price(choices[0].cost)+'<small>Strike or Patrol · Flies every wave</small>';
  }
  if(q.type==='radio')return null;
  if(q.type==='drop'){
    const order=deliveryFor(k,p);
    if(!choices.length)return 'Helicopter inbound  ·  '+Math.ceil(order?.eta||k.eta)+'s';
    const paid=order?.eta===0;
    const title=paid?(order.id==null?'shared order':'your order')+(k.drop?' + team crate':''):'team crate';
    const names=paid?order.names.slice():[];
    if(k.drop)names.push(k.weapon,'Squad supplies');
    const items=names.slice(0,3).join('  ·  ')+(names.length>3?'  +'+(names.length-3)+' more':'');
    return key('E')+'Collect '+title+'<small>'+items+'</small>';
  }
  const saved=k.rebuild?.[q.index];
  if(!u&&saved)return key('E')+'Rebuild  /  '+title(q)+'<small>'+
    keepCatalog[saved.kind].name+'  T'+(saved.level+1)+' saved  ·  '+price(keepCatalog[saved.kind].cost)+'</small>';
  if(!u)return key('E')+'Build  /  '+title(q)+'<small>'+(q.type==='field'?'Wire  ·  Fence':'Sentry  ·  Minigun  ·  Comet')+'</small>';
  if(busy)return (choices.length?key('E')+'Repair  ·  ':'')+status(u)+'  /  In use';
  const upgrade=keepCatalog[u.kind].upgrades[u.level||0];
  const manage=choices.length?key('E')+(u.hp<u.max?'Repair / manage':upgrade?'Upgrade':'Manage'):'Max tier';
  if(u.kind==='sentry')return manage+'  /  '+status(u)+'<small>'+keepCatalog.sentry.detail+'</small>';
  if(q.type==='field')return manage+'  /  '+status(u);
  const left=s.banks?.[q.index]?.[0]||0;
  const mount=left?nearPost(p,arenaFor(s.map),solid,s.keep)?.index===q.index?
    key('P')+'Mount':'Move closer to mount':'Recharges next wave';
  return mount+'  ·  '+manage+'<small>'+status(u)+'  ·  '+left+(left===1?' charge':' charges')+'</small>';
}
