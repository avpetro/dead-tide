import {market,relays,inMarket,routeMarker} from 'tide/lantern.js';
import {warmArcade} from 'tide/lantern-view.js';
import {streamField} from 'tide/field-materials.js';
import {warmLight} from 'tide/field-light.js';
import {inputClock} from 'tide/input-clock.js';
import {bindings,moving,keyLabel} from 'tide/bindings.js';
import {captureMouse,mouseLook,cursorLook} from 'tide/mouse-look.js';
import {size,places,stairs,nearest,distance,ground,clamp} from 'tide/county-land.js';
import {migrate,step,roles,county,join,tick,action,fleet,flying,movePerson,unpackCounty,night} from 'tide/county-sim.js';
import {countyView} from 'tide/county-view.js';
import {atlas} from 'tide/county-map.js';
import {preferences,openPreferences} from 'tide/settings.js';
import {setAudio,sound,setFeedbackVolume} from 'tide/audio.js';

const $=id=>document.getElementById(id);
function read(k,f){try{return localStorage.getItem('tide-'+k)??f}catch{return f}}
const slot='county-world-2';
const write=(k,v)=>{try{localStorage.setItem('tide-'+k,v);return true}catch{return false}};
let saved;
try{
  const g=JSON.parse(read(slot,read('county-world-1','null')));
  if([1,2].includes(g?.version)&&g.players?.some(p=>!p.bot)&&g.sites.length===5)saved=migrate(g);
}catch{}
const options='<option value="5">Lantern Row</option>'+places.map((p,i)=>'<option value="'+i+'">'+p.name+'</option>').join('');
const slider=(id,name,min,max,v,by)=>'<label><span>'+name+'<output id="'+id+'-out"></output></span><input type="range" id="'+id+'" min="'+min+'" max="'+max+'" step="'+by+'" value="'+v+'"></label>';
const online=location.protocol.startsWith('http');
const controls=()=>'<p>Last Light · Start tram power and collect the clinic kits in either order. Call for rescue at Linden Square and stay inside the circle on foot for 30 seconds.</p>'+
  '<p>'+keyLabel('W')+keyLabel('A')+keyLabel('S')+keyLabel('D')+' or arrows to move · Mouse to look · Click to fire · Right click to aim · '+keyLabel('R')+' to reload</p>'+
  '<p>'+keyLabel('E')+' to interact or board · Walk up stairs or press '+keyLabel('E')+' for a guided climb · '+keyLabel('M')+' to navigate · '+keyLabel('H')+' to heal · '+keyLabel('K')+' to recruit at a shelter</p>'+
  '<p>At your radio, '+keyLabel('T')+' cycles shelter roles. Infirmaries heal, workshops service vehicles, and watch posts extend sentry range.</p>'+
  '<p>Drive with movement keys. Hold forward to take off. '+keyLabel('Space')+' climbs and '+keyLabel('C')+' descends. '+keyLabel('B')+' repairs your ride or returns parked vehicles home at a shelter.</p>';
