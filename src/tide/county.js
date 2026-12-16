import {routes,dispatch,itinerary} from 'tide/lifeline.js';
import {market,relays,inMarket,routeMarker} from 'tide/lantern.js';
import {streamFleet} from 'tide/field-fleet.js';
import {warmArcade} from 'tide/lantern-view.js';
import {streamField} from 'tide/field-materials.js';
import {warmLight} from 'tide/field-light.js';
import {inputClock} from 'tide/input-clock.js';
import {bindings,moving,keyLabel} from 'tide/bindings.js';
import {captureMouse,mouseLook,cursorLook} from 'tide/mouse-look.js';
import {size,places,stairs,nearest,distance,ground,clamp} from 'tide/county-land.js';
import {tuneCounty,step,roles,county,join,tick,action,fleet,flying,movePerson,unpackCounty,night} from 'tide/county-sim.js';
import {countyView} from 'tide/county-view.js';
import {atlas} from 'tide/county-map.js';
import {fieldKits} from 'tide/field-kits.js';
import {expeditions,objective} from 'tide/expeditions.js';
import {setAudio,sound} from 'tide/audio.js';

const $=id=>document.getElementById(id);
let warm;
export function prepareField(){
  return warm??=Promise.all([warmArcade(),streamFleet(),Promise.race([Promise.allSettled([streamField(),warmLight()]),new Promise(resolve=>setTimeout(resolve,5000))])]);
}

