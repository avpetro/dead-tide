import {bindings,moving,keyLabel} from 'tide/bindings.js';
import {captureMouse,mouseLook,cursorLook,mouseMode,mouseSensitivity} from 'tide/mouse-look.js';
import {places,stairs,nearest,distance,ground,clamp} from 'tide/county-land.js';
import {step,roles,county,join,tick,action,fleet,flying,movePerson,unpackCounty,night} from 'tide/county-sim.js';
import {countyView} from 'tide/county-view.js';
import {atlas} from 'tide/county-map.js';
import {setAudio,sound} from 'tide/audio.js';

const $=id=>document.getElementById(id);
function read(k,f){try{return localStorage.getItem('tide-'+k)??f}catch{return f}}
const slot='county-world-1';
const write=(k,v)=>{try{localStorage.setItem('tide-'+k,v);return true}catch{return false}};
let saved;
try{
  const g=JSON.parse(read(slot,'null'));
  if(g?.version===1&&g.players?.some(p=>!p.bot)&&g.sites.length===5)saved=g;
}catch{}
const options=places.map((p,i)=>'<option value="'+i+'">'+p.name+'</option>').join('');
const slider=(id,name,min,max,v,by)=>'<label><span>'+name+'<output id="'+id+'-out"></output></span><input type="range" id="'+id+'" min="'+min+'" max="'+max+'" step="'+by+'" value="'+v+'"></label>';
const online=location.protocol.startsWith('http');
const controls='<p>'+keyLabel('W')+keyLabel('A')+keyLabel('S')+keyLabel('D')+' or arrows to move · Mouse to look · Click to fire · Right click to aim · '+keyLabel('R')+' to reload</p>'+
  '<p>'+keyLabel('E')+' to interact, climb or board · '+keyLabel('M')+' to navigate · '+keyLabel('H')+' to heal · '+keyLabel('K')+' to recruit at a shelter</p>'+
  '<p>At your radio, '+keyLabel('T')+' cycles shelter roles. Infirmaries heal, workshops service vehicles, and watch posts extend sentry range.</p>'+
  '<p>Drive with movement keys. Hold forward to take off. '+keyLabel('Space')+' climbs and '+keyLabel('C')+' descends. '+keyLabel('B')+' repairs your ride or returns parked vehicles home at a shelter.</p>';
document.title='Dead Tide v2.0 • Blackpine County';
document.body.className='county';
document.body.innerHTML=
  '<canvas id="cv" tabindex="0"></canvas>'+
  '<div id="cHUD" hidden><canvas id="cMarks"></canvas><div id="cInfo"></div><div id="cHealth"></div><div id="cGear"></div><div id="cCompass"></div><div id="cSquad"></div>'+
  '<div id="cPrompt"></div><div id="cNote"></div><div id="cCross">+</div><div id="cHelp"></div><canvas id="cMini" width="300" height="300"></canvas></div>'+
  '<div id="cMap" hidden><canvas id="cAtlas" width="1000" height="1000"></canvas><aside><h2>Blackpine County</h2>'+
  '<p>2 × 2 km · Select a destination or mark the map. Red dots track infected. Gold dots show vehicles.</p>'+
  places.map((s,i)=>'<button data-site="'+i+'">'+s.name+'</button>').join('')+
  '<button id="cCall" hidden></button><button id="cReturn">Return to game</button></aside></div>'+
  '<div id="cStart" class="cScreen"><section><button class="cBack" id="cHome">← Dead Tide</button>'+
  '<div class="cKicker">OPEN WORLD &nbsp; / &nbsp; 4 KM²</div><h1>Blackpine<br><em>County</em></h1>'+
  '<p>Claim five shelters. Scavenge green crates, build sentries and keep your squad alive after dark.</p>'+
  '<div id="cChoices" class="cStack">'+
  (saved?'<button id="cLoad" class="cPrime">Continue · '+saved.sites.filter(a=>a.level).length+'/5 claimed</button>':'')+
  '<div class="cCols"><label>Call sign<input type="text" id="cName" maxlength="16"></label><label>Solo start<select id="cSpawn">'+options+'</select></label>'+
  slider('cBots','Bots',0,3,1,1)+slider('cTier','Difficulty',1,4,2,1)+slider('cAmount','Infected',500,50000,5000,500)+slider('cDensity','At once',25,1500,100,25)+'</div>'+
  '<button id="cNew" class="cPrime">'+(saved?'New expedition':'Play solo + bots')+' &nbsp; →</button>'+
  (online?'<div class="cCols"><button id="cHost">Open public</button><button id="cFind">Find game</button></div>':'<small>Open the hosted game for public co-op.</small>')+
  '</div><div class="cStack" id="cRooms" hidden></div><span class="cStats" id="cStatus"></span></section></div>'+
  '<div id="cPause" class="cScreen" hidden><section><div class="cKicker" id="cPauseTitle"></div><h2>Field guide</h2>'+controls+
  '<label>Performance<select id="cQuality"><option value="auto">Automatic resolution</option><option value=".65">Performance</option><option value="1">Native resolution</option></select></label>'+
  '<span class="cStats" id="cSave"></span><button class="cPrime" id="cResume">Resume</button><button id="cQuit">Save and exit</button></section></div>';