document.title='Dead Tide v2.4 • Blackpine County';
const dialog=$('dialog'),prefs=preferences(read,true);
setFeedbackVolume(prefs.hitVolume);
document.body.className='county';
document.body.innerHTML=
  '<canvas id="cv" tabindex="0"></canvas>'+
  '<div id="cHUD" hidden><canvas id="cMarks"></canvas><div id="cInfo"></div><div id="cHealth"></div><div id="cGear"></div><div id="cCompass"></div><div id="cSquad"></div>'+
  '<div id="cPrompt"></div><div id="cNote"></div><div id="cCross"></div><div id="cHelp"></div><canvas id="cMini" width="300" height="300"></canvas></div>'+
  '<div id="cMap" hidden><canvas id="cAtlas" width="1000" height="1000"></canvas><aside><h2>Blackpine County</h2>'+
  '<p>960 × 960 m · Tap a destination. Red dots show infected and gold dots show vehicles.</p><button id="cSignal">Last Light · Lantern Row</button>'+
  places.map((s,i)=>'<button data-site="'+i+'">'+s.name+'</button>').join('')+
  '<button id="cCall" hidden></button><button id="cReturn">Return to game</button></aside></div>'+
  '<div id="cStart" class="cScreen"><section><nav><button class="cBack" id="cHome">← Dead Tide</button><button class="cBack" id="opts">Settings</button><button class="cBack" id="controls">Controls</button></nav>'+
  '<div class="cKicker">OPEN WORLD &nbsp; / &nbsp; LAST LIGHT</div><h1>Blackpine<br><em>County</em></h1>'+
  '<div class="cAlpha"><strong>Alpha · Under construction</strong> You may experience lag or bugs.</div>'+
  '<p>Restore power, recover the medical kits and hold Linden Square. Then secure all five shelters.</p>'+
  '<div id="cChoices" class="cStack">'+
  (saved?'<button id="cLoad" class="cPrime">Continue · '+saved.sites.filter(a=>a.level).length+'/5 claimed</button>':'')+
  '<div class="cCols"><label>Call sign<input type="text" id="cName" maxlength="16"></label><label>Solo start<select id="cSpawn">'+options+'</select></label>'+
  slider('cBots','Bots',0,4,1,1)+slider('cTier','Difficulty',1,4,2,1)+slider('cAmount','Infected',500,50000,5000,500)+slider('cDensity','At once',25,1500,100,25)+'</div>'+
  '<button id="cNew" class="cPrime">'+(saved?'New expedition':'Play solo + bots')+' &nbsp; →</button>'+
  (online?'<div class="cCols"><button id="cHost">Open public</button><button id="cFind">Find game</button></div>':'<small>Open the hosted game for public co-op.</small>')+
  '</div><div class="cStack" id="cRooms" hidden></div><span class="cStats" id="cStatus"></span></section></div>'+
  '<div id="cPause" class="cScreen" hidden><section><div class="cKicker" id="cPauseTitle"></div><h2>Field guide</h2><div id="cGuide"></div>'+
  '<p id="cGraphicsHelp" hidden>Software rendering detected. Turn on graphics acceleration in your browser settings and restart the browser to improve frame rate.</p>'+
  '<div class="cCols"><button id="cSettings">Settings</button><button id="cControls">Controls</button></div>'+
  '<span class="cStats" id="cSave"></span><button class="cPrime" id="cResume">Resume</button><button id="cQuit">Save and exit</button></section></div>';