// The main client owns all navigation, preferences, customization and
// squad screens. This module only mounts the field canvas and in-game HUD.
export function startField({config,prefs,dialog,showPlay,pause,room,complete}){
document.body.classList.add('county');
document.body.insertAdjacentHTML('beforeend',
  '<canvas id="cv" tabindex="0"></canvas>'+
  '<div id="cHUD" hidden><canvas id="cMarks"></canvas><div id="cInfo"></div><div id="cHealth"></div><div id="cGear"></div><div id="cCompass"></div><div id="cSquad"></div>'+
  '<div id="cPrompt"></div><div id="cNote"></div><div id="cCross"></div><div id="cHelp"></div><canvas id="cMini" width="300" height="300"></canvas></div>'+
  '<div id="cMap" hidden><canvas id="cAtlas" width="1000" height="1000"></canvas><aside><h2 id="cRegion">Blackpine County</h2>'+
  '<p>Tap a blue diamond to track Lifeline. Green crosses mark supplies. Gold dots mark vehicles.</p><button id="cLine"></button><button id="cSignal">Last Light · Lantern Row</button>'+
  places.map((s,i)=>'<button data-site="'+i+'">'+s.name+'</button>').join('')+
  '<button id="cCall" hidden></button><button id="cReturn">Return to game</button></aside></div>');
const canvas=$('cv'),keys=new Set(),drawMap=atlas($('cAtlas'),$('cMini'));
let crouched=false,closing=false,lastRoom='';
let g,p,id,view,socket,playing=false,mode='start',yaw=0,pitch=0,look=0,seat=-1,fire=false,aim=false,edges={},mark=null;
let mount,carried=0,completed=0;
let pingAt=-Infinity,nonce=0,ping;
let last=0,seq=0,pending=[],fps=0,frameMs=0,frames=0,hud=0,clock=0,ratio=1,frameID;
// Sample movement and send input independently of slow GPU frames, as
// in the arenas. The animation loop and timer consume one shared clock.
const steps=inputClock(step,()=>{
  if(!playing)return;
  try{run()}catch(error){fail(error)}
});
const draw=(el,html)=>{if(el.lastHTML!==html){el.innerHTML=html;el.lastHTML=html}};
const text=(id,value)=>{const e=$(id);if(e.textContent!==value)e.textContent=value};

function send(m){if(socket?.readyState===1)socket.send(JSON.stringify(m))}
function enter(){
  id=p.id;seat=p.seat;yaw=p.yaw;pitch=p.pitch;
  prefs.finish=p.finish||config.finish;
  mark=objective(g,p)||(inMarket(p.x,p.z)&&routeMarker(g,p))||itinerary(g,p)||nearest(g.sites,p,a=>!a.level)||g.sites[0];
  $('cRegion').textContent=expeditions[g.mode].name;
  if(g.mission)$('cRegion').nextElementSibling.textContent=expeditions[g.mode].summary;
  view=countyView(canvas,g,prefs);
  resetScale();playing=true;resume();
  frameID=requestAnimationFrame(frame);
}
function stop(){
  closing=true;playing=false;steps.stop();cancelAnimationFrame(frameID);socket?.close();
  if(document.pointerLockElement===canvas)document.exitPointerLock();
  view?.quiet();setAudio(prefs.volume,false);
}
function quit(){stop();location.assign(location.pathname)}
function fail(error){console.error(error);stop();alert('Could not run the match. '+error.message);quit()}
function begin(){
  if(config.solo){
    g=county({...config,mode:config.field});
    p=join(g,config.name,false,config.spawn,config.kit);
    p.finish=config.finish;
    for(let i=0;i<config.bots;i++)join(g,['Mara','Jay','Ellis','Rae'][i],true,config.spawn);
    enter();return;
  }
  const params=new URLSearchParams({...config,mode:'county',lobby:1,lowData:+prefs.lowData});
  socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/live?'+params);
  socket.binaryType='arraybuffer';
  let problem;
  socket.onclose=()=>{
    if(!closing){alert(problem||'Public match disconnected.');quit()}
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
    if(next.lobby){
      g=next;p=me;
      const key=JSON.stringify([g.players,g.ready,g.host]);
      if(key!==lastRoom){lastRoom=key;room(g,id,send)}
      return;
    }
    pending=pending.filter(i=>i.seq>me.ack);
    const claimed=playing?g.sites.filter(a=>a.level).length:0;
    g=next;p=me;
    if(playing)view.snapshot(g);
    if(playing&&mark?.job==null&&claimed<g.sites.filter(a=>a.level).length)mark=nearest(g.sites,p,a=>!a.level)||mark;
    if(!playing){
      try{enter()}catch(error){fail(error)}
    }else{
      for(const i of pending)if(!i.use&&seat===p.seat)movePerson(g,p,i);
      syncSeat();
    }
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
  reset();mode='play';showPlay();$('cMap').hidden=true;$('cHUD').hidden=false;
  setAudio(prefs.volume,true);canvas.focus();last=performance.now();steps.start();
  if(prefs.lookMode==='capture')captureMouse(canvas,()=>mode==='play');
}
function overlay(next){
  mode=next;reset();if(!socket)steps.stop();$('cHUD').hidden=true;
  $('cMap').hidden=mode!=='map';
  view.quiet();setAudio(prefs.volume,false);
  if(document.pointerLockElement===canvas)document.exitPointerLock();
  if(next==='map')updateMap();
  if(next==='pause')pause(g,id,values=>socket?send({type:'tune',...values}):tuneCounty(g,values));
}
function updateMap(){
  for(const btn of document.querySelectorAll('[data-site]')){
    const a=g.sites[+btn.dataset.site];
    btn.hidden=!!g.mission;btn.textContent=a.name+' · '+Math.round(distance(p,a))+' m'+(a.level?' · L'+a.level:'');
    btn.setAttribute('aria-pressed',String(mark?.name===a.name));
  }
  const next=itinerary(g,p,mark?.job),line=$('cLine');
  line.hidden=!!g.mission;line.disabled=!next;
  line.textContent=next?'Lifeline · '+routes[next.job].name:'Lifeline · Evacuated';
  line.setAttribute('aria-pressed',String(mark?.job!=null));
  $('cSignal').hidden=!!g.mission;
  $('cSignal').textContent=g.signal.mask===7?'Lantern Row · Rescued':'Last Light · Lantern Row';
  $('cSignal').setAttribute('aria-pressed',String(!!mark.signal));
  const call=$('cCall');
  call.hidden=!(g.rescue?.until>g.time);
  if(!call.hidden)call.textContent='Rescue · '+g.rescue.name+' · '+Math.ceil(g.rescue.until-g.time)+' s';
  drawMap(g,p,mark,true);
}
for(const b of document.querySelectorAll('[data-site]'))b.onclick=()=>{mark=g.sites[+b.dataset.site];updateMap()};
$('cLine').onclick=()=>{mark=itinerary(g,p,mark.job)||mark;updateMap()};
$('cSignal').onclick=()=>{mark=routeMarker(g,p)||market;updateMap()};
$('cCall').onclick=()=>{mark=g.rescue;updateMap()};
$('cAtlas').onclick=e=>{
  if(g.mission)return;
  const r=e.target.getBoundingClientRect();
  for(let i=0;i<routes.length;i++){
    const a=dispatch(g,i);
    if(a&&distance(a,{x:size*(e.clientX-r.x)/r.width,z:size*(e.clientY-r.y)/r.height})<15){mark=a;updateMap();return}
  }
  mark={name:'Waypoint',x:size*(e.clientX-r.x)/r.width,z:size*(e.clientY-r.y)/r.height};updateMap();
};

$('cReturn').onclick=resume;
let fast=0;
function resetScale(){
  // Begin within the adaptive range on software drivers so the first few
  // large frames don't queue up. Respect every fixed resolution selection.
  ratio=prefs.resolution||(view?.software&&prefs.quality<2 ? .65 : 1);
  fast=frames=clock=0;
  resize();
}
function resize(){view?.resize(ratio)}
window.addEventListener('resize',resize);window.addEventListener('pagehide',stop);
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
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
  if(k==='Escape'){e.preventDefault();if(mode==='play')overlay('pause');else if(mode==='map'||mode==='pause')resume();return}
  if(k==='KeyM'&&mode!=='pause'){e.preventDefault();mode==='map'?resume():overlay('map');return}
  if(mode!=='play')return;
  e.preventDefault();keys.add(k);
  if(k==='KeyC'&&p.seat<0&&prefs.toggleCrouch)crouched=!crouched;
  if(k==='ShiftLeft')crouched=false;
  const one={KeyE:'use',KeyK:'recruit',KeyY:'role',KeyT:'kit',KeyB:'service',KeyH:'heal',KeyR:'reload',Space:'jump',KeyF:'fire'}[k];
  if(one){edges[one]=true;if(one==='fire')edges.tap=true;steps.press()}
});
window.addEventListener('keyup',e=>keys.delete(bindings.resolve(e.code)));
function syncSeat(){
  if(mount!==p.mount){mount=p.mount;yaw=p.yaw;pitch=p.pitch}
  if(mount!=null){yaw=p.yaw;pitch=p.pitch}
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
  }
  syncSeat();view.moved(g,p);
  if(claimed<g.sites.filter(a=>a.level).length){sound('radioOpen');if(mark.job==null)mark=nearest(g.sites,p,s=>!s.level)||mark}
}
function ui(){
  const mission=g.signal,m=g.mission;
  if(m)mark=objective(g,p)||mark;
  if(g.line){
    const picked=g.line.cargo&~carried;
    if(picked&&p.msg&&g.time<p.until){
      const active=routes.findIndex((r,i)=>(picked&1<<i)&&distance(r.pickup,p)<6);
      if(active>=0)mark=dispatch(g,active)||mark;
    }
    if(g.line.done!==completed)sound('radioOpen',.65);
    carried=g.line.cargo;completed=g.line.done;
    if(mark.job!=null)mark=itinerary(g,p,mark.job)||nearest(g.sites,p,s=>!s.level)||g.sites[0];
  }
  if(mark.signal)mark=routeMarker(g,p)||itinerary(g,p)||nearest(g.sites,p,s=>!s.level)||g.sites[0];
  if(mode==='map'){updateMap();return}
  const near=nearest(g.sites,p),v=g.vehicles[p.seat],here=distance(p,near)<near.radius;
  view.labels(g,p,mark,$('cMarks'),fleet);
  const a=action(g,p),n=g.sites.filter(s=>s.level).length;
  const local=inMarket(p.x,p.z);
  const job=mission.started?(distance(p,relays[2])>14||p.seat>=0||p.down||p.y>=2?'Regroup on foot · 14 m':'Hold the square')+' · '+Math.ceil(30-mission.held)+' s':
    mission.mask===3?'Call for rescue':mission.mask===1?'Find medical kits':mission.mask===2?'Restore tram power':'Power + medical kits';
  let task=(local||mark.signal)&&mission.mask!==7?'<div id="cTask">LAST LIGHT · M for Lifeline<br>'+job+'</div>':'';
  if(mark.job!=null){
    const route=routes[mark.job],remaining=Math.ceil(route.seconds-g.line.held[mark.job]);
    const away=distance(mark,p)>12||Math.abs(mark.y-p.y)>=2.4||p.seat>=0||p.down;
    const detail=mark.active?(away?'Return on foot':'Hold position')+' · '+remaining+' s':mark.name;
    const step=mark.job===4?'Finale':((completed&1)+(completed>>1&1)+(completed>>2&1)+(completed>>3&1))+'/4';
    task='<div id="cTask" class="lifeline">LIFELINE · '+step+'<br>'+route.name+' · '+detail+'</div>';
  }
  draw($('cInfo'),'<b>'+(local?market.name:here?near.name:'Blackpine County')+'</b>'+n+'/5 claimed · '+g.stock+' supplies<br><span>'+
    (night(g.time)?'Night':'Day')+' '+(1+Math.floor(g.time/720))+' · '+g.kills.toLocaleString()+' kills</span>'+task);
  if(m){
    const rail=g.mode==='rail';
    const work=m.arrived?(m.departed?'Departing':p.aboard?'Waiting for squad':'Board · '+Math.ceil(m.left)+' s'):
      m.started?'Hold '+(rail?'the platform':'the roof')+' · '+Math.ceil(25-m.held)+' s':
      (rail?'Switches ':'Households ')+[1,2,4].filter(bit=>bit&m.mask).length+(rail?'/2':'/3');
    draw($('cInfo'),'<b>'+expeditions[g.mode].name+'</b>'+work+' · '+g.kills+' kills');
  }
  draw($('cHealth'),'<b>'+Math.ceil(p.hp)+' HP</b>'+keyLabel('H')+'  Heal · '+g.stock+' supplies &nbsp; '+keyLabel('T')+'  '+fieldKits[p.kit].name+(p.kitAt>g.time?' '+Math.ceil(p.kitAt-g.time)+'s':'')+'<i style="width:'+p.hp+'%"></i>');
  text('cSquad',(socket?'CO-OP':'SOLO')+(prefs.showFPS&&fps?' · '+fps+' FPS'+(socket&&ping!=null?' · '+ping+' ms':'')+'\n'+canvas.width+' × '+canvas.height+' · '+frameMs+' ms/frame':'')+'\n'+g.players.filter(a=>a!==p).map(a=>a.name+(a.bot&&a.job?' · '+a.job:'')+'  '+(a.down?'DOWN':Math.ceil(a.hp)+' HP')).join('\n'));
  const weapon=p.mount!=null?'Window sentry':v?(v.burning?'ON FIRE · '+fleet[v.kind]:fleet[v.kind]):p.reload?'Reloading':'Jackal · '+p.ammo+' / 36';
  draw($('cGear'),'<b>'+weapon+'</b>'+(v?Math.round(Math.abs(v.speed)*3.6)+' km/h · '+Math.ceil(v.fuel)+'% fuel · '+Math.round(v.hp)+'% body'+(flying(v)?'<br>'+Math.round(v.y-ground(p.x,p.z))+' m above ground':''):p.mount!=null?'Mounted · Move to leave':keyLabel('R')+' Reload · RMB Aim'));
  const d=distance(mark,p),a1=Math.atan2(mark.x-p.x,p.z-mark.z)-yaw,delta=Math.atan2(Math.sin(a1),Math.cos(a1));
  const arrow=Math.abs(delta)<.24?'◆':delta>0?'→':'←';
  if(!g.rescue&&mark?.until)mark=nearest(g.sites,p,s=>!s.level)||near;
  text('cCompass',arrow+' '+mark.name+' · '+Math.round(d)+' m');
  const stairsLabel=p.climb&&stairs[p.climb.ix].label;
  const climbing=stairsLabel==='Skybridge'&&p.climb.t<2?
    (p.climb.stop?'Stopping at refuge':keyLabel('E')+'  Stop at refuge'):stairsLabel;
  const prompt=p.down?'Respawn in '+Math.ceil(p.down)+' s':p.climb?climbing:v?'':a?keyLabel('E')+'  '+a.label:'';
  $('cPrompt').hidden=!prompt;text('cPrompt',prompt);
  const [left,right,top,bottom]=expeditions[g.mode].bounds;
  const edge=Math.min(p.x-left,right-p.x,p.z-top,bottom-p.z);
  const notice=edge<3&&!p.aboard?'Area boundary · Turn back':g.time<p.until?p.msg:g.rescue?.until>g.time&&g.time%20<4?'Distress call · '+g.rescue.name+' · '+Math.ceil(g.rescue.until-g.time)+' s':here&&near.level&&distance(p,near)<8?roles[near.role]+' L'+near.level+' · '+Math.ceil(near.hp)+' HP · '+keyLabel('Y')+' Role · '+keyLabel('K')+' Recruit (4)':'';
  $('cNote').hidden=!notice;text('cNote',notice);
  text('cHelp',keyLabel('M')+'  Map   ·   '+(v?keyLabel('E')+(flying(v)&&v.y>ground(v.x,v.z)+.6?' Land to exit · ':' Exit · ')+(flying(v)?keyLabel('Space')+' Climb · '+keyLabel('C')+' Descend · Click Air burst':keyLabel('B')+' Repair + fuel ('+(g.line?.done&1?1:2)+') · Click Fire'):
    keyLabel('E')+' Interact / board  ·  '+keyLabel('Shift')+' Sprint  ·  Click Fire')+'   ·   Esc  Pause');

  drawMap(g,p,mark,false);
}
function frame(now){
  if(!playing)return;
  const wall=Math.max(0,(now-last)*.001),dt=Math.min(wall,.25);last=now;
  try{
    if(g.mission&&g.victory){
      overlay('over');stop();complete(g);return;
    }
    if(mode==='play'||socket){
      if(mode==='play'&&document.pointerLockElement!==canvas)cursor.advance(dt);
      steps.pump();
      if(!playing)return;
      if(mode==='play'){
        view.render(g,p,dt,yaw,pitch,aim||keys.has('KeyO'));
        const cross=$('cCross');
        const icon=g.time-p.hit<.16?(p.lethal?'hit lethal':'hit'):flying(g.vehicles[p.seat])?'air':'';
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

begin();
return {send,resume,quit,changed(key){
  if(key==='lowData')send({type:'bandwidth',lowData:prefs.lowData});
  if(key==='toggleCrouch')crouched=false;
  if(['quality','resolution','prioritize','visibility'].includes(key))resetScale();
}};
}
