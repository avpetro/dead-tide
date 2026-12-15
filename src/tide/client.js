import {squadRoom,closeSquadRoom} from 'tide/squad-room.js';
import {posts} from 'tide/holdouts.js';
import {prepareBosses} from 'tide/warden.js';
import {bindKeep,keepOpen,keepClick,keepKey,closeKeep} from 'tide/keep-ui.js';
import {inputClock} from 'tide/input-clock.js';
import {bindRanges,difficultySlider,swarmSliders,describeSwarm} from 'tide/wave-controls.js';
import {front,hordeButtons} from 'tide/front.js';
import {finishStudio} from 'tide/studio.js';
import {setupEmotes} from 'tide/emotes.js';
import {showGames} from 'tide/lobbies.js';
import {weekly,difficultyInfo,resupplySeconds,breakClock,hordeSizes} from 'tide/schedule.js';
import {waveSize} from 'tide/campaign.js';
import {records,summary,resultTitle,startLog,logStep,logAck,logRecovery,interrupted} from 'tide/ledger.js';
import {resetView,overlay} from 'tide/compass.js';
import {Spectator,spectatorLook,cycleKey,resetLifeControls} from 'tide/spectator.js';
import {serverLink} from 'tide/connection.js';
import {district} from 'tide/ruins.js';
import {storeFor} from 'tide/stores.js';
import {footprint} from 'tide/loadouts.js';
import {archive,journalCount,journalHTML} from 'tide/trail.js';
import {wheelSlot,selectSlot,nextSlot} from 'tide/controls.js';
import {GuestCamera,rememberInput} from 'tide/smoothing.js';
import {GuestActions,guestView,advanceView} from 'tide/guest-actions.js';
import {drawAtlas} from 'tide/atlas.js';
import {surveyHTML,mountSurvey} from 'tide/survey.js';
import {startShop} from 'tide/shop.js';
import {syncWindowPanels,DT,move,clamp,arenaFor,solids,dist,sameLevel,clear,nearRescue,startingCredits,guns} from 'tide/shared.js';
import {graphics} from 'tide/render.js';
import {rows,feedback,hud,notice} from 'tide/hud.js';
import {airliftPose} from 'tide/airlift-path.js';
import {setAudio,sound,warnWave,resetWarnings,updateFlyover,prepareAudio,setFeedbackVolume,previewSound} from 'tide/audio.js';
const $=id=>document.getElementById(id);
const world=$('world'),shell=$('shell'),dialog=$('dialog'),panel=$('panel');
const saved=(id,fallback)=>{try{return localStorage.getItem('tide-'+id)??fallback}catch{return fallback}};
const save=(id,v)=>{try{localStorage.setItem('tide-'+id,String(v))}catch{}};
const portable=!!window.tideLink;
// The same self-contained page works on a website and on a local disk.
// Share a room code only when friends can't reach this page's location.
const hostedPage=portable&&['http:','https:'].includes(location.protocol);
const fileOnly=portable&&!hostedPage;
const copyLabel=fileOnly?'Copy code':'Copy invite';
let name=saved('name',''),volume=+saved('volume',.6),quality=+saved('quality',1),sensitivity=+saved('sens',1),best=+saved('best',0);
if(![0,1,2,3].includes(quality))quality=1;
let prioritize=saved('prioritize','0')==='1';
let hitVolume=+saved('feedback',1);
setFeedbackVolume(hitVolume);
let showFPS=saved('fps','0')==='1',autoSprint=saved('autosprint','0')==='1';
let lastForward=-Infinity,runLatch=false,crouchToggle=false,toggleCrouch=saved('crouch-mode','1')==='1',polite=saved('polite','0')==='1';
const wantsCrouch=()=>toggleCrouch?crouchToggle:keys.has('KeyC');
function wantsSprint(){
  if(wantsCrouch())return false;
  return keys.has('ShiftLeft')||keys.has('ShiftRight')||((autoSprint||runLatch)&&keys.has('KeyW')&&!keys.has('KeyS'));
}
let arena=arenaFor(saved('map5','ashfield')),hunt=arena.id!=='fortress'&&saved('mode','survival')==='hunt',collisions=solids(arena);
let screen='home',socket=null,id,code,invite,solo=false,state,p,engine,loadError,live=false;
let firstLook=true,locked=false,manual=false,last=performance.now(),acc=0,seq=0,pending=[],prevLobby='',opening=false;
const cameraCorrection=new GuestCamera(),spectator=new Spectator();
const guest=()=>!solo&&(hostedPage||state.host!==id);
const actions=new GuestActions(e=>{
  engine.event(e,p,state.players);
  feedback(e,p,state);
  hudTime=.033;
});
const strideKeys=new Set(['KeyW','KeyA','KeyS','KeyD']),shortTaps=new Set();
let keys=new Set(),ctrl={torch:true,cameraFov:clamp(+saved('camera-fov',68),58,89),cameraMotion:clamp(+saved('motion-level',1),0,1),bodyLens:saved('lens','1')==='1',adsSpeed:clamp(+saved('ads-speed',1.08),.4,1.7),steady:saved('steady','0')==='1',yaw:0,pitch:0,aim:false,fire:false,swayX:0,swayY:0,sprint:false};
let shared=false,listed=false,attempt=0,connectionTimer,stopSearch;
function readCode(value){
  let raw=String(value||'').trim();
  if(/^https?:/i.test(raw)){
    try{raw=new URL(raw).searchParams.get('room')||''}catch{return ''}
  }
  raw=raw.replace(/[ -]/g,'').toUpperCase();
  return /^[A-Z0-9]{6}$/.test(raw)?raw:'';
}
let joinCode=readCode(new URLSearchParams(location.search).get('room'));
const nickname=$('nickname');
nickname.value=nickname.value||name;
nickname.placeholder='Choose a name';
const sharedButton=document.querySelector('[data-do=shared]');
sharedButton.hidden=fileOnly;
if(fileOnly)document.querySelector('[data-do=solo]').classList.add('primary');
function pickName(field){
  const clean=field.value.replace(/[^a-zA-Z0-9 _.-]/g,'').trim().slice(0,16);
  if(!clean&&field.value.trim()){error('Use letters A–Z, numbers, spaces, dots, dashes or underscores.');field.focus();return false}
  name=clean||'Survivor '+String(Math.floor(Math.random()*900)+100);
  nickname.value=field.value=name;save('name',name);return true;
}
nickname.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!opening){e.preventDefault();front.navigate('maps','host')}
});
const svg=i=>'<svg><use href="#'+i+'"></use></svg>';
const btn=(act,txt,prime=false)=>'<button type="button" data-do="'+act+'" class="action '+(prime?'primary':'')+'">'+txt+'</button>';
const back='<button type="button" class="back" data-do="home">← &nbsp; Back</button>';
const heading=(tag,txt)=>'<div class="eyebrow"><b class="slashes"></b>'+tag+'</div><h2>'+txt+'</h2>';
function bestKey(options){
  const size=options?.swarm?'swarm':options?.recordHordeSize??options?.hordeSize??1;
  return 'best-'+arena.id+(arena.id==='fortress'&&options?.protectGenerator===false?'-no-generator':'')+(size===1?'':'-horde-'+size);
}
function loadBest(options){
  const key=bestKey(options);
  return Number(saved(key,key==='best-pier'?saved('best',0):0));
}
function showSelection(options){
  shell.classList.toggle('town',arena.id==='town');
  shell.classList.toggle('blackwater',arena.id==='blackwater');
  $('mapname').textContent=arena.name;
  shell.dataset.biome=arena.id;
  document.title='Dead Tide v1.7 • '+arena.name;
  $('zone').textContent=arena.id==='fortress'?'Generator hall  /  Blackpine':arena.id==='ashfield'?'Maple Avenue  /  Daylight':arena.id==='vesper'?'Grand lobby  /  After hours':arena.id==='town'?'Transit Depot & catacombs':arena.id==='blackwater'?'Intake Works & reactor':'Fish Auction & dry dock';
  for(const b of document.querySelectorAll('[data-map]'))b.setAttribute('aria-pressed',String(b.dataset.map===arena.id));
  for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String((b.dataset.mode==='hunt')===hunt));
  $('modehint').textContent='$'+startingCredits(hunt,arena.id).toLocaleString('en-US')+'   ·   '+(hunt?'Defeat a rotating boss.':
    arena.id==='fortress'?'B to find the radio   ·   E to order':'B to find '+storeFor(arena).name+'   ·   E to trade');
  const record=Number(saved('hunt-'+arena.id,0));
  front.select(arena,hunt);
  best=loadBest(options||front.selection());
  $('recordtype').textContent=hunt?'Fastest hunt':'Best wave';
  $('best').textContent=hunt?(record?record.toFixed(1)+'s':'—'):(best?String(best).padStart(2,'0'):'—');
}
function modeName(){return arena.id==='fortress'?'Fortress':hunt?'Boss Hunt':'Survival'}
function titleWear(){
  const c=document.createElement('canvas');c.width=1000;c.height=480;const x=c.getContext('2d');x.fillRect(0,0,c.width,c.height);
  x.globalCompositeOperation='destination-out';
  for(let i=0;i<17800;i++){
    x.globalAlpha=Math.random()*.97;
    const s=.36+Math.random()**7*4;
    x.fillRect(Math.random()*c.width,Math.random()*c.height,s,s*.68)
  }
  for(let i=0;i<48;i++){
    x.globalAlpha=Math.random()*.52;x.beginPath();const a=Math.random()*c.width,b=Math.random()*c.height;x.moveTo(a,b);x.lineTo(a+Math.random()*105,b-Math.random()*38);x.stroke()
  }
  document.documentElement.style.setProperty('--wear','url('+c.toDataURL()+')');
  for(let i=0;i<48;i++){
    const dot=document.createElement('i'),r=Math.random()*2.6+1;
    dot.style.cssText='width:'+r+'px;height:'+r+'px;left:'+(32+Math.random()*49)+'%;top:'+(68+Math.random()*44)+'%;animation-duration:'+(4+Math.random()*7)+'s;animation-delay:-'+Math.random()*9+'s';$('dust').append(dot)
  }
}
titleWear();
function status(text,on=false){$('status').textContent=text;$('status').classList.toggle('online',on)}
function error(txt){$('error').textContent=txt||''}
function toggleAudio(){const play=live&&screen==='play'&&!socket?.reconnecting;if(!play)updateFlyover();setAudio(volume,play);$('sound').innerHTML=svg(volume?'speaker':'mute')}
$('sound').innerHTML=svg(volume?'speaker':'mute');
front.setup({weekly,records,click:()=>{error();toggleAudio();sound('click')},audio:toggleAudio,volume:()=>volume,onSelect:(map,isHunt)=>{
  arena=arenaFor(map);hunt=!!isHunt;save('map5',arena.id);save('mode',hunt?'hunt':'survival');showSelection();
}});
showSelection();
$('sound').onclick=()=>{volume=volume?0:+saved('lastVolume',.6)||.6;if(volume)save('lastVolume',volume);save('volume',volume);toggleAudio();sound('click')};
const studio=finishStudio({initial:saved('finish','field'),set:id=>save('finish',id),ready:()=>!opening&&!live&&!socket,audio:toggleAudio,volume:()=>volume});
$('fs').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{error('Fullscreen is unavailable in this window.')}};
function updateJournal(){$('journalCount').textContent=journalCount()+'/20'}
updateJournal();$('journal').onclick=()=>showDialog('journal');
function showDialog(type){
  dialog.classList.toggle('journal',type==='journal');
  dialog.classList.toggle('plans',type==='plans');
  dialog.classList.toggle('keys',type==='keys');
  if(type==='plans')dialog.innerHTML=surveyHTML(arena);
  else if(type==='journal')dialog.innerHTML=journalHTML(arena.id);
  else if(type==='keys'){
    const groups=[
      ['Movement',[
        ['Move / look','W A S D / mouse'],['Sprint','Shift or double-tap W'],['Crouch / stand','C · '+(toggleCrouch?'toggle':'hold')],['Jump, climb or vault','Space'],
        ['Tactical map','Hold M'],['Mount / leave minigun or bell','P'],['Flashlight','L']]],
      ['Combat',[
        ['Fire','Left click or F'],['Aim','Right click'],['Reload','R'],['Switch slots','1 / 2 / 3 · Q · wheel'],['Quick melee','X or mouse 4'],['Equip Comet','3 · supplies'],['Grenade / lure','G / Z']]],
      ['Field',[
        ['Interact or sound alarm','E'],['Free pinned ally, revive or repair','Hold E'],['Escape a pin','Click fast or tap Space'],['Escape a Reel','Tap Space'],['Medkit / board or reinforce','H / K'],['Emotes','Hold U · move or 1–8'],
        ['Starting kit','T'],['Ping / call for help','Y or middle mouse'],['Lift / vote','J'],['Spectate while down','← / → · J · mouse buttons'],['Vesper routing','4 / 5 / 6'],['Choose a perk','7 / 8'],['Deploy support','V'],['Skip break / ready up or undo','N'],['Scoreboard / menu','Tab / Esc']]],
      ['Supplies',[
        ['Locate '+storeFor(arena).name,'B'],['Trade, build or order supplies','E'],['Sights & magazines','Attachments tab'],
        ['Upgrade current slot','U'],['Armor, speed, ammo in shop','I / G / T'],['Close shop','B or Esc']]]
    ];
    const tip=hunt?'Boss Hunt starts with a short countdown. Take down the boss before the squad falls.':arena.id==='fortress'?
      ((state?.options??front.selection()).protectGenerator===false?'Generator protection is off. The run ends when every survivor dies.':
        'The run ends when the 1F generator breaks or every survivor dies.')+' Hold E at a wheel to raise or repair a drawbridge. K boards windows and reinforces intact defenses. Use E at circles to build or upgrade, at H to launch drones and at the radio to order supplies. Collect at D on the roof. Jump the stair rail with Space.':
      !front.selection().weekly?'Hold the marked building on any floor or roof for at least two thirds of the wave and the final kill. E at the supply case gives a free refill each wave.':{
      ashfield:'Stay on a marked porch to save the house. The other streets lose board strength.',
      vesper:'At the lit panel choose 4 for lift access, 5 for light and a damage boost or 6 for stronger shutters. J rides the lift between panels.',
      blackwater:'Stand at the marked sluices to light beacons and thin the marsh fog.',
      town:'Collect medicine at a marked site. Stay with the courier so you can recover a dropped case.',
      pier:'Hold each cargo switch to open a shortcut and resupply the squad.'
    }[arena.id];
    dialog.innerHTML='<h3>Controls</h3><div class="bindings">'+groups.map(([title,rows])=>
      '<section><h4>'+title+'</h4>'+rows.map(([a,b])=>'<div class="row"><span>'+a+'</span><kbd>'+b+'</kbd></div>').join('')+'</section>'
    ).join('')+'</div><p><b>'+arena.name+'</b> &nbsp; '+tip+'</p>';
  }else{
    dialog.innerHTML='<h3>Settings</h3><label for="volume">Master volume</label><input id="volume" type="range" min="0" max="1" step=".05" value="'+volume+'"><label for="feedback">Hit and kill sounds</label><input id="feedback" type="range" min="0" max="1.5" step=".05" value="'+hitVolume+'"><label for="sens">Mouse sensitivity</label><input id="sens" type="range" min=".2" max="2.5" step=".05" value="'+sensitivity+'"><label for="aimSpeed">Aim sensitivity <output id="aimPercent"></output></label><input id="aimSpeed" type="range" min=".4" max="1.7" step=".02" value="'+ctrl.adsSpeed+'"><label for="quality">Graphics</label><select id="quality"><option value="0">Performance</option><option value="1">Adaptive (recommended)</option><option value="2">High</option><option value="3">Ultra · cinematic</option></select><label class="check"><input type="checkbox" id="autosprint"> Always sprint forward</label><label class="check"><input type="checkbox" id="lensEnabled"> Body camera lens</label><label class="check"><input type="checkbox" id="steady"> Reduce camera motion</label><label class="check"><input type="checkbox" id="showfps"> Show FPS, resolution and connection timing</label>';
  }
  if(type==='opts'&&hostedPage){
    dialog.insertAdjacentHTML('beforeend','<p>Ping measures a round trip to the room. Confirmed includes the time to process your input. Use Adaptive if your frame rate drops in a crowded wave.</p>');
  }
  if(type==='plans')mountSurvey(dialog,arena);
  else dialog.insertAdjacentHTML('beforeend','<button class="done">Done</button>');
  const title=dialog.querySelector('h3');
  title.tabIndex=-1;title.autofocus=true;
  dialog.setAttribute('aria-label',title.textContent+(type==='plans'?' floor plans':''));
  dialog.querySelector('.done').onclick=()=>dialog.close();
  if(type==='opts'){
    const clips=[['assist','Minigun sentry'],['blast','Explosion'],...Object.entries(guns).map(([key,g])=>[key==='rocket'?'launch':key,g.name])];
    $('feedback').insertAdjacentHTML('afterend',
      '<label for="soundCheck">Sound check</label><div class="sound-check"><select id="soundCheck">'+
      clips.map(([key,label])=>'<option value="'+key+'">'+label+'</option>').join('')+
      '</select><button type="button" id="playSample">Play</button></div>');
    const pick=$('soundCheck'),play=$('playSample');
    function previewLabel(){
      play.disabled=!volume;
      play.textContent=volume?'▶ Play':'Muted';
    }
    previewLabel();
    pick.onchange=()=>{previewSound();previewLabel()};
    dialog.addEventListener('close',()=>previewSound(),{once:true});
    play.onclick=async()=>{
      toggleAudio();
      const key=pick.value;
      await prepareAudio();
      if(!dialog.open||!play.isConnected||!volume||pick.value!==key)return;
      play.textContent=previewSound(key)?'↻ Replay':'Retry';
    };
    $('volume').oninput=e=>{volume=+e.target.value;save('volume',volume);if(volume)save('lastVolume',volume);previewLabel();if(!volume)previewSound();toggleAudio()};$('volume').onchange=()=>sound('click');
    $('feedback').oninput=e=>{hitVolume=+e.target.value;setFeedbackVolume(hitVolume);save('feedback',hitVolume)};
    $('feedback').onchange=()=>{toggleAudio();sound('hit')};
    $('sens').oninput=e=>{sensitivity=+e.target.value;save('sens',sensitivity)};
    const line=(id,label,min,max,value,unit,fn)=>{
      $('lensEnabled').parentElement.insertAdjacentHTML('beforebegin','<label for="'+id+'">'+label+' <output id="'+id+'-value"></output></label><input id="'+id+'" type="range" min="'+min+'" max="'+max+'" step="1" value="'+value+'">');
      const input=$(id),update=()=>$(id+'-value').textContent=input.value+unit;
      update();input.oninput=()=>{update();fn(Number(input.value))};
    };
    line('cameraFov','Vertical field of view',58,89,ctrl.cameraFov,'°',v=>{ctrl.cameraFov=v;save('camera-fov',v)});
    line('motionLevel','Camera movement',0,100,Math.round(ctrl.cameraMotion*100),'%',v=>{ctrl.cameraMotion=v/100;save('motion-level',v/100)});
    $('autosprint').parentElement.insertAdjacentHTML('afterend','<label class="check"><input type="checkbox" id="tCrouch"> Toggle crouch with C</label><label class="check"><input type="checkbox" id="polite"> Replace rude gestures with friendly ones</label>');
    $('tCrouch').checked=toggleCrouch;
    $('tCrouch').onchange=e=>{crouchToggle=false;toggleCrouch=e.target.checked;save('crouch-mode',toggleCrouch?1:0)};
    $('polite').checked=polite;$('polite').onchange=e=>{polite=e.target.checked;save('polite',polite?1:0)};
    $('lensEnabled').checked=ctrl.bodyLens;
    $('lensEnabled').onchange=e=>{ctrl.bodyLens=e.target.checked;save('lens',ctrl.bodyLens?1:0)};
    $('steady').checked=ctrl.steady;
    $('steady').onchange=e=>{ctrl.steady=e.target.checked;save('steady',ctrl.steady?1:0)};
    $('aimPercent').textContent=Math.round(ctrl.adsSpeed*100)+'%';
    $('aimSpeed').oninput=e=>{ctrl.adsSpeed=+e.target.value;save('ads-speed',ctrl.adsSpeed);$('aimPercent').textContent=Math.round(ctrl.adsSpeed*100)+'%'};
    $('autosprint').checked=autoSprint;
    $('autosprint').onchange=e=>{autoSprint=e.target.checked;save('autosprint',autoSprint?1:0)};
    $('showfps').checked=showFPS;
    $('showfps').onchange=e=>{showFPS=e.target.checked;save('fps',showFPS?1:0);$('perf').textContent=''};
    const info=document.createElement('p');info.className='dt-quality-info';
    $('quality').after(info);
    info.insertAdjacentHTML('afterend','<label id="autoPixels" class="check"><input type="checkbox" id="prioritize"> Adjust resolution to keep gameplay smooth</label>');
    $('prioritize').checked=prioritize;
    $('prioritize').onchange=e=>{prioritize=e.target.checked;save('prioritize',+prioritize);engine?.setQuality(quality,prioritize)};
    const describe=()=>{
      $('autoPixels').hidden=quality<2;
      info.textContent=[
      'For older hardware. Lower resolution with the lightest effects.',
      'Adjusts resolution as the scene gets busier. Best for consistent frame rates.',
      'Sharper surfaces, contact shading and detailed shadows. ',
      'Up to 4K, finer shadows and richer shading. Uses more GPU power. Affects only your screen.'
      ][quality];
    };
    $('quality').value=quality;describe();
    $('quality').onchange=e=>{quality=+e.target.value;save('quality',quality);engine?.setQuality(quality,prioritize);describe()};
  }
  dialog.showModal();dialog.scrollTop=0
}
$('plans').onclick=()=>showDialog('plans');
$('opts').onclick=()=>showDialog('opts');$('controls').onclick=()=>showDialog('keys');
dialog.onclick=e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}};
function release(){
  closeKeep();
  emotes.cancel();drawAtlas(false);
  manual=false;locked=false;
  if(document.pointerLockElement)document.exitPointerLock();
  lastForward=-Infinity;runLatch=false;keys.clear();shortTaps.clear();Object.assign(ctrl,{item:'',slot:0,fire:false,aim:false,sprint:false,jump:false,deploy:false,load:false,loadAfterTap:false,buy:false,switch:false,tap:false,board:false})
}
function send(m){
  if(socket?.readyState!==1)return;
  if(socket.sendPacket)socket.sendPacket(m);else socket.send(JSON.stringify(m));
}
const shop=startShop(item=>send({type:'buy',item}),closeShop);
function resumeCapture(){
  if(!live||screen!=='play'||socket?.reconnecting||shop.active||keepOpen()||document.hidden)return;
  // A number key can arrive before the browser finishes releasing the pointer.
  if(document.pointerLockElement===world)document.addEventListener('pointerlockchange',resumeCapture,{once:true});
  else lock();
}
bindKeep({
  open(){release();sound('click',.55);hudTime=.033},
  resume:resumeCapture,
  choose:choice=>keepClick(choice,state,p,collisions,send)
});
const emotes=setupEmotes({send,friendly:()=>polite,enabled:()=>live&&screen==='play'&&!socket?.reconnecting&&!shop.active&&!keepOpen()&&!dialog.open&&p?.hp>0});
function closeShop(){
  if(solo)send({type:'shop',open:false});
  if(shop.active&&state?.keep)sound('radioClose',1);
  shop.close();
  if(live&&screen==='play'){resumeCapture();notice('',0)}
}
function lock(){
  if(document.pointerLockElement===world){locked=true;return}
  const fallback=()=>{
    if(locked||shop.active||keepOpen())return;
    manual=true;
    if(live)notice('Move the mouse to look. Middle click to retry capture.',3000)
  };
  if(!world.requestPointerLock){fallback();return}
  // Keep the camera coupled to the mouse. Older browsers expose only standard lock.
  const standard=()=>{try{world.requestPointerLock()?.catch(fallback)}catch{fallback()}};
  try{
    world.requestPointerLock({unadjustedMovement:true})?.catch(e=>{
      if(!locked&&!shop.active&&!keepOpen()&&(opening||screen==='play'||screen==='lobby'))standard()
    });
  }catch{standard()}
}
function show(next,html=''){
  if(screen==='lobby'&&next!=='lobby')closeSquadRoom();
  if(next==='home')front.navigate('title');
  shell.dataset.screen=next;
  if(next!=='games'&&stopSearch){stopSearch();stopSearch=null}
  if(screen!==next)panel.scrollTop=0;
  $('dt-guide-open').hidden=next!=='home';
  $('dt-skins').hidden=!['home','games','host','join'].includes(next);
  panel.classList.toggle('dt-recap',next==='over');
  screen=next;error();shell.hidden=next==='play';$('home').hidden=next!=='home';panel.hidden=next==='home'||next==='play';
  shell.classList.toggle('inplay',next==='pause'||next==='over');$('hud').hidden=next!=='play';
  if(!panel.hidden)panel.innerHTML=html;
}
function waiting(on){
  opening=on;shell.classList.toggle('busy',on);
  if(!on)clearTimeout(connectionTimer);
}
function leave(txt=''){
  ++attempt;waiting(false);shared=listed=false;id=null;
  shop.close();live=false;resetWarnings();networkClock.stop();show('home');release();toggleAudio();engine?.reset();
  const old=socket;socket=null;old?.close();state=p=null;prevLobby='';pending=[];seq=0;
  showSelection();
  if(!fileOnly){joinCode='';history.replaceState(null,'',location.pathname)}
  status(portable?'Ready':'Server online',true);error(loadError||txt)
}
function search(){
  if(!pickName(nickname))return;
  stopSearch?.();
  stopSearch=showGames({show,arena,name,blocked:()=>opening||!!socket,enter:(mode,c)=>{
    if(mode==='host'){show('home');front.navigate('maps','public')}
    else connect(mode,c,4,true);
  }});
}
function joinRoom(){
  const intro=joinCode?'Your invite is ready. Join now or change your name first.':'Paste an invite link or enter the six-character code from your friend.';
  show('join',heading('Co-op','Join room')+
    '<p>'+intro+'</p><form id="entry">'+
    '<label for="name">Your name</label><input id="name" autocomplete="nickname" maxlength="16" placeholder="Optional display name">'+
    '<label for="roomcode">Invite link or room code</label><input id="roomcode" placeholder="Paste a link or enter 6 characters" autocomplete="off" autocapitalize="characters" spellcheck="false" required>'+
    '<button type="submit" class="action primary">Join room</button></form>'+back);
  $('name').value=nickname.value;
  const field=$('roomcode');field.value=joinCode;
  field.oninput=()=>{const c=readCode(field.value);if(c)field.value=c};
  $('entry').onsubmit=e=>{
    e.preventDefault();if(opening)return;
    const code=readCode(field.value);
    if(!code){error('Paste a Dead Tide invite link or enter all six characters.');field.focus();return}
    if(pickName($('name')))connect('join',code);
  };
  front.form();
  if(!$('name').value)$('name').focus();else if(!joinCode)field.focus();
}
const share=()=>listed?'<button type="button" class="copy dt-link-copy" data-do="copy">Copy invite</button><input class="copybuffer" id="share" readonly aria-label="Invite link">':'<div class="code">'+code+'<button class="copy" data-do="copy">'+copyLabel+'</button></div><input id="share" readonly aria-label="Invite link">'+(fileOnly?'<p class="peer-note">Friends open their copy of Dead Tide, choose Join room and enter this code.</p>':'')+'';
function lobby(){
  const key=JSON.stringify([state.host,state.players.map(q=>[q.id,q.character,q.finish,q.kit]),state.ready,state.options.hordeSize,state.options.swarm]);if(key===prevLobby)return;prevLobby=key;
  show('lobby',share()+
    (state.host===id?btn('start','Start match',true):btn('standby',state.ready?.includes(id)?'Ready ✓  ·  Undo':'Ready up',true))+
    '<button class="back" data-do="leave">← &nbsp; Leave room</button>');
  $('share').value=invite;if(fileOnly&&$('share'))$('share').classList.add('copybuffer');
  squadRoom(state,id,{listed,code,fileOnly,summary:front.settingsLine(arena,state.options,state.hunt,state.host!==id),select:patch=>{
    if(screen!=='lobby')return;
    if(patch.kit)front.setKit(patch.kit);
    if(patch.finish)studio.equip(patch.finish);
    if(patch.character!=null)save('character',patch.character);
    send({type:'customize',...patch});
  }});
  if(state.host===id&&!hunt&&!state.options.weekly){
    const summary=panel.querySelector('.sq-summary');
    if(state.options.swarm){
      summary.insertAdjacentHTML('beforeend','<div id="dt-lobby-swarm">'+swarmSliders+'<span></span></div>');
      const box=$('dt-lobby-swarm');
      const preview=s=>box.lastElementChild.textContent=describeSwarm(s);
      preview(state.options.swarm);
      bindRanges(box,state.options.swarm,false,changeSwarm,preview);
      return;
    }
    summary.insertAdjacentHTML('beforeend','<label id="dt-lobby-horde">Horde size <select>'+
      hordeSizes.map(n=>'<option value="'+n+'">'+n+'×</option>').join('')+'</select> Wave 1 · '+
      waveSize(1,state.players.length,arena.id==='fortress',state.options.hordeSize)+' incoming</label>');
    const picker=summary.querySelector('select');
    picker.value=String(state.options.hordeSize??1);
    picker.onchange=()=>changeHorde(Number(picker.value));
  }
}
function changeHorde(hordeSize){
  if(!socket?.reconnecting&&state.host===id&&!hunt&&!state.options.weekly&&hordeSizes.includes(hordeSize)&&hordeSize!==(state.options.hordeSize??1))
    send({type:'hordeSize',hordeSize});
}
function changeSwarm(swarm){
  if(!socket?.reconnecting&&state.host===id&&state.options.swarm)
    send({type:'swarm',swarm});
}
function difficultyMenu(){
  const controls=state.options.swarm?swarmSliders:'<div class="dt-caption">Horde size</div>'+hordeButtons('horde-size');
  return '<section id="dt-match-level"><div id="dt-level-range">'+difficultySlider+'</div><p role="status"></p>'+
    '<div id="dt-match-horde">'+controls+'<p id="dt-horde-count"></p><p id="dt-horde-info" role="status"></p></div></section>';
}
function syncHordeCount(){
  const count=$('dt-horde-count');
  if(!count||hunt||state.operation?.status==='evac')return;
  const active=state.enemies.length;
  count.textContent=state.phase==='break'?
    'Wave '+(state.wave+1)+' · '+(state.pressure?.incoming??waveSize(state.wave+1,state.players.length,!!state.keep,state.options.hordeSize))+' incoming':
    'Wave '+state.wave+' · '+state.left+' left · '+active+' active · '+Math.max(0,state.left-active)+' incoming';
}
function syncDifficulty(){
  const box=$('dt-match-level'),{difficulty,weekly,recordDifficulty,hordeSize=1,recordHordeSize}=state.options;
  const readOnly=weekly?'Weekly challenge · Fixed difficulty':state.host!==id?'Only the host can change difficulty':'';
  bindRanges($('dt-level-range'),{difficulty},!!readOnly,values=>{
    if(!socket?.reconnecting)send({type:'difficulty',difficulty:values.difficulty});
  });
  const info=difficultyInfo[difficulty]||difficultyInfo.survival;
  const clock=hunt?'':' · Next break '+breakClock(resupplySeconds(arena.id,difficulty));
  const score=recordDifficulty?' · Scored on '+difficultyInfo[recordDifficulty][0]:'';
  box.querySelector('p').textContent=(readOnly||info[1])+clock+score;
  $('dt-match-horde').hidden=hunt||state.operation?.status==='evac';
  if(state.options.swarm){
    const group=$('dt-match-horde');
    bindRanges(group,state.options.swarm,!!readOnly||group.hidden,changeSwarm);
    $('dt-horde-info').textContent=readOnly?'Only the host can change waves.':'Changes apply to this wave. Active zombies stay.';
    syncHordeCount();
    return;
  }
  for(const button of box.querySelectorAll('[data-horde-size]')){
    button.disabled=!!readOnly||$('dt-match-horde').hidden;
    button.setAttribute('aria-pressed',String(Number(button.dataset.hordeSize)===hordeSize));
  }
  const hint=weekly?'Weekly challenge · Fixed horde':state.host!==id?'Only the host can change horde size':
    'Changes how many more arrive. Active enemies stay.';
  $('dt-horde-info').textContent=hint+(recordHordeSize?' · Scored at '+recordHordeSize+'×':'');
  syncHordeCount();
}
function pause(){
  if(!live||screen!=='play')return;
  if(shop.active&&solo)send({type:'shop',open:false});
  shop.close();show('pause',heading(arena.name+'  /  '+(hunt?'Boss Hunt':'Wave '+(state.wave||1)),solo?'Paused':'Squad menu')+(!solo?'<p>The match is still running.</p>'+share():'')+
    btn('resume','Resume',true)+difficultyMenu()+btn('keys','Controls')+btn('settings','Settings')+btn('leave','Leave match'));
  syncDifficulty();
  if(!solo){$('share').value=invite;if(fileOnly)$('share').classList.add('copybuffer')}
  release();toggleAudio();if(solo)send({type:'pause',on:true});
}
function resume(){
  show('play');toggleAudio();if(solo)send({type:'pause',on:false});lock();acc=0;last=performance.now()
}
let overKey='';
function over(){
  const key=state.host+state.players.length+'-'+(state.record?.runs||'');
  if(screen==='over'&&overKey===key)return;
  const fresh=screen!=='over';overKey=key;
  const won=state.phase==='won';
  if(won&&fresh){
    if(hunt){
      const name='hunt-'+arena.id,record=Number(saved(name,0));
      if(!record||state.age<record)save(name,state.age);
    }
    sound('clear');
  }
  const title=resultTitle(state);
  const duration=Math.floor(state.age/60)+'m '+Math.floor(state.age%60)+'s';
  shop.close();live=false;resetWarnings();networkClock.stop();
  show('over',heading(arena.name+'  /  '+(hunt?'Boss Hunt':'Wave '+String(state.wave).padStart(2,'0'))+'  /  '+duration,title)+
    summary(state,id)+'<div id="list">'+rows(state,id,true)+'</div>'+
    (state.host===id?btn('start','Run it back',true):'<p>Waiting for the leader to restart.</p>')+btn('leave','Main menu'));
  release();toggleAudio();
}
async function copy(){
  try{await navigator.clipboard.writeText(invite)}
  catch{$('share').select();if(!document.execCommand('copy')){error('Select the invite link and copy it.');return}}
  const b=panel.querySelector('.copy');if(!b)return;b.textContent='Copied';setTimeout(()=>b.textContent=copyLabel,1500)
}
prepareAudio();
prepareBosses();
let ready=false;
const warmLevels=new Set();
function prepareDistrict(){
  // An invite can point to a different map from the previous session.
  // Build only the host's choice, during the lobby or before opening solo.
  try{
    if(warmLevels.has(arena.id))engine.select(arena.id);
    else{engine.warm(arena.id);warmLevels.add(arena.id)}
    return true;
  }catch(e){
    console.error(e);
    leave('Could not load '+arena.name+'. Check graphics acceleration and try Performance in Settings.');
    return false;
  }
}
function clearGraphicsInput(){
  keys.clear();shortTaps.clear();runLatch=crouchToggle=false;lastForward=-Infinity;
  if(p)resetLifeControls(ctrl,p);
}
function graphicsChanged(lost){
  if(!lost){
    quality=0;
    if($('quality')){
      $('quality').value=quality;
      $('autoPixels').hidden=true;
      dialog.querySelector('.dt-quality-info').textContent='Graphics restored in Performance mode for this session.';
    }
  }
  if(!live||socket?.reconnecting)return;
  // Keep the squad socket and its heartbeats alive, with no stale controls.
  clearGraphicsInput();
  acc=0;last=performance.now();
  notice(lost?'Restoring graphics…':'Graphics restored  ·  Performance mode',lost?Infinity:3500);
  $('notices').hidden=false;
}
const loading=graphics(graphicsChanged).then(g=>{engine=g;engine.setQuality(quality,prioritize);ready=true;if(!id&&!opening)status(portable?'Ready':'Server online',true)}).catch(e=>{console.error(e);loadError='3D could not start. Open the game in a desktop browser with WebGL 2 and hardware acceleration enabled.';error(loadError);status('Graphics unavailable')});
status('Loading arena');
async function connect(mode,c,capacity,discover=false){
  if(opening||socket)return;
  const turn=++attempt;
  waiting(true);error();
  if(!ready)status('Loading arena');
  if(mode==='solo')lock();
  await loading;
  if(turn!==attempt)return;
  if(loadError){waiting(false);error(loadError);release();return}
  // The title and floor plans need no world meshes. A shared-room visitor
  // may have selected an unrelated district. Build after first state for
  // that path, just like explicit guests who open a private link.
  if(mode==='solo'){
    if(!warmLevels.has(arena.id)){
      status('Loading '+arena.name);
      await new Promise(resolve=>setTimeout(resolve,32));
      if(turn!==attempt)return;
    }
    if(!prepareDistrict())return;
  }
  status(mode==='shared'?'Finding an open squad':'Connecting');
  const dedicated=hostedPage&&mode!=='solo';
  const ws=dedicated?serverLink():window.tideLink();
  socket=ws;
  const failed=message=>{
    if(socket!==ws)return;
    if(live)interrupted(state,ws.lastIssue);
    if(live||state||id){leave(message);return}
    socket=null;ws.close();waiting(false);release();
    if(mode==='shared'&&discover&&/full|closed|ended/i.test(message))return connect('host',undefined,4,true);
    status(portable?'Ready':'Server online',true);error(message);
  };
  connectionTimer=setTimeout(()=>failed('The game server did not respond. Try again.'),22000);
  ws.onopen=()=>send({type:'enter',mode,map:arena.id,hunt,name:name||'Survivor',code:c,capacity,character:Number(saved('character',-1)),finish:studio.current,listed:discover&&mode==='host',publicOnly:discover&&mode==='join',...front.selection()});
  let restored=false;
  const receive=m=>{
    if(socket!==ws)return;
    if(m.type==='error'){failed(m.text);return}
    if(m.type==='welcome'){
      id=m.id;code=m.code;solo=m.solo;shared=!!m.shared;listed=!!m.listed||shared;
      invite=fileOnly?code:hostedPage?new URL('?room='+code,location.href).href:(m.lan||location.origin)+'/?room='+code;
      status(solo?'Solo':dedicated?'Cloudflare connected':portable?'Peer connected':'Server connected',true);
      // The shared address stays reusable even after tonight's match ends.
      if(!solo&&!fileOnly)history.replaceState(null,'',listed?location.pathname:'?room='+code);return
    }
    if(m.type==='state'){
      // An admission ticket can arrive a round trip before the host acknowledges us.
      if(opening){
        if(!m.players.some(q=>q.id===id))return;
        waiting(false);
      }
      update(m,restored);restored=false
    }
  };
  if(dedicated){
    ws.onpacket=receive;
    ws.onreconnecting=({attempt,seconds})=>{
      if(socket!==ws)return;
      if(attempt===1){
        // Keep the session and look direction, but freeze local prediction and
        // discard queued actions and open menus until a fresh snapshot arrives.
        networkClock.stop();acc=0;pending=[];earlyMotion=null;
        shop.close();closeKeep();emotes.cancel();drawAtlas(false);$('board').hidden=true;
        keys.clear();shortTaps.clear();lastForward=-Infinity;crouchToggle=runLatch=false;
        if(p)resetLifeControls(ctrl,p);
        toggleAudio();
      }
      status('Reconnecting');
      notice('Rejoining squad  ·  Attempt '+attempt+'  ·  '+seconds+'s left to retry',76000);
      $('notices').hidden=false;
    };
    ws.onresumed=info=>{
      if(socket!==ws)return;
      logRecovery(ws.lastIssue);
      seq=info.seq;restored=true;
      status('Cloudflare connected',true);
    };
  }
  else ws.onmessage=evt=>receive(JSON.parse(evt.data));
  ws.onclose=()=>{if(socket===ws){if(live)interrupted(state,ws.lastIssue);leave(dedicated?'Lost the server connection. Rejoin through Search for game or your invite.':'Connection lost. Check the game server, then try again.');status('Offline')}};
}
function update(s,restored=false){
  if(!state||arena.id!==s.map||hunt!==!!s.hunt){
    hunt=!!s.hunt;arena=arenaFor(s.map);showSelection(s.options);
  }
  if(s.phase!=='lobby'&&(!live||arena.id!==state?.map)&&!prepareDistrict())return;
  const districtNow=district(s.map,s.ruins);
  if(!state||state.map!==s.map||districtNow!==arena||s.bars.some((hp,j)=>!!hp!==!!state.bars[j])){
    arena=districtNow;collisions=solids(arena,s.bars);
  }
  syncWindowPanels(collisions,s.wires||[]);
  if(s.found&&s.found!==state?.found){archive(s.map,s.found);updateJournal()}
  const rematch=state?.phase==='won'||state?.phase==='over';
  const refreshLevel=screen==='pause'&&(restored||state.host!==s.host||state.options.difficulty!==s.options.difficulty||
    state.options.swarm?.amount!==s.options.swarm?.amount||state.options.swarm?.density!==s.options.swarm?.density||
    state.options.hordeSize!==s.options.hordeSize||state.operation?.status!==s.operation?.status);
  const refreshCount=screen==='pause'&&(state.phase!==s.phase||state.left!==s.left||
    state.enemies.length!==s.enemies.length||state.pressure?.incoming!==s.pressure?.incoming);
  if(!hunt&&state&&bestKey(state.options)!==bestKey(s.options))best=loadBest(s.options);
  state=s;
  if(refreshLevel)syncDifficulty();
  else if(refreshCount)syncHordeCount();
  if(s.phase==='lobby'){
    const first=screen!=='lobby';
    lobby();
    if(first&&!warmLevels.has(arena.id)){
      const turn=attempt;
      setTimeout(()=>{if(turn===attempt&&screen==='lobby'&&!warmLevels.has(arena.id))prepareDistrict()},350);
    }
    return;
  }
  if(s.phase==='over'||s.phase==='won'){over();return}
  const mine=s.players.find(q=>q.id===id);if(!mine)return;
  const before=live&&!restored?p:null;
  if(restored){
    // Synchronize to the seat we already own. Keep logs, wave warnings and
    // score history, and never replay a tap made while the link was down.
    resetLifeControls(ctrl,mine);firstLook=true;actions.reset();cameraCorrection.reset();
    spectator.reset();engine.reset();inputDelay=frames=fpsTime=0;hudTime=.033;
    last=performance.now();toggleAudio();
    notice('Back online'+(locked||manual?'':'  ·  Click to capture the mouse'),2600);
  }
  if(!live){
    firstLook=true;crouchToggle=false;resetView();spectator.reset();startLog(s,rematch);cameraCorrection.reset();actions.reset();
    live=true;pending=[];inputDelay=0;frames=fpsTime=0;acc=0;engine.reset();Object.assign(ctrl,{lookScale:1,slot:0,yaw:mine.yaw,pitch:mine.pitch,fire:false,aim:false,tap:false,load:false,loadAfterTap:false});
    show('play');toggleAudio();last=performance.now();
    if(!locked&&document.pointerLockElement!==world)notice(manual?'Move the mouse or use the arrow keys':'Click to capture the mouse',4000)
  }
  if(!hunt&&s.wave>best){best=s.wave;save(bestKey(s.options),best);$('best').textContent=String(best).padStart(2,'0')}
  logStep(s);
  if(!solo&&pending.length){
    // Time from sending a control to receiving host confirmation. This
    // deliberately includes host scheduling and relay queue time.
    const confirmed=pending.filter(i=>i.seq<=mine.ack&&Number.isFinite(i.sent));
    if(confirmed.length){
      // Include every input covered by a batch, not just its newest sample.
      const now=performance.now();
      const ackMs=confirmed.reduce((sum,i)=>sum+(now-i.sent),0)/confirmed.length;
      if(mine.ack%5===0)logAck(ackMs);
      inputDelay=inputDelay ? .8*inputDelay+.2*ackMs : ackMs;
    }
  }
  if(pending.length)pending=pending.filter(i=>i.seq>mine.ack);
  if(before&&(before.hp>0)!==(mine.hp>0)){
    // Never carry a held trigger, queued item, camera correction or spectator
    // button into a new life. Restore our own authoritative look on revival.
    pending=[];earlyMotion=null;keys.clear();shortTaps.clear();emotes.cancel();actions.reset();
    firstLook=true;lastForward=-Infinity;crouchToggle=runLatch=false;
    resetLifeControls(ctrl,mine);spectator.reset();hudTime=.033;
  }
  if(!mine.hp)pending=[];
  const remote=guest();
  p=remote?guestView(mine,s.age):{...mine};
  if(!before&&hostedPage&&!solo&&!document.hidden)networkClock.start();
  for(const i of pending){
    // Rebuild unconfirmed actions silently. Only new input produces effects.
    if(remote)advanceView(p,i);else if(!p.held)selectSlot(p,i.slot);
    move(p,i,collisions);
  }
  if(remote)cameraCorrection.reconcile(before,p);
  if(keepOpen()&&(!mine.hp||mine.held||s.events.some(e=>e.type==='hurt'&&e.id===id)))closeKeep(true);
  if(shop.active){
    if(!mine.hp||s.events.some(e=>e.type==='hurt'&&e.id===id))closeShop();
    else if(s.solo&&s.phase==='break'&&s.events.some(e=>e.type==='clear'))send({type:'shop',open:true});
  }
  // The shop prompt and purchases must agree even if the local view
  // has already predicted a few steps beyond the last confirmed location.
  shop.update(s,mine);
  // Start with the entrance preview so the horn crests as the wave begins.
  if(s.phase==='break'&&!s.paused&&s.timer<=2.4)warnWave(s.wave+1);
  const listener=spectator.select(s,p);
  for(const event of s.events){
    if(event.type==='seatPost'&&event.id===id&&mine.post===event.post){
      const q=posts(s.map,s.keep)[event.post];
      if(q){
        ctrl.yaw=Math.atan2(-q.dx,-q.dz);
        ctrl.pitch=q.pitch;
      }
    }
    if(event.type==='dispatch'){notice(event.text,3000);sound('pickup',.72);continue}
    if(event.type==='mark'){sound('click',.7);continue}
    const e=remote?actions.confirm(event,id):event;
    engine.event(e,listener,s.players);feedback(e,listener,s,p)
  }
}
$('shell').addEventListener('click',async e=>{
  const choice=e.target.closest('[data-map],[data-mode]');
  if(choice&&screen==='home'&&!opening){
    if(choice.dataset.map){arena=arenaFor(choice.dataset.map);if(arena.id==='fortress'){hunt=false;save('mode','survival')}save('map5',arena.id)}
    if(choice.dataset.mode){hunt=choice.dataset.mode==='hunt';save('mode',choice.dataset.mode)}
    showSelection();toggleAudio();sound('click');return;
  }
  const horde=e.target.closest('[data-horde-size]');
  if(horde&&screen==='pause'&&!horde.disabled){
    changeHorde(Number(horde.dataset.hordeSize));
    return;
  }
  const act=e.target.closest('[data-do]')?.dataset.do;if(!act)return;
  toggleAudio();sound('click');
  if(opening&&!['home','leave'].includes(act))return;
  if(act==='home'&&!opening&&!socket&&['join','games','host'].includes(screen)){
    show('home');front.navigate('coop');
    if(joinCode&&!fileOnly){joinCode='';history.replaceState(null,'',location.pathname)}
  }else if(act==='home'||act==='leave')leave();
  else if(act==='shared')search();
  else if(act==='public'&&pickName(nickname))connect('host',undefined,4,true);
  else if(act==='standby')send({type:'standby',ready:!state.ready?.includes(id)});
  else if(act==='solo'&&pickName(nickname))connect('solo');
  else if(act==='host'&&pickName(nickname))connect('host',undefined,arena.id==='fortress'?4:Number($('dt-capacity').value));
  else if(act==='join')joinRoom();
  else if(act==='copy')copy();
  else if(act==='start'){lock();send({type:'start'})}
  else if(act==='resume')resume();
  else if(act==='settings')showDialog('opts');
  else if(act==='keys')showDialog('keys')
});
document.addEventListener('pointerlockchange',()=>{
  const had=locked;locked=document.pointerLockElement===world;
  if(locked&&(keepOpen()||shop.active||screen==='pause'||screen==='home'&&!opening)){locked=false;document.exitPointerLock();return}
  if(locked){manual=false;firstLook=true}
  if(had&&!locked&&live&&screen==='play'&&!shop.active&&!keepOpen())pause();
});
world.addEventListener('contextmenu',e=>e.preventDefault());
function cycleCamera(direction){
  if(!direction||!p||p.hp>0)return;
  const prior=spectator.id;
  spectator.select(state,p,direction);
  if(spectator.id!==prior){hudTime=.033;sound('click',.4)}
}
world.addEventListener('mousedown',e=>{
  if(!live||screen!=='play'||socket?.reconnecting||shop.active||keepOpen()||emotes.active)return;
  if(!p?.hp){
    e.preventDefault();
    if(e.button===1)send({type:'mark'});
    else if(e.button===0||e.button===2)cycleCamera(e.button===0?1:-1);
    return;
  }
  if(!locked&&!manual){lock();notice('',0);if(e.button===2)ctrl.aim=true;return}
  if(manual&&document.pointerLockElement!==world&&e.button===1){e.preventDefault();lock();return}
  if(e.button===1){e.preventDefault();send({type:'mark'});return}
  if(e.button===3){e.preventDefault();ctrl.item='melee';networkClock.press();return}
  if(e.button===0){ctrl.fire=true;ctrl.tap=true;networkClock.press()}
  if(e.button===2)ctrl.aim=true;
});
addEventListener('mouseup',e=>{if(e.button===0)ctrl.fire=false;if(e.button===2)ctrl.aim=false});
addEventListener('mousemove',e=>{
  if(!live||screen!=='play'||socket?.reconnecting||shop.active||keepOpen()||emotes.active||!p?.hp||(!locked&&!manual))return;
  // A fresh pointer lock can emit a synthetic jump from the menu click.
  if(firstLook){firstLook=false;if(Math.hypot(e.movementX,e.movementY)>110)return}
  const s=.0022*sensitivity*(ctrl.lookScale||1);
  ctrl.yaw-=e.movementX*s;ctrl.pitch=clamp(ctrl.pitch-e.movementY*s,-1.42,1.42);
  ctrl.swayX+=e.movementX;ctrl.swayY+=e.movementY;
});
addEventListener('keydown',e=>{
  if(dialog.open||studio.open||document.querySelector('dialog[open]'))return;
  if(socket?.reconnecting&&e.code!=='Escape')return;
  if(opening&&e.code==='Escape'){e.preventDefault();leave();return}
  if(shop.active){
    if((['Escape','KeyB'].includes(e.code)||state.keep&&e.code==='KeyE')&&!e.repeat){e.preventDefault();closeShop()}
    return
  }
  if(live&&screen==='play'&&(e.repeat?keepOpen():keepKey(e.code,state,p,collisions,send))){
    e.preventDefault();return
  }
  if(e.code==='KeyL'&&!e.repeat&&live&&screen==='play'){
    ctrl.torch=!ctrl.torch;
    notice(ctrl.torch?'Flashlight on':'Flashlight off',900);sound('click');return
  }
  if(e.code==='KeyN'&&live&&screen==='play'&&state.phase==='break'&&!hunt&&!e.repeat){
    if(solo||state.timer>3)send({type:'ready',wave:state.wave,ready:!state.breakReady?.includes(id)});
    return
  }
  const wantsTrade=e.code==='KeyB'||e.code==='KeyE';
  if(wantsTrade&&!p?.held&&live&&screen==='play'&&!e.repeat&&p?.hp&&(e.code==='KeyB'||(shop.available()&&!nearRescue(p,state.players,collisions)&&
     !state.players.some(q=>!q.hp&&sameLevel(p,q)&&dist(p,q)<2.65&&clear(p,q,0,collisions))))){
    e.preventDefault();
    if(shop.open()){
      ctrl.locate=0;
      if(solo&&state.phase==='break')send({type:'shop',open:true});
      release();sound(state.keep?'radioOpen':'click')
    }else{
      ctrl.locate=performance.now()+(state.keep?18000:11000);
      notice(state.keep?'Supply radio  ·  South side of stairs, 1F  ·  E to order':'Follow the green marker to '+storeFor(arena).name+'  ·  E to trade',2300);
    }
    return
  }
  if(e.code==='Escape'&&!e.repeat){
    if(opening){leave();return}
    if(screen==='play')pause();else if(screen==='pause')resume();else if(screen==='home')front.back();
    else if(['host','join','games'].includes(screen))panel.querySelector('[data-do=home]')?.click();
    return
  }
  if(!live||screen!=='play')return;
  if(['Space','Tab','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();
  if(e.repeat)return;
  if(!p?.hp){
    if(e.code==='Tab'||e.code==='KeyM')keys.add(e.code);
    else if(e.code==='KeyY')send({type:'mark'});
    else cycleCamera(cycleKey(e.code));
    return;
  }
  keys.add(e.code);
  // A short tap between consecutive simulation ticks should still register.
  if(strideKeys.has(e.code)&&p?.hp)shortTaps.add(e.code);
  if(e.code==='KeyW'){
    const now=performance.now();
    runLatch=now-lastForward<320;
    lastForward=now;
  }
  if(e.code==='KeyY'){send({type:'mark'});return}
  if(e.code==='KeyJ'){send({type:'interact'});return}
  if(p.hp&&state.phase==='break'&&['Digit7','Digit8'].includes(e.code)){
    send({type:'buy',item:e.code==='Digit7'?'gift:0':'gift:1'});return
  }
  if(p.hp&&state.map==='vesper'&&['Digit4','Digit5','Digit6'].includes(e.code)){
    send({type:'interact',choice:['lift','lights','shutters'][Number(e.code.slice(-1))-4]});return
  }
  if(e.code==='KeyC'&&p?.hp){
    if(toggleCrouch)crouchToggle=!crouchToggle;
    if(wantsCrouch())runLatch=false;
  }
  if((e.code==='ShiftLeft'||e.code==='ShiftRight')&&toggleCrouch)crouchToggle=false;
  if(e.code==='KeyF')ctrl.tap=true;
  if(e.code==='KeyE')ctrl.buy=true;
  if(e.code==='KeyV'&&p?.hp)ctrl.deploy=true;
  const item=({KeyX:'melee',KeyP:'post',KeyT:'kit',KeyG:'grenade',KeyH:'med',KeyK:'wire',KeyZ:'lure'})[e.code];
  if(item)ctrl.item=item;
  if(e.code==='KeyQ')swap();
  if(e.code==='Digit1'||e.code==='Numpad1')ctrl.slot=1;
  if(e.code==='Digit2'||e.code==='Numpad2')ctrl.slot=2;
  if(['Digit3','Numpad3'].includes(e.code)&&p?.hp){
    if(p.loadout[2])ctrl.slot=3;
    else notice(state.keep?'Comet locked  ·  Order supplies by radio':'Comet locked  ·  Visit the trader and open Supplies',2400);
  }
  if(e.code==='KeyR'){
    // A click and then R within one tick are two ordered actions.
    if(ctrl.tap&&!ctrl.load)ctrl.loadAfterTap=true;
    ctrl.load=true;
  }
  if(e.code==='Space')ctrl.jump=true;
  if(['KeyF','KeyR','KeyP','KeyX','Space'].includes(e.code))networkClock.press();
});
addEventListener('keyup',e=>{
  keys.delete(e.code);
  if(e.code==='KeyW')runLatch=false;
});
addEventListener('blur',()=>{
  closeKeep();
  emotes.cancel();lastForward=-Infinity;runLatch=false;keys.clear();shortTaps.clear();ctrl.item='';ctrl.slot=0;ctrl.fire=ctrl.aim=ctrl.tap=ctrl.deploy=ctrl.jump=ctrl.buy=ctrl.load=ctrl.loadAfterTap=ctrl.switch=false;
  if(live&&screen==='play'&&solo)pause()
});
function swap(direction=0){
  if(p?.hp)ctrl.slot=nextSlot(p,ctrl.slot,direction);
}
const wheel={last:-Infinity};
// With pointer lock, wheel events can land on the document or HUD.
// Listen once above them all and leave menu scrolling and pinch zoom alone.
addEventListener('wheel',e=>{
  if(!live||!p?.hp||screen!=='play'||socket?.reconnecting||shop.active||keepOpen()||emotes.active||dialog.open||e.ctrlKey||e.metaKey||!e.deltaY)return;
  e.preventDefault();
  if(wheelSlot(wheel,performance.now(),Math.sign(e.deltaY),e.deltaMode===1||Math.abs(e.deltaY)>=90))swap(Math.sign(e.deltaY));
},{capture:true,passive:false});
const key=k=>+(keys.has(k)||shortTaps.has(k));
let earlyMotion=null;
function step(early=false){
  if(!p.hp){ctrl.board=keys.has('Tab');shortTaps.clear();if(socket?.advance)update(socket.advance());return}
  const on=screen==='play';
  if(!on&&solo)return;
  if(engine.lost)clearGraphicsInput();
  if(emotes.active)ctrl.aim=ctrl.fire=ctrl.tap=false;
  ctrl.crouch=wantsCrouch();ctrl.sprint=wantsSprint();ctrl.board=keys.has('Tab');
  const turn=DT*(ctrl.lookScale||1);
  ctrl.yaw+=(key('ArrowLeft')-key('ArrowRight'))*turn*1.95;
  ctrl.pitch=clamp(ctrl.pitch+(key('ArrowUp')-key('ArrowDown'))*turn*1.4,-1.42,1.42);
  const i={type:'input',seq:++seq,yaw:ctrl.yaw,pitch:ctrl.pitch,f:key('KeyW')-key('KeyS'),r:key('KeyD')-key('KeyA'),aim:ctrl.aim,fire:!emotes.active&&(ctrl.fire||ctrl.tap||keys.has('KeyF')),sprint:ctrl.sprint,crouch:ctrl.crouch,jump:!!ctrl.jump,
    item:ctrl.item||undefined,deploy:!!ctrl.deploy,buy:!!ctrl.buy,use:!!key('KeyE'),load:!!ctrl.load&&!ctrl.loadAfterTap,tap:!!ctrl.tap,slot:ctrl.slot||0};
  shortTaps.clear();
  ctrl.load=!!ctrl.loadAfterTap;ctrl.loadAfterTap=false;
  ctrl.item='';ctrl.slot=0;ctrl.deploy=ctrl.jump=ctrl.switch=ctrl.buy=ctrl.tap=false;
  if(socket?.advance){update(socket.advance(i));return}
  send(i);if(!solo)i.sent=performance.now();
  if(guest())advanceView(p,i,actions.emit);else if(!p.held)selectSlot(p,i.slot);
  rememberInput(pending,i,guest());
  const x=p.x,z=p.z,y=p.y,floor=p.floor;
  move(p,i,collisions);
  earlyMotion=early&&floor===p.floor?{x:p.x-x,z:p.z-z,y:p.y-y,floor}:null;
}
const networkClock=inputClock(DT,step);
document.addEventListener('visibilitychange',()=>{
  if(!hostedPage||solo||!live||socket?.reconnecting)return;
  if(document.hidden){networkClock.stop();updateFlyover()}
  else {networkClock.start();last=performance.now()}
  acc=0;
});
let hudTime=0,frames=0,fpsTime=0,inputDelay=0;
function frame(now){
  requestAnimationFrame(frame);
  const elapsed=Math.max(0,(now-last)/1000),dt=Math.min(.15,elapsed);last=now;
  if(!live||!p||socket?.reconnecting||engine.lost||(screen==='pause'&&solo))return;
  if(hostedPage&&!solo)acc=networkClock.pump();
  else {acc+=dt;while(acc>=DT&&live){acc-=DT;step()}}
  if(screen==='play'){
    // The host runs at 40 Hz. Draw the fractional part using the latest keys,
    // without accumulating any extra movement in authoritative match state.
    const view=guest()&&!p.held&&p.post==null&&p.hp&&!shop.active&&(ctrl.tap||ctrl.load)?
      actions.preview(p,{seq:seq+1,item:ctrl.item,slot:ctrl.slot,tap:!!ctrl.tap,fire:!emotes.active&&(ctrl.fire||ctrl.tap||keys.has('KeyF')),
        load:!!ctrl.load&&!ctrl.loadAfterTap}):{...p};
    if(acc<0&&p.hp&&earlyMotion&&view.floor===earlyMotion.floor){
      const fraction=acc/DT;
      view.x+=earlyMotion.x*fraction;
      view.z+=earlyMotion.z*fraction;
      view.y=Math.max(0,view.y+earlyMotion.y*fraction);
    }
    if(acc>0&&p.hp)move(view,{...ctrl,crouch:wantsCrouch(),sprint:wantsSprint(),fire:ctrl.fire||keys.has('KeyF'),f:key('KeyW')-key('KeyS'),r:key('KeyD')-key('KeyA')},collisions,acc);
    // Preview on the predicted survivor only. The host independently checks it.
    if(!shop.active&&p.hp&&p.cargo&&!ctrl.aim&&ctrl.pitch<-.16&&!(state.supports||[]).some(q=>q.owner===p.id))
      view.placement=footprint(view,arena,collisions,state.supports||[],ctrl.yaw)||false;
    const target=spectator.select(state,view),watch=target!==view;
    const spectated=watch?spectator.frame(target,dt,clear,collisions):view;
    const look=watch?spectatorLook(ctrl,spectated,view,keys.has('Tab')):ctrl;
    if(state.keep){
      const pose=shop.active&&solo&&state.phase==='break'?null:airliftPose(state.age,state.keep.flight);
      updateFlyover(pose?.elapsed,pose,{x:spectated.x,y:spectated.y,z:spectated.z,floor:spectated.floor,yaw:look.yaw});
    }
    if(!shop.active)engine.draw(dt,state,watch?spectated:guest()?cameraCorrection.view(view,dt,clear,collisions):view,look,collisions);
    drawAtlas(!shop.active&&keys.has('KeyM')&&!keys.has('Tab'),state,spectated,look.yaw);
    hudTime+=dt;
    if(hudTime>=.033){hud(hudTime,state,spectated,look,solo,code,collisions);overlay(state,view,spectated,arena,engine.camera,shop.active||keys.has('KeyM')||keys.has('Tab'));hudTime=0}
    if(showFPS&&!shop.active){
      frames++;fpsTime+=elapsed;
      if(fpsTime>=.65){
        const waiting=Number.isFinite(pending[0]?.sent)?performance.now()-pending[0].sent:0;
        const delayed=waiting>Math.max(150,inputDelay+75);
        const delay=solo?'':delayed?'  ·  '+Math.round(waiting)+' ms pending':
          inputDelay?'  ·  '+Math.round(inputDelay)+' ms confirmed':'';
        const route=!solo&&socket?.transport?'  ·  '+socket.transport+(socket.routes?' · '+socket.routes:''):'';
        const timing=socket?.ping!=null?'  ·  '+socket.ping+' ms ping':'';
        const wait=socket?.wait>=45?'  ·  '+socket.wait+' ms in room':'';
        $('perf').textContent=Math.round(frames/fpsTime)+' FPS · '+world.width+'×'+world.height+route+timing+delay+wait;
        frames=0;fpsTime=0
      }
    }
    ctrl.swayX=ctrl.swayY=0
  }
}
requestAnimationFrame(frame);
if(joinCode)joinRoom();