document.body.append(dialog);
const canvas=$('cv'),keys=new Set(),drawMap=atlas($('cAtlas'),$('cMini'));
let crouched=false;
function settingsDialog(type){
  openPreferences(dialog,type,prefs,{save:write,hosted:online,county:true,changed(key){
    if(key==='hitVolume')setFeedbackVolume(prefs.hitVolume);
    if(key==='volume')setAudio(prefs.volume,false);
    if(key==='toggleCrouch')crouched=false;
    if(key==='lowData'&&socket?.readyState===1)socket.send(JSON.stringify({type:'bandwidth',lowData:prefs.lowData}));
    if(['quality','resolution','prioritize'].includes(key))resetScale();
  }});
}
$('opts').onclick=$('cSettings').onclick=()=>settingsDialog('opts');
$('controls').onclick=$('cControls').onclick=()=>settingsDialog('keys');
dialog.onclose=()=>{$('cGuide').innerHTML=controls()};
dialog.onclick=e=>{
  const r=dialog.getBoundingClientRect();
  if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close();
};
let g,p,id,view,socket,playing=false,mode='start',yaw=0,pitch=0,look=0,seat=-1,fire=false,aim=false,edges={},mark=null;
let pingAt=-Infinity,nonce=0,ping;
let last=0,seq=0,pending=[],fps=0,frameMs=0,frames=0,hud=0,clock=0,lastSave=0,ratio=1,frameID;
// Sample movement and send input independently of slow GPU frames, as
// in the arenas. The animation loop and timer consume one shared clock.
const steps=inputClock(step,()=>{
  if(!playing)return;
  try{run()}catch(error){fail(error)}
});
const draw=(el,html)=>{if(el.lastHTML!==html){el.innerHTML=html;el.lastHTML=html}};
const text=(id,value)=>{const e=$(id);if(e.textContent!==value)e.textContent=value};
const status=s=>$('cStatus').textContent=s;
// Decode while the player chooses a starting point. Keep the start on a
// real click for pointer capture. Slow or offline fetches may finish later.
const starts=['cNew','cLoad','cHost','cFind'].map($).filter(Boolean);
for(const button of starts)button.disabled=true;
status('Loading scenery…');
Promise.all([warmArcade(),Promise.race([Promise.allSettled([streamField(),warmLight()]),new Promise(resolve=>setTimeout(resolve,5000))])]).then(()=>{
  for(const button of starts)button.disabled=false;
  status('');
}).catch(e=>{
  console.error(e);status('District download interrupted. ');
  const retry=document.createElement('button');retry.textContent='Retry';
  retry.onclick=()=>location.reload();$('cStatus').append(retry);
});
const nickname=()=>$('cName').value.replace(/[^a-zA-Z0-9 _.-]/g,'').trim()||'Survivor';
$('cName').value=read('name','').slice(0,16);
$('cHome').onclick=()=>location.assign(location.pathname);
const sliders=['cBots','cTier','cAmount','cDensity'];
for(const k of sliders)$(k).value=read(k,$(k).value);
function syncSliders(){
    if(online)$('cHost').textContent=+$('cBots').value===4?'Open public · 3 bots':'Open public';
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
  mark=(inMarket(p.x,p.z)&&routeMarker(g,p))||nearest(g.sites,p,a=>!a.level)||g.sites[0];
  write('name',nickname());
  view=countyView(canvas,g,prefs);
  $('cGraphicsHelp').hidden=!view.software;
  resetScale();
  $('cStart').hidden=true;playing=true;resume();
  frameID=requestAnimationFrame(frame);
}
function fail(e){
  console.error(e);playing=false;steps.stop();cancelAnimationFrame(frameID);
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
      for(let i=0;i<+$('cBots').value;i++)join(g,['Mara','Jay','Ellis','Rae'][i],true,spawn);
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
  const params=new URLSearchParams({mode:'county',name:nickname(),lowData:+prefs.lowData,...settings(),bots:Math.min(3,+$('cBots').value),...(code?{code}:{})});
  socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/live?'+params);
  socket.binaryType='arraybuffer';
  let problem;
  socket.onclose=()=>{
    if(playing){playing=false;steps.stop();cancelAnimationFrame(frameID);alert('County disconnected. Return to the county menu to reconnect.');location.reload()}
    else{status(problem||'Public session unavailable.');$('cChoices').hidden=false;socket=null}
  };
  socket.onmessage=e=>{
    if(typeof e.data==='string'){
      const m=JSON.parse(e.data);
      if(m.type==='pong'){
        if(m.nonce===nonce)ping=Math.round(performance.now()-pingAt);
        return;
      }
      id=m.id;problem=m.error;return;
    }
    const next=unpackCounty(e.data),me=next.players.find(a=>a.id===id);
    if(!me)return;
    pending=pending.filter(i=>i.seq>me.ack);
    const claimed=playing?g.sites.filter(a=>a.level).length:0;
    g=next;p=me;
    if(playing)view.snapshot(g);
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
  const s=.0022*prefs.sensitivity*((aim||keys.has('KeyO'))?.6*prefs.adsSpeed:1);
  pitch=clamp(pitch-dy*s,-1.46,1.46);
  if(p.seat<0)yaw+=dx*s;
  else{look+=dx*s;look=Math.atan2(Math.sin(look),Math.cos(look));yaw=g.vehicles[p.seat].yaw+look}
}
const mouse=mouseLook(turn),cursor=cursorLook(turn);
function reset(){
  mouse.reset();cursor.reset();keys.clear();fire=aim=false;edges={};
}
function resume(){
  reset();mode='play';$('cPause').hidden=$('cMap').hidden=true;$('cHUD').hidden=false;
  setAudio(prefs.volume,true);canvas.focus();last=performance.now();steps.start();
  if(prefs.lookMode==='capture')captureMouse(canvas,()=>mode==='play');
}
function overlay(next){
  mode=next;reset();if(!socket)steps.stop();$('cHUD').hidden=true;
  $('cPause').hidden=mode!=='pause';$('cMap').hidden=mode!=='map';
  if(mode==='pause')$('cGuide').innerHTML=controls();
  $('cPauseTitle').textContent=socket?'PUBLIC · GAME IN PROGRESS':'EXPEDITION PAUSED';
  $('cQuit').textContent=socket?'Leave public county':'Save and exit';
  setAudio(prefs.volume,false);if(mode==='pause')save();
  if(document.pointerLockElement===canvas)document.exitPointerLock();
  if(next==='map')updateMap();
}
function updateMap(){
  for(const btn of document.querySelectorAll('[data-site]')){
    const a=g.sites[+btn.dataset.site];
    btn.textContent=a.name+' · '+Math.round(distance(p,a))+' m'+(a.level?' · L'+a.level:'');
    btn.setAttribute('aria-pressed',String(mark?.name===a.name));
  }
  $('cSignal').textContent=g.signal.mask===7?'Lantern Row · Rescued':'Last Light · Lantern Row';
  $('cSignal').setAttribute('aria-pressed',String(!!mark.signal));
  const call=$('cCall');
  call.hidden=!(g.rescue?.until>g.time);
  if(!call.hidden)call.textContent='Rescue · '+g.rescue.name+' · '+Math.ceil(g.rescue.until-g.time)+' s';
  drawMap(g,p,mark,true);
}
for(const b of document.querySelectorAll('[data-site]'))b.onclick=()=>{mark=g.sites[+b.dataset.site];updateMap()};
$('cSignal').onclick=()=>{mark=routeMarker(g,p)||market;updateMap()};
$('cCall').onclick=()=>{mark=g.rescue;updateMap()};
$('cAtlas').onclick=e=>{
  const r=e.target.getBoundingClientRect();
  mark={name:'Waypoint',x:size*(e.clientX-r.x)/r.width,z:size*(e.clientY-r.y)/r.height};updateMap();
};
$('cReturn').onclick=$('cResume').onclick=resume;
$('cQuit').onclick=()=>{
  if(!socket&&!save()&&!confirm('Could not save. Leave anyway?'))return;
  playing=false;steps.stop();socket?.close();location.assign('?county=1');
};
let fast=0;
function resetScale(){
  // Begin within the adaptive range on software drivers so the first few
  // large frames don't queue up. Respect every fixed resolution selection.
  ratio=prefs.resolution||(view?.software&&prefs.quality<2 ? .65 : 1);
  fast=frames=clock=0;
  resize();
}
function resize(){view?.resize(ratio)}
window.addEventListener('resize',resize);window.addEventListener('pagehide',save);
window.addEventListener('blur',()=>{if(playing&&mode==='play')overlay('pause')});
document.addEventListener('pointerlockchange',()=>{
  mouse.reset();cursor.reset();
  if(!document.pointerLockElement&&playing&&mode==='play'&&prefs.lookMode==='capture')overlay('pause');
});
document.addEventListener('mousemove',e=>{
  if(mode!=='play')return;
  if(document.pointerLockElement===canvas)mouse.move(e);else cursor.move(e,innerWidth,innerHeight);
});
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onmousedown=e=>{if(mode==='play'){if(!e.button){fire=true;edges.tap=edges.fire=true;steps.press()}if(e.button===2)aim=true}};
window.addEventListener('mouseup',e=>{if(!e.button)fire=false;if(e.button===2)aim=false});
window.addEventListener('keydown',e=>{
  if(!playing||dialog.open)return;
  const k=bindings.resolve(e.code);
  if(!k||e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.repeat)return;
  if(k==='Escape'){e.preventDefault();if(mode==='play')overlay('pause');else if(mode==='map')resume();return}
  if(k==='KeyM'&&mode!=='pause'){e.preventDefault();mode==='map'?resume():overlay('map');return}
  if(mode!=='play')return;
  e.preventDefault();keys.add(k);
  if(k==='KeyC'&&p.seat<0&&prefs.toggleCrouch)crouched=!crouched;
  if(k==='ShiftLeft')crouched=false;
  const one={KeyE:'use',KeyK:'recruit',KeyT:'role',KeyB:'service',KeyH:'heal',KeyR:'reload',Space:'jump',KeyF:'fire'}[k];
  if(one){edges[one]=true;if(one==='fire')edges.tap=true;steps.press()}
});
window.addEventListener('keyup',e=>keys.delete(bindings.resolve(e.code)));
function syncSeat(){
  if(p.seat!==seat){
    seat=p.seat;look=0;crouched=false;yaw=p.yaw;pitch=p.pitch;
  }
  if(seat>=0)yaw=g.vehicles[seat].yaw+look;
}
function run(){
  if(socket&&socket.bufferedAmount>16384)return;
  const f=+moving(keys,'KeyW')-moving(keys,'KeyS');
  const crouch=p.seat<0&&prefs.toggleCrouch?crouched:keys.has('KeyC');
  const i={seq:++seq,f,r:+moving(keys,'KeyD')-moving(keys,'KeyA'),
    yaw,pitch,look,sprint:!crouch&&(keys.has('ShiftLeft')||prefs.autoSprint&&f>0),crouch,jump:keys.has('Space'),fire:fire||keys.has('KeyF'),...edges};
  edges={};
  const claimed=g.sites.filter(a=>a.level).length;
  if(socket){
    if(socket.readyState!==1)return;
    // Time a direct echo so the 5/10 Hz snapshot interval isn't reported
    // as network latency when the player toggles low bandwidth.
    if(prefs.showFPS&&performance.now()-pingAt>=2000){
      pingAt=performance.now();
      socket.send(JSON.stringify({type:'ping',nonce:++nonce}));
    }
    view.predict(p,i);
    socket.send(JSON.stringify(i));pending.push(i);if(pending.length>8)pending.shift();
    movePerson(g,p,i);
  }else{
    tick(g,{[id]:i});
    view.snapshot(g);
    if(g.time-lastSave>=10)save();
  }
  syncSeat();view.moved(g,p);
  if(claimed<g.sites.filter(a=>a.level).length){sound('radioOpen');mark=nearest(g.sites,p,s=>!s.level)||mark}
}
function ui(){
  const mission=g.signal;
  if(mark.signal)mark=routeMarker(g,p)||nearest(g.sites,p,s=>!s.level)||g.sites[0];
  if(mode==='map'){updateMap();return}
  const near=nearest(g.sites,p),v=g.vehicles[p.seat],here=distance(p,near)<near.radius;
  view.labels(g,p,mark,$('cMarks'),fleet);
  const a=action(g,p),n=g.sites.filter(s=>s.level).length;
  const local=inMarket(p.x,p.z);
  const job=mission.started?(distance(p,relays[2])>14||p.seat>=0||p.down||p.y>=2?'Regroup on foot · 14 m':'Hold the square')+' · '+Math.ceil(30-mission.held)+' s':
    mission.mask===3?'Call for rescue':mission.mask===1?'Find medical kits':mission.mask===2?'Restore tram power':'Power + medical kits';
  draw($('cInfo'),'<b>'+(local?market.name:here?near.name:'Blackpine County')+'</b>'+n+'/5 claimed · '+g.stock+' supplies<br><span>'+
    (night(g.time)?'Night':'Day')+' '+(1+Math.floor(g.time/720))+' · '+g.kills.toLocaleString()+' kills</span>'+((local||mark.signal)&&mission.mask!==7?'<div id="cTask">LAST LIGHT<br>'+job+'</div>':''));
  draw($('cHealth'),'<b>'+Math.ceil(p.hp)+' HP</b>'+keyLabel('H')+'  Heal · 1 supply<i style="width:'+p.hp+'%"></i>');
  text('cSquad',(socket?'CO-OP':'SOLO')+(prefs.showFPS&&fps?' · '+fps+' FPS'+(socket&&ping!=null?' · '+ping+' ms':'')+'\n'+canvas.width+' × '+canvas.height+' · '+frameMs+' ms/frame':'')+'\n'+g.players.filter(a=>a!==p).map(a=>a.name+'  '+(a.down?'DOWN':Math.ceil(a.hp)+' HP')).join('\n'));
  const weapon=v?fleet[v.kind]:p.reload?'Reloading':'Jackal · '+p.ammo+' / 36';
  draw($('cGear'),'<b>'+weapon+'</b>'+(v?Math.round(Math.abs(v.speed)*3.6)+' km/h · '+Math.ceil(v.fuel)+'% fuel · '+Math.round(v.hp)+'% body'+(flying(v)?'<br>'+Math.round(v.y-ground(p.x,p.z))+' m above ground':''):keyLabel('R')+' Reload · RMB Aim'));
  const d=distance(mark,p),a1=Math.atan2(mark.x-p.x,p.z-mark.z)-yaw,delta=Math.atan2(Math.sin(a1),Math.cos(a1));
  const arrow=Math.abs(delta)<.24?'◆':delta>0?'→':'←';
  if(!g.rescue&&mark?.until)mark=nearest(g.sites,p,s=>!s.level)||near;
  text('cCompass',arrow+' '+mark.name+' · '+Math.round(d)+' m');
  const prompt=p.down?'Respawn in '+Math.ceil(p.down)+' s':p.climb?stairs[p.climb.ix].label:v?'':a?keyLabel('E')+'  '+a.label:'';
  $('cPrompt').hidden=!prompt;text('cPrompt',prompt);
  const notice=g.time<p.until?p.msg:g.rescue?.until>g.time&&g.time%20<4?'Distress call · '+g.rescue.name+' · '+Math.ceil(g.rescue.until-g.time)+' s':here&&near.level&&distance(p,near)<8?roles[near.role]+' L'+near.level+' · '+Math.ceil(near.hp)+' HP · '+keyLabel('T')+' Role · '+keyLabel('K')+' Recruit (4)':'';
  $('cNote').hidden=!notice;text('cNote',notice);
  text('cHelp',keyLabel('M')+'  Map   ·   '+(v?keyLabel('E')+(flying(v)&&v.y>ground(v.x,v.z)+.6?' Land to exit · ':' Exit · ')+(flying(v)?keyLabel('Space')+' Climb · '+keyLabel('C')+' Descend · Click Air burst':keyLabel('B')+' Repair + fuel (2) · Click Fire'):
    keyLabel('E')+' Interact / board  ·  '+keyLabel('Shift')+' Sprint  ·  Click Fire')+'   ·   Esc  Field guide');

  drawMap(g,p,mark,false);
}
function frame(now){
  if(!playing)return;
  const wall=Math.max(0,(now-last)*.001),dt=Math.min(wall,.25);last=now;
  try{
    if(mode==='play'||socket){
      if(mode==='play'&&document.pointerLockElement!==canvas)cursor.advance(dt);
      steps.pump();
      if(!playing)return;
      if(mode==='play'){
        view.render(g,p,dt,yaw,pitch,aim||keys.has('KeyO'));
        const cross=$('cCross');
        const icon=g.time-p.hit<.16?'hit':flying(g.vehicles[p.seat])?'air':'';
        if(cross.className!==icon)cross.className=icon;
        frames++;clock+=wall;
        if(clock>1){
          frameMs=Math.round(1000*clock/frames);
          fps=Math.max(1,Math.round(frames/clock));clock=frames=0;
          if(!prefs.resolution&&(prefs.quality<2||prefs.prioritize)){
            fast=fps>=57?fast+1:0;
            const next=clamp(ratio+(fps<30?-.18:fps<45?-.09:fast>=4?.05:0),.6,1);
            if(fast>=4)fast=0;
            if(next!==ratio){ratio=next;resize()}
          }
        }
      }
    }
    hud+=dt;if(mode!=='pause'&&hud>.085){ui();hud=0}
    frameID=requestAnimationFrame(frame);
  }catch(e){fail(e)}
}