const canvas=$('cv'),keys=new Set(),drawMap=atlas($('cAtlas'),$('cMini'));
const sensitivity=mouseSensitivity(read('sens','1')),lockMode=mouseMode(read('mouse-mode',''));
const vol=+read('volume','.6');
let g,p,id,view,socket,playing=false,mode='start',yaw=0,pitch=0,look=0,seat=-1,fire=false,aim=false,edges={},mark=null;
let last=0,elapsed=0,seq=0,pending=[],fps=0,frames=0,hud=0,clock=0,ping=0,lastSave=0,ratio=1,frameID;
const draw=(el,html)=>{if(el.innerHTML!==html)el.innerHTML=html};
const status=s=>$('cStatus').textContent=s;
const nickname=()=>$('cName').value.replace(/[^a-zA-Z0-9 _.-]/g,'').trim()||'Survivor';
$('cName').value=read('name','').slice(0,16);
$('cHome').onclick=()=>location.assign(location.pathname);
const sliders=['cBots','cTier','cAmount','cDensity'];
for(const k of sliders)$(k).value=read(k,$(k).value);
function syncSliders(){
    for(const n of sliders){
      if(n==='cDensity')$(n).max=Math.min(1500,+$('cAmount').value);
      const v=+$(n).value;write(n,v);
      $(n+'-out').textContent=n==='cTier'?['','Easy','Normal','Hard','Brutal'][v]:v.toLocaleString('en-US');
    }
}
for(const k of sliders)$(k).oninput=syncSliders;
syncSliders();
function save(){
  if(!g||socket||!playing)return;
  lastSave=g.time;
  const ok=write(slot,JSON.stringify(g));
  $('cSave').textContent=ok?'Saved on this browser':'Storage unavailable · Progress is temporary';
  return ok;
}
function enter(){
  id=p.id;seat=p.seat;yaw=p.yaw;pitch=p.pitch;
  look=seat<0?0:yaw-g.vehicles[seat].yaw;
  mark=nearest(g.sites,p,a=>!a.level)||g.sites[0];
  write('name',nickname());
  view=countyView(canvas,g,+read('quality','1'));
  $('cQuality').value=read('county-resolution','auto');
  resize();
  $('cStart').hidden=true;playing=true;resume();
  frameID=requestAnimationFrame(frame);
}
function fail(e){
  console.error(e);playing=false;cancelAnimationFrame(frameID);
  document.exitPointerLock?.();$('cStart').hidden=false;
  $('cChoices').hidden=false;$('cRooms').hidden=$('cPause').hidden=$('cHUD').hidden=$('cMap').hidden=true;
  status('Could not start the county. '+e.message);
}
function solo(load){
  try{
    if(load)g=saved;
    else{
      g=county(settings());
      const spawn=+$('cSpawn').value;
      join(g,nickname(),false,spawn);
      for(let i=0;i<+$('cBots').value;i++)join(g,['Mara','Jay','Ellis'][i],true,spawn);
    }
    p=g.players.find(a=>!a.bot);enter();
  }catch(e){fail(e)}
}
function settings(){
  return {density:+$('cDensity').value,total:+$('cAmount').value,bots:+$('cBots').value,difficulty:+$('cTier').value*.5};
}
if(saved)$('cLoad').onclick=()=>solo(true);
$('cNew').onclick=()=>{
  if(saved&&!confirm('Replace the saved solo expedition on this browser?'))return;
  solo(false);
};
function connect(code){
  status('Opening public county…');$('cChoices').hidden=$('cRooms').hidden=true;
  const params=new URLSearchParams({mode:'county',name:nickname(),...settings(),...(code?{code}:{})});
  socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/live?'+params);
  socket.binaryType='arraybuffer';
  let problem;
  socket.onclose=()=>{
    if(playing){playing=false;cancelAnimationFrame(frameID);alert('County disconnected. Return to the county menu to reconnect.');location.reload()}
    else{status(problem||'Public session unavailable.');$('cChoices').hidden=false;socket=null}
  };
  socket.onmessage=e=>{
    if(typeof e.data==='string'){
      const m=JSON.parse(e.data);id=m.id;problem=m.error;return;
    }
    const next=unpackCounty(e.data),me=next.players.find(a=>a.id===id);
    if(!me)return;
    const ack=pending.find(i=>i.seq===me.ack);
    if(ack)ping=Math.round(performance.now()-ack.sent);
    pending=pending.filter(i=>i.seq>me.ack);
    const claimed=playing?g.sites.filter(a=>a.level).length:0;
    g=next;p=me;
    if(playing&&claimed<g.sites.filter(a=>a.level).length)mark=nearest(g.sites,p,a=>!a.level)||mark;
    if(!playing){
      try{enter();overlay('pause')}catch(error){fail(error);socket.close()}
    }else{
      for(const i of pending)if(!i.use&&seat===p.seat)movePerson(g,p,i);
      syncSeat();
    }
  };
}
if(online){
  $('cHost').onclick=()=>connect();
  $('cFind').onclick=async()=>{
    const div=$('cRooms');
    $('cChoices').hidden=true;div.hidden=false;
    div.innerHTML='<button id="cBack">← Back</button>';
    $('cBack').onclick=()=>{div.hidden=true;$('cChoices').hidden=false;status('')};
    status('Searching…');
    try{
      const result=await fetch('/games?county=1',{cache:'no-store'}),{rooms}=await result.json();
      if(div.hidden)return;
      status(rooms.length?'':'No open counties. Open a public game to start one.');
      for(const room of rooms){
        const b=document.createElement('button');
        b.textContent=room.names.join(' · ')+' — '+room.claimed+'/5 claimed';b.onclick=()=>connect(room.code);div.append(b);
      }
    }catch{status('The directory is unavailable.')}
  };
}
function turn(dx,dy){
  const s=.0022*sensitivity*(aim?.6:1);
  pitch=clamp(pitch-dy*s,-1.46,1.46);
  if(p.seat<0)yaw+=dx*s;
  else{look+=dx*s;look=Math.atan2(Math.sin(look),Math.cos(look))}
}
const mouse=mouseLook(turn),cursor=cursorLook(turn);
function reset(){
  mouse.reset();cursor.reset();keys.clear();fire=aim=false;edges={};
}
function resume(){
  reset();mode='play';$('cPause').hidden=$('cMap').hidden=true;$('cHUD').hidden=false;
  setAudio(vol,true);canvas.focus();last=performance.now();elapsed=0;
  if(lockMode==='capture')captureMouse(canvas,()=>mode==='play');
}
function overlay(next){
  mode=next;reset();$('cHUD').hidden=true;
  $('cPause').hidden=mode!=='pause';$('cMap').hidden=mode!=='map';
  $('cPauseTitle').textContent=socket?'PUBLIC · GAME IN PROGRESS':'EXPEDITION PAUSED';
  $('cQuit').textContent=socket?'Leave public county':'Save and exit';
  setAudio(vol,false);if(mode==='pause')save();
  if(document.pointerLockElement===canvas)document.exitPointerLock();
  if(next==='map')updateMap();
}
function updateMap(){
  for(const btn of document.querySelectorAll('[data-site]')){
    const a=g.sites[+btn.dataset.site];
    btn.textContent=a.name+' · '+Math.round(distance(p,a))+' m'+(a.level?' · L'+a.level:'');
    btn.setAttribute('aria-pressed',String(mark?.name===a.name));
  }
  const call=$('cCall');
  call.hidden=!(g.rescue?.until>g.time);
  if(!call.hidden)call.textContent='Rescue · '+g.rescue.name+' · '+Math.ceil(g.rescue.until-g.time)+' s';
  drawMap(g,p,mark,true);
}
for(const b of document.querySelectorAll('[data-site]'))b.onclick=()=>{mark=g.sites[+b.dataset.site];updateMap()};
$('cCall').onclick=()=>{mark=g.rescue;updateMap()};
$('cAtlas').onclick=e=>{
  const r=e.target.getBoundingClientRect();
  mark={name:'Waypoint',x:2000*(e.clientX-r.x)/r.width,z:2000*(e.clientY-r.y)/r.height};updateMap();
};
$('cReturn').onclick=$('cResume').onclick=resume;
$('cQuit').onclick=()=>{
  if(!socket&&!save()&&!confirm('Could not save. Leave anyway?'))return;
  playing=false;socket?.close();location.assign('?county=1');
};
function resize(){
  if(!view)return;
  ratio=$('cQuality').value==='auto'?ratio:+$('cQuality').value;
  view.resize(ratio);
}
$('cQuality').onchange=()=>{write('county-resolution',$('cQuality').value);resize()};
window.addEventListener('resize',resize);window.addEventListener('pagehide',save);
window.addEventListener('blur',()=>{if(playing&&mode==='play')overlay('pause')});
document.addEventListener('pointerlockchange',()=>{
  mouse.reset();cursor.reset();
  if(!document.pointerLockElement&&playing&&mode==='play'&&lockMode==='capture')overlay('pause');
});
document.addEventListener('mousemove',e=>{
  if(mode!=='play')return;
  if(document.pointerLockElement===canvas)mouse.move(e);else cursor.move(e,innerWidth,innerHeight);
});
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onmousedown=e=>{if(mode==='play'){if(!e.button){fire=true;edges.fire=true}if(e.button===2)aim=true}};
window.addEventListener('mouseup',e=>{if(!e.button)fire=false;if(e.button===2)aim=false});
window.addEventListener('keydown',e=>{
  if(!playing)return;
  const k=bindings.resolve(e.code);
  if(!k||e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.repeat)return;
  if(k==='Escape'){e.preventDefault();if(mode==='play')overlay('pause');else if(mode==='map')resume();return}
  if(k==='KeyM'&&mode!=='pause'){e.preventDefault();mode==='map'?resume():overlay('map');return}
  if(mode!=='play')return;
  e.preventDefault();keys.add(k);
  const one={KeyE:'use',KeyK:'recruit',KeyT:'role',KeyB:'service',KeyH:'heal',KeyR:'reload',Space:'jump',KeyF:'fire'}[k];
  if(one)edges[one]=true;
});
window.addEventListener('keyup',e=>keys.delete(bindings.resolve(e.code)));
function syncSeat(){
  if(p.seat!==seat){
    seat=p.seat;look=0;yaw=p.yaw;pitch=p.pitch;
  }
  if(seat>=0)yaw=g.vehicles[seat].yaw+look;
}
function run(){
  const i={seq:++seq,f:+moving(keys,'KeyW')-moving(keys,'KeyS'),r:+moving(keys,'KeyD')-moving(keys,'KeyA'),
    yaw,pitch,look,sprint:keys.has('ShiftLeft'),crouch:keys.has('KeyC'),jump:keys.has('Space'),fire:fire||keys.has('KeyF'),...edges};
  edges={};
  const claimed=g.sites.filter(a=>a.level).length;
  if(socket){
    if(socket.readyState!==1)return;
    socket.send(JSON.stringify(i));i.sent=performance.now();pending.push(i);if(pending.length>8)pending.shift();
    movePerson(g,p,i);
  }else{
    tick(g,{[id]:i});
    if(g.time-lastSave>=10)save();
  }
  syncSeat();
  if(claimed<g.sites.filter(a=>a.level).length){sound('radioOpen');mark=nearest(g.sites,p,s=>!s.level)||mark}
}
function ui(){
  if(mode==='map'){updateMap();return}
  const near=nearest(g.sites,p),v=g.vehicles[p.seat],here=distance(p,near)<near.radius;
  view.labels(g,p,mark,$('cMarks'),fleet);
  const a=action(g,p),n=g.sites.filter(s=>s.level).length;
  draw($('cInfo'),'<b>'+(here?near.name:'Blackpine County')+'</b>'+n+'/5 claimed · '+g.stock+' supplies<br><span>'+
    (night(g.time)?'Night':'Day')+' '+(1+Math.floor(g.time/720))+' · '+g.kills.toLocaleString()+' kills</span>');
  draw($('cHealth'),'<b>'+Math.ceil(p.hp)+' HP</b>'+keyLabel('H')+'  Heal · 1 supply<i style="width:'+p.hp+'%"></i>');
  $('cSquad').textContent=(socket?'CO-OP · '+ping+' ms':'SOLO')+(fps?' · '+fps+' FPS':'')+'\n'+g.players.filter(a=>a!==p).map(a=>a.name+'  '+(a.down?'DOWN':Math.ceil(a.hp)+' HP')).join('\n');
  const weapon=v?fleet[v.kind]:p.reload?'Reloading':'Jackal · '+p.ammo+' / 36';
  draw($('cGear'),'<b>'+weapon+'</b>'+(v?Math.round(Math.abs(v.speed)*3.6)+' km/h · '+Math.ceil(v.fuel)+'% fuel · '+Math.round(v.hp)+'% body'+(flying(v)?'<br>'+Math.round(v.y-ground(p.x,p.z))+' m above ground':''):keyLabel('R')+' Reload · RMB Aim'));
  const d=distance(mark,p),a1=Math.atan2(mark.x-p.x,p.z-mark.z)-yaw,delta=Math.atan2(Math.sin(a1),Math.cos(a1));
  const arrow=Math.abs(delta)<.24?'◆':delta>0?'→':'←';
  if(!g.rescue&&mark?.until)mark=nearest(g.sites,p,s=>!s.level)||near;
  $('cCompass').textContent=arrow+' '+mark.name+' · '+Math.round(d)+' m';
  const text=p.down?'Respawn in '+Math.ceil(p.down)+' s':p.climb?stairs[p.climb.ix].label:flying(v)&&v.y>ground(v.x,v.z)+.6?'':a?keyLabel('E')+'  '+a.label:'';
  $('cPrompt').hidden=!text;$('cPrompt').textContent=text;
  const notice=g.time<p.until?p.msg:g.rescue?.until>g.time&&g.time%20<4?'Distress call · '+g.rescue.name+' · '+Math.ceil(g.rescue.until-g.time)+' s':here&&near.level&&distance(p,near)<8?roles[near.role]+' L'+near.level+' · '+Math.ceil(near.hp)+' HP · '+keyLabel('T')+' Role · '+keyLabel('K')+' Recruit (4)':'';
  $('cNote').hidden=!notice;$('cNote').textContent=notice;
  $('cHelp').textContent=keyLabel('M')+'  Map   ·   '+(v?flying(v)?keyLabel('Space')+' Climb · '+keyLabel('C')+' Descend · Click Air burst':keyLabel('B')+' Repair + fuel (2) · Click Fire':
    keyLabel('E')+' Interact / board  ·  '+keyLabel('Shift')+' Sprint  ·  Click Fire')+'   ·   Esc  Field guide';
  $('cCross').textContent=g.time-p.hit<.16?'✕':v&&flying(v)?'◎':'+';
  drawMap(g,p,mark,false);
}
function frame(now){
  if(!playing)return;
  const wall=Math.max(0,(now-last)*.001),dt=Math.min(wall,.25);last=now;
  try{
    if(mode==='play'||socket){
      if(mode==='play'&&document.pointerLockElement!==canvas)cursor.advance(dt);
      elapsed+=dt;
      while(elapsed>=step){run();elapsed-=step}
      if(mode==='play'){
        view.render(g,p,dt,yaw,pitch,aim||keys.has('KeyO'));
        frames++;clock+=wall;
        if(clock>1){
          fps=Math.max(1,Math.round(frames/clock));clock=frames=0;
          if($('cQuality').value==='auto'){
            const next=clamp(ratio+(fps<42?-.09:fps>57?.04:0),.6,1);
            if(next!==ratio){ratio=next;resize()}
          }
        }
      }
    }
    hud+=dt;if(hud>.085){ui();hud=0}
    frameID=requestAnimationFrame(frame);
  }catch(e){fail(e)}
}
