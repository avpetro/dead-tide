import {expeditions} from 'tide/expeditions.js';
import {arenaFor} from 'tide/shared.js';
import {front} from 'tide/front.js';
import {difficultyInfo} from 'tide/schedule.js';
import {fieldKits} from 'tide/field-kits.js';
const $=id=>document.getElementById(id);
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

function format(r){
  const map=r.field?{id:r.field,...expeditions[r.field]}:arenaFor(r.map),playing=r.phase!=='lobby';
  const kind=r.field?map.run:r.map==='fortress'?front.generatorLabel(r):r.weekly?'Weekly':r.hunt?'Hunt':r.endless?'Endless':'8 waves';
  const badge=playing?(r.field?'In progress':r.hunt?'On hunt':r.phase==='break'?'Resupply':'Wave '+r.wave):'Lobby';
  const title=esc(r.names[0]);
  const slots=Array.from({length:r.capacity},(_,i)=>'<i class="'+(i<r.names.length?'taken':'')+'"></i>').join('');
  const image=document.querySelector('#home [data-map="'+map.id+'"] .dt-plan');
  return '<button type="button" class="dt-room" data-room="'+r.code+'">'+
    '<span class="dt-tile" data-area="'+map.id+'">'+(image?.outerHTML||'')+'</span>'+
    '<span class="dt-host"><strong>'+title+'’s squad</strong><span>'+esc(map.name)+' &nbsp; / &nbsp; '+kind+' &nbsp; / &nbsp; '+(difficultyInfo[r.difficulty]?.[0]||'Survival')+
    (r.hunt||r.weekly?'':r.swarm?' · '+esc(r.swarm.density)+' at once':' · '+esc(r.hordeSize??1)+'× horde')+(r.bots?' · '+esc(r.bots)+(r.bots===1?' bot':' bots'):'')+'</span>'+
    '</span>'+
    '<span class="dt-tag '+(playing?'live':'')+'">'+badge+'</span>'+
    '<span class="dt-count">'+r.names.length+' / '+r.capacity+'<span>'+slots+'</span></span>'+
    '<span class="dt-room-go">Join <b>→</b></span></button>';
}
export function showGames({show,enter,arena,name,blocked}){
  let full=[],visible=[],last='',stopped=false,loading=false,request=null,poll,ok=false;
  show('games','<div id="dt-search"><div class="eyebrow"><b class="slashes"></b>Co-op</div>'+
    '<div class="dt-search-head"><h2>Public games</h2><span id="dt-state" role="status">Searching…</span></div>'+
    '<div class="dt-search-tools"><input type="search" id="dt-query" placeholder="Find a friend or district" aria-label="Find a friend or district" autocomplete="off" maxlength="48">'+
    '<label class="dt-filter"><input type="checkbox" id="dt-waiting">Lobby only</label>'+
    '<button type="button" id="dt-reload" aria-label="Refresh open rooms">↻ Refresh</button></div>'+
    '<div id="dt-rooms" aria-label="Available squads"></div>'+
    '<div class="dt-personal"><span>Playing as <b>'+esc(name)+'</b></span><label>Kit <select id="dt-kit" aria-label="Support kit"></select></label></div>'+
    '<div class="dt-search-actions"><button type="button" id="dt-quick" disabled>Quick play</button><button type="button" id="dt-open">Open public lobby →</button></div>'+
    '<div class="dt-directory-bottom"><button type="button" data-do="home">← &nbsp; Back</button></div></div>');
  const box=$('dt-rooms'),query=$('dt-query'),refresh=$('dt-reload'),tag=$('dt-state'),quick=$('dt-quick');
  const picker=$('dt-kit');
  for(const [key,k] of Object.entries(fieldKits))picker.append(new Option(k.name,key));
  picker.value=front.selection().kit;
  picker.onchange=()=>front.setKit(picker.value);
  function draw(){
    if(stopped)return;
    const q=query.value.trim().toLowerCase();
    visible=full.filter(r=>(!$('dt-waiting').checked||r.phase==='lobby')&&
      (!q||[...r.names,r.field?expeditions[r.field].name:arenaFor(r.map).name].some(x=>x.toLowerCase().includes(q))));
    const snapshot=JSON.stringify([visible,ok,!!full.length,!!q]);
    tag.textContent=!ok?'Search offline':visible.length+' open '+(visible.length===1?'squad':'squads');
    quick.disabled=!ok||!visible.length&&(!!full.length||!!q);
    quick.textContent=visible.length?'Quick join':'Quick play';
    if(last===snapshot)return;
    last=snapshot;
    const focused=document.activeElement?.dataset.room;
    if(visible.length)box.innerHTML=visible.map(format).join('');
    else {
      const title=!ok?'Couldn’t refresh the list':full.length||q?'No matching squads':'No open squads yet';
      const help=!ok?'Retry in a moment, or open your own lobby.':full.length||q?'Try a different name or clear the filter.':'Open a lobby to play with friends.';
      box.innerHTML='<div class="dt-empty"><b>'+title+'</b><span>'+help+'</span></div>';
    }
    if(focused)box.querySelector('[data-room="'+focused+'"]')?.focus({preventScroll:true});
  }
  async function scan(){
    if(stopped||loading||blocked()||document.hidden)return;
    request=new AbortController();loading=true;refresh.disabled=true;
    const timeout=setTimeout(()=>request.abort(),7500);
    try{
      const opts={cache:'no-store',signal:request.signal};
      const [r,fields]=await Promise.all([fetch('/games',opts),fetch('/games?county=1',opts).then(r=>r.json()).catch(()=>null)]);
      if(!r.ok)throw Error('offline');
      const result=await r.json();
      if(!Array.isArray(result.rooms))throw Error('Invalid list');
      full=result.rooms.concat((fields?.rooms||[]).filter(r=>Object.hasOwn(expeditions,r.field))).filter(r=>r&&/^[A-Z0-9]{6}$/.test(r.code)&&Array.isArray(r.names)&&r.names.length&&r.names.length<r.capacity&&r.capacity<=5);
      ok=true;
    }catch{ok=false;full=[]}
    finally{clearTimeout(timeout);loading=false;refresh.disabled=false}
    draw();
  }
  box.innerHTML='<div class="dt-empty">Looking for open squads…</div>';
  query.oninput=draw;$('dt-waiting').onchange=draw;
  query.onkeydown=e=>{if(e.key==='Enter'&&visible.length&&!blocked())quick.click()};
  box.onclick=e=>{const button=e.target.closest('[data-room]');if(button&&!blocked())enter('join',button.dataset.room,visible.find(q=>q.code===button.dataset.room)?.field)};
  quick.onclick=()=>{if(!blocked())visible.length?enter('join',visible[0].code,visible[0].field):enter('shared')};
  $('dt-open').onclick=()=>{if(!blocked())enter('host')};
  refresh.onclick=scan;document.addEventListener('visibilitychange',scan);
  poll=setInterval(scan,4000);scan();
  if(matchMedia('(pointer:fine)').matches)query.focus();
  return ()=>{stopped=true;clearInterval(poll);request?.abort();document.removeEventListener('visibilitychange',scan)};
}
