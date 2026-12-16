import {expeditions,levels} from 'tide/expeditions.js';
import {botLimit} from 'tide/bots.js';
// Build the district picker directly from playable geometry. The same landmarks,
// spawn coordinates and floor references appear in the full-size field atlas.
import {arenaFor,LIMIT,starts,startingCredits} from 'tide/shared.js';
import {fieldKits} from 'tide/field-kits.js';
import {difficultySlider,swarmSliders,bindRanges,describeSwarm} from 'tide/wave-controls.js';
import {breakClock,resupplySeconds,difficultyInfo,hordeSizes,swarmDefaults,validSwarm} from 'tide/schedule.js';
import {waveSize} from 'tide/campaign.js';
import {connectionReport} from 'tide/ledger.js';
import {installGuide} from 'tide/bestiary.js';

const $=id=>document.getElementById(id);
const save=(key,value)=>{try{localStorage.setItem('tide-'+key,value)}catch{}};
const stored=(key,fallback)=>{try{return localStorage.getItem('tide-'+key)||fallback}catch{return fallback}};
const labels={
  fortress:['Northern woods','After midnight','Start with $'+startingCredits(false,'fortress').toLocaleString('en-US')+' each. Earn cash from squad kills and wave clears.'],
  ashfield:['Porch lights','Daylight','Choose which porches to save when the cul-de-sac is overrun.'],
  vesper:['Grand ballroom','After hours','Divert hotel power to the lift, lights or shutters.'],
  town:['Fountain square','Sundown','Escort the courier across Fountain Square and along the market.'],
  blackwater:['Flooded marsh','Low visibility','Follow the plank walks to Intake Works and light the beacons.'],
  pier:['Cargo terminal','High tide','Take the cargo road. Open gates for shortcuts to the ferry.']
};
const modes={survival:'8 waves',endless:'Endless',hunt:'Hunt',weekly:'Weekly'};
let district='ashfield',protectGenerator=stored('protect-generator','1')!=='0';
const terrain={fortress:'Base defense',ashfield:'Suburbs',vesper:'Hotel',town:'Market',blackwater:'Marsh',pier:'Docks'};
const districtPatch={fortress:'Keeper',ashfield:'Block captain',vesper:'Night porter',town:'Courier',pier:'Harbor pilot',blackwater:'Lamplighter'};
const glyphs={
  rescue:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z',
  repair:'M21 6a6 6 0 0 1-7.8 7.8l-7 7a2.55 2.55 0 1 1-3.6-3.6l7-7A6 6 0 0 1 17.4 2.4L13 6.8l3.7 3.6Z',
  battery:'M3 5h16v14H3zM22 10v4M13 8l-4 4h4l-4 4',
  flare:'M3 18l9-9 3 3-9 9zM6 15l3 3M16 8l4-4M19 10h3M14 5V2M10 5 8 3M19 14l2 2',
  weekly:'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18M8 15l3 3 5-5',
  close:'M5 5l14 14M19 5 5 19',
  file:'M5 2h10l4 4v16H5zM9 11h6m-6 4h6M14 2v5h5',
  next:'M9 5l7 7-7 7'
};
const svg=name=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+glyphs[name]+'"/></svg>';
const title=(n,word)=>'<div class="dt-caption"><i>'+n+'</i>'+word+'</div>';
const prettyTime=value=>!value?'—':Math.floor(value/60)+'m '+String(Math.floor(value%60)).padStart(2,'0')+'s';
let kit=stored('kit','rescue'),difficulty=stored('difficulty','survival');
let classic=stored('classic','0')==='1',swarm={...swarmDefaults};
try{
  const saved=JSON.parse(stored('swarm','null'));
  if(validSwarm(saved))swarm=saved;
}catch{}
const useSwarm=()=>!hunt&&!challenge&&!classic;
const recordSize=()=>useSwarm()?'swarm':selectedHorde();
let hordeSize=Number(stored('horde-size',1));
if(!hordeSizes.includes(hordeSize))hordeSize=1;
if(!Object.hasOwn(fieldKits,kit))kit='rescue';
if(!Object.hasOwn(difficultyInfo,difficulty))difficulty='survival';
let mode=stored('endless','0')==='1'?'endless':'survival',arena,hunt=false,challenge=null,handlers={},booted=false;
const ids=Object.keys(labels);
function miniPlan(a){
  const px=n=>Math.round((n+LIMIT)*100/LIMIT)/2;
  const d=b=>Math.max(.58,px(b)-50).toFixed(1);
  const rect=(b,k)=>'<rect class="'+k+'" x="'+px(b.x0)+'" y="'+px(b.z0)+'" width="'+d(b.w??b.x1-b.x0)+'" height="'+d(b.d??b.z1-b.z0)+'"/>';
  let shapes='';
  for(const b of a.strips||[])shapes+=rect(b,'dt-strip dt-'+b.detail);
  for(const b of a.fixed)if(!b.bottom&&!['alarm','machine','sill'].includes(b.kind))shapes+=rect(b,'dt-mass');
  for(const h of a.houses)shapes+=rect(h,'dt-house');
  for(const b of a.bridges)shapes+=rect(b,'dt-bridge');
  if(a.id==='fortress'){
    shapes+='<rect x="30" y="30" width="40" height="40" fill="none" stroke="currentColor" stroke-width="2"/>';
    for(const x of [35,65])for(const y of [35,65])
      shapes+='<rect x="'+(x-3)+'" y="'+(y-3)+'" width="6" height="6" fill="currentColor"/>';
    for(let i=0;i<42;i++){
      const angle=i*2.4,distance=34+i%5*3;
      shapes+='<path transform="translate('+(50+distance*Math.sin(angle))+' '+(50+distance*Math.cos(angle))+')" d="M-3 3 0-4 3 3Z" fill="currentColor" opacity=".65"/>';
    }
  }
  const [x,z]=(a.starts||starts)[0],site=a.mission?.exit;
  return '<svg aria-hidden="true" viewBox="0 0 100 100" class="dt-plan"><g>'+shapes+'</g>'+
    (site?'<path class="dt-pin" transform="translate('+px(site.x)+' '+px(site.z)+')" d="M0-4 4 0 0 4-4 0z"/>':'')+
    '<circle class="dt-start" cx="'+px(x)+'" cy="'+px(z)+'" r="3.9"/></svg>';
}
const buttons=(group,choices,contents)=>Object.keys(choices).map((id,i)=>'<button type="button" data-'+group+'="'+id+'">'+contents(id,i)+'</button>').join('');
const selectedHorde=()=>hunt||challenge?1:hordeSize;
export function hordeButtons(attribute){
  return '<div class="dt-front-tabs dt-horde-tabs" role="group" aria-label="Horde size">'+
    (attribute==='record-horde'?'<button type="button" data-record-horde="swarm">Swarm</button>':'')+
    hordeSizes.map(size=>'<button type="button" data-'+attribute+'="'+size+'">'+size+'×</button>').join('')+'</div>';
}
let field=null;
const fieldWaves={amount:5000,density:100};
function hordePreview(values=field?fieldWaves:swarm){
  if(field){
    $('dt-horde-preview').textContent=values.amount.toLocaleString('en-US')+' infected · '+Math.min(values.density,values.amount)+' at once';
    return;
  }
  if(useSwarm()){
    $('dt-horde-preview').textContent=describeSwarm(values);
    return;
  }
  const count=waveSize(1,1+botCount(),arena.id==='fortress',selectedHorde());
  $('dt-horde-preview').textContent='Wave 1 · '+count+(path==='solo'?' infected':' before guests join');
}
const kitOrder=['rescue','repair','flare','battery'];
function pickKit(id){
  kit=id;save('kit',id);
  $('dt-kit-desc').textContent=fieldKits[id].desc;
  for(const b of document.querySelectorAll('[data-dtkit]'))b.setAttribute('aria-pressed',String(id===b.dataset.dtkit));
}
function describe(){
  const entry=difficultyInfo[difficulty],weekly=!!challenge;
  for(const b of document.querySelectorAll('[data-expedition]'))b.setAttribute('aria-pressed',String(mode===b.dataset.expedition));
  $('dt-wave-style').hidden=!!field;
  const amount=$('dt-swarms').querySelector('[data-range=amount]');
  amount.min=field?50:0;amount.max=field?50000:2000;
  amount.previousElementSibling.previousElementSibling.textContent=field?'Total infected':'Zombies per wave';
  $('dt-classic').checked=classic&&!field;
  $('dt-classic-sizes').hidden=!!field||!classic;
  $('dt-swarms').hidden=!field&&classic;
  bindRanges($('dt-tier'),{difficulty},weekly,values=>{
    difficulty=values.difficulty;save('difficulty',difficulty);describe();
  });
  bindRanges($('dt-swarms'),field?fieldWaves:swarm,!field&&(weekly||hunt||classic),values=>{
    if(field){Object.assign(fieldWaves,values);hordePreview();return}
    swarm=values;save('swarm',JSON.stringify(swarm));hordePreview();
  },hordePreview);
  const station=arena.id==='fortress';
  $('dt-horde').hidden=weekly||hunt;
  $('dt-kit-index').textContent=weekly||hunt?'03':'04';
  for(const b of $('dt-horde').querySelectorAll('[data-horde]'))b.setAttribute('aria-pressed',String(Number(b.dataset.horde)===selectedHorde()));
  hordePreview();
  $('dt-district').textContent=arena.name;
  showBots();
  $('dt-runs').hidden=station;
  const toggle=$('dt-generator');
  toggle.hidden=!station;
  toggle.setAttribute('aria-checked',String(protectGenerator));
  toggle.querySelector('b').textContent=protectGenerator?'On':'Off';
  $('dt-tier').hidden=weekly;
  $('dt-weeks').hidden=!weekly;
  $('dt-weeks').disabled=!weekly;
  $('dt-caption-tier').textContent=weekly?'Challenge week':'Difficulty';
  $('dt-tier-desc').textContent=weekly?(challenge.description||'Same encounters on every attempt.'):
    (hunt?'':breakClock(resupplySeconds(arena.id,difficulty))+' between waves · ')+entry[1];
  $('dt-run-desc').textContent=weekly?arena.name+' · '+entry[0]+' · 8 waves':
    hunt?'Each rematch rotates the boss.':
    station?(protectGenerator?'Defend the generator.':'Keep one survivor alive.'):
    mode==='endless'?'Hold a new building each wave.':'Hold out for eight waves, then extract.';
  $('dt-open-map').hidden=!!field;
  $('dt-switch').hidden=!field;
  $('dt-drop').hidden=field!=='county';
  if(field){
    $('dt-horde').hidden=false;$('dt-runs').hidden=true;
    $('dt-run-desc').textContent=expeditions[field].run+' · Leaving ends your run.';
    $('dt-tier-desc').textContent=entry[1];
    $('dt-stats').querySelector('span').textContent='Records';
    return;
  }
  const p=$('dt-stats'),s=handlers.records?.(arena.id,difficulty,hunt,protectGenerator,recordSize())||{};
  p.querySelector('span').textContent=s.badges?.length?'Records · '+s.badges.length:'Records';
}
function pickWeek(offset){
  challenge=handlers.weekly(Number(offset));
  mode='weekly';difficulty=challenge.difficulty;
  $('dt-weeks').value=String(offset);
  handlers.onSelect(challenge.map,false);
}
function resetWeek(){
  challenge=null;
  difficulty=stored('difficulty','survival');
  if(!Object.hasOwn(difficultyInfo,difficulty))difficulty='survival';
  mode='survival';
}
let path='solo';
const routes={solo:['Solo + bots','Start solo'],public:['Public co-op','Open public lobby']};
const bots={solo:0,public:0};
function maxBots(){return botLimit(path==='solo',arena.id,Number($('dt-capacity').value))}
function botCount(){return Math.min(bots[path],maxBots())}
function showBots(){
  $('dt-switch').textContent=path==='solo'?'Play co-op →':'Solo + bots →';
  const max=maxBots(),count=botCount();
  $('dt-size').hidden=path!=='public'||arena.id==='fortress';
  for(const button of $('dt-bots').querySelectorAll('button')){
    const n=Number(button.dataset.bots);
    button.hidden=n>max;
    button.setAttribute('aria-pressed',String(n===count));
  }
  $('dt-bot-info').textContent=path==='public'?
    ((arena.id==='fortress'?4:Number($('dt-capacity').value))-count-1)+' open '+(max===count?'slot':'slots')+' for players':
    count?'They patrol, build and revive.':'Play alone or add allies.';
  $('dt-deploy').querySelector('span').textContent=path==='solo'&&count?
    'Start with '+count+(count===1?' bot':' bots'):routes[path][1];
}
function navigate(view,next=path){
  if(view==='maps'&&next==='public'&&handlers.fileOnly){handlers.online('open');return}
  path=next;
  const shell=$('shell');
  shell.dataset.stage=view;
  for(const pane of $('home').querySelectorAll('[data-pane]'))pane.hidden=pane.dataset.pane!==view;
  if(view==='maps'){
    hordePreview();
    $('dt-path').textContent=routes[path][0];
    const start=$('dt-deploy');
    start.dataset.do=path;
    showBots();
    const chosen=$('dt-grid').querySelector('[aria-pressed=true]');
    if(chosen)chosen.focus({preventScroll:true});
    const grid=$('dt-grid');
    if(chosen&&grid.scrollHeight>grid.clientHeight)grid.scrollTop=chosen.offsetTop;
  }
  shell.scrollTop=0;
}
function back(){
  const {stage}=$('shell').dataset;
  if(stage==='maps'&&path!=='solo')navigate('coop');
  else navigate('title');
}
function setup(options){
  handlers=options;
  if(booted)return;
  booted=true;
  const home=$('home'),shell=$('shell'),call=home.querySelector('.callname');
  const shared=home.querySelector('[data-do=shared]');
  const maps=home.querySelector('[aria-label="Map"]'),hint=$('modehint');
  hint.hidden=true;
  const mast=document.createElement('section');
  mast.className='dt-mast';mast.dataset.pane='title';
  const eyebrow=home.querySelector('.eyebrow');
  eyebrow.innerHTML='<b class="slashes"></b>Zombie survival';
  const play=document.createElement('div');
  play.className='dt-play';
  const action=(label,icon,attr,main=false)=>'<button type="button" class="action'+(main?' primary':'')+'" '+attr+'><svg aria-hidden="true"><use href="#'+icon+'"/></svg><span>'+label+'</span>'+svg('next')+'</button>';
  play.innerHTML=action('Solo + bots','solo','data-view="solo"',true)+action('Play co-op','squad','data-view="coop"')+
    action('Blackpine County<small>Alpha · Under construction</small>','county-icon','id="dt-county"');
  play.querySelector('#dt-county').onclick=()=>{chooseField('county');navigate('maps','solo')};
  mast.append(eyebrow,home.querySelector('h1'),play);
  const coop=document.createElement('section');
  coop.dataset.pane='coop';coop.className='dt-mast dt-coop';
  const backButton='<button class="dt-return-home" type="button" data-view="back">← &nbsp; Back</button>';
  coop.innerHTML=backButton+'<h2>Play co-op</h2><div class="dt-play">'+
    action('Open public lobby','squad','data-view="public"',true)+'</div>';
  const stack=coop.querySelector('.dt-play');
  stack.prepend(call);
  shared.classList.remove('primary');
  shared.innerHTML='<svg aria-hidden="true"><use href="#squad"/></svg><span>Search for a game</span>'+svg('next');
  stack.append(shared);
  maps.id='dt-grid';maps.className='';
  maps.querySelector('span').remove();
  for(const b of maps.querySelectorAll('[data-map]')){
    const a=arenaFor(b.dataset.map);
    b.innerHTML='<span><small>'+terrain[a.id]+'</small><strong>'+a.name+'</strong></span>'+miniPlan(a);
    b.style.setProperty('--cover','var(--art-'+a.id+')');
    b.title=labels[a.id][2];b.setAttribute('aria-label',a.name);
    b.addEventListener('click',()=>{if(challenge)resetWeek()});
  }
  maps.prepend(maps.querySelector('[data-map=fortress]'));
  for(const [key,a] of Object.entries(expeditions)){
    const b=document.createElement('button');b.type='button';b.dataset.field=key;
    b.innerHTML='<span><small>'+a.region+' · Alpha</small><strong>'+a.name+'</strong></span>';
    b.style.setProperty('--cover','var(--art-'+key+')');
    b.onclick=()=>chooseField(key);maps.append(b);
  }
  const controls=document.createElement('section');
  controls.dataset.pane='maps';controls.className='dt-deck';
  controls.innerHTML='<div class="dt-browse"><div class="dt-route">'+backButton+'<span id="dt-path"></span></div>'+
      '<div class="dt-map-head"><h2>Choose a map</h2><button id="dt-switch" hidden></button><button type="button" id="dt-open-map">Floor plans '+svg('next')+'</button></div></div>'+
    '<div class="dt-brief">'+
      '<div><h3 id="dt-district"></h3><p id="dt-map-intel"></p></div>'+
      '<div>'+title('01','Mode')+'<div id="dt-runs" class="dt-front-tabs dt-runs" role="group" aria-label="Game mode">'+buttons('expedition',modes,id=>modes[id])+'</div>'+
      '<button id="dt-generator" type="button" role="switch" aria-checked="true" aria-describedby="dt-run-desc" hidden>Protect the generator<b aria-hidden="true"></b></button>'+
      '<p id="dt-run-desc"></p><select aria-label="Starting point" id="dt-drop" hidden><option value="5">Lantern Row</option><option value="0">Hollis Farm</option><option value="1">Millbrook</option><option value="2">Kestrel Airfield</option><option value="3">Pine Ridge</option><option value="4">Ferry Market</option></select></div>'+
      '<div>'+title('02','<span id="dt-caption-tier">Difficulty</span>')+'<div id="dt-tier">'+difficultySlider+'</div>'+
      '<select id="dt-weeks" hidden aria-label="Challenge week"></select><p id="dt-tier-desc"></p></div>'+
      '<div id="dt-horde">'+title('03','Horde size <label id="dt-wave-style"><input type="checkbox" id="dt-classic"> Classic</label>')+
        '<div id="dt-swarms">'+swarmSliders+'</div><div id="dt-classic-sizes">'+hordeButtons('horde')+'</div><span id="dt-horde-preview"></span></div>'+
      '<div>'+title('<span id="dt-kit-index">04</span>','Support kit <span class="dt-hotkey">T</span>')+'<div id="dt-kits" class="dt-front-tabs" role="group" aria-label="Starting support kit">'+buttons('dtkit',Object.fromEntries(kitOrder.map(k=>[k,1])),id=>svg(id)+fieldKits[id].name)+'</div><p id="dt-kit-desc"></p></div>'+
      '<label id="dt-size">Squad size <select id="dt-capacity"><option value="4">4 players</option><option value="5">5 players</option></select></label>'+
      '<button class="action primary" type="button" id="dt-deploy"><span></span>'+svg('next')+'</button>'+
    '</div>';
  controls.querySelector('.dt-browse').append(maps);
  maps.insertAdjacentHTML('afterend','<section id="dt-bots"><div><h3>Bot teammates</h3><p id="dt-bot-info" aria-live="polite"></p></div>'+
    '<div class="dt-bot-count" role="group" aria-label="Bot teammates">'+[0,1,2,3,4].map(n=>
      '<button type="button" data-bots="'+n+'" aria-label="'+(n?n+(n===1?' bot':' bots'):'No bots')+'">'+(n||'Off')+'</button>').join('')+'</div></section>');
  home.replaceChildren(mast,coop,controls,hint);
  $('dt-capacity').onchange=()=>{showBots();hordePreview()};
  $('dt-bots').onclick=e=>{
    const b=e.target.closest('[data-bots]');
    if(!b||shell.classList.contains('busy'))return;
    bots[path]=Number(b.dataset.bots);handlers.click();showBots();hordePreview();
  };
  $('dt-classic').onchange=e=>{
    classic=e.target.checked;save('classic',classic?'1':'0');describe();
  };
  $('dt-switch').onclick=()=>path==='solo'?navigate('coop'):navigate('maps','solo');
  $('dt-open-map').onclick=()=>$('plans').click();
  shell.classList.add('dt-front');
  shell.querySelector('.location').insertAdjacentHTML('beforeend','<strong id="dt-edition">V2.5</strong>');
  installGuide(handlers);
  shell.querySelector('footer').insertAdjacentHTML('afterbegin','<button type="button" class="text" id="dt-stats">'+svg('file')+'<span>Records</span></button>');
  $('dt-stats').onclick=openStats;
  if(handlers.weekly){
    for(let offset=0;offset>=-3;offset--){
      const opt=document.createElement('option'),week=handlers.weekly(offset);
      opt.value=String(offset);
      opt.textContent=(offset===0?'This week':week.id)+' · '+week.title;
      $('dt-weeks').append(opt);
    }
    $('dt-weeks').onchange=()=>pickWeek($('dt-weeks').value);
  }else controls.querySelector('[data-expedition=weekly]').disabled=true;
  home.addEventListener('click',event=>{
    if(shell.classList.contains('busy'))return;
    const b=event.target.closest('button');if(!b)return;
    const {expedition,horde,dtkit,view}=b.dataset;
    if(b.id==='dt-generator'&&arena.id==='fortress'){
      protectGenerator=!protectGenerator;
      save('protect-generator',protectGenerator?'1':'0');
      handlers.click();describe();
    }else if(view){
      handlers.click();
      if(view==='back')back();
      else if(view==='coop')navigate('coop');
      else navigate('maps',view);
    }else if(expedition){
      if(expedition==='weekly'){
        if(!challenge)pickWeek(0);
        return;
      }
      if(challenge)resetWeek();
      mode=expedition;
      save('mode',mode==='hunt'?'hunt':'survival');save('endless',mode==='endless'?'1':'0');
      handlers.onSelect(district,mode==='hunt');
    }else if(!challenge&&!hunt&&hordeSizes.includes(Number(horde))){
      hordeSize=Number(horde);save('horde-size',hordeSize);handlers.click();describe();
    }else if(dtkit)pickKit(dtkit);
  });
  pickKit(kit);navigate('title');
}
function chooseField(key){
  if(!Object.hasOwn(expeditions,key))return;
  if(challenge)resetWeek();
  field=key;hunt=false;arena={id:key,...expeditions[key]};
  for(const b of document.querySelectorAll('[data-field],[data-map]'))b.setAttribute('aria-pressed',String(b.dataset.field===key));
  $('zone').textContent=arena.region+' / Alpha';
  $('mapname').textContent=arena.name;
  $('dt-map-intel').textContent=arena.summary;
  $('recordtype').textContent='Build';$('best').textContent='α';
  describe();handlers.field?.(key);
}
function select(next,isHunt=false){
  field=null;
  for(const b of document.querySelectorAll('[data-field]'))b.setAttribute('aria-pressed','false');
  if(!booted)return;
  arena=next;hunt=next.id!=='fortress'&&!!isHunt;
  if(next.id!=='fortress')district=next.id;
  if(challenge&&(arena.id!==challenge.map||hunt))resetWeek();
  if(arena.id==='fortress')mode='fortress';
  else if(hunt)mode='hunt';
  else if(mode==='hunt'||mode==='fortress')mode='survival';
  const [place,sun,description]=labels[arena.id];
  $('zone').textContent=place+'  /  '+sun;
  $('dt-map-intel').textContent=description;
  describe();
}
function selection(){
  if(field)return {field,kit,bots:botCount(),difficulty:levels[Object.keys(difficultyInfo).indexOf(difficulty)],density:Math.min(fieldWaves.amount,fieldWaves.density),total:fieldWaves.amount,spawn:+$('dt-drop').value};
  return {kit,difficulty,bots:botCount(),hordeSize:useSwarm()?1:selectedHorde(),...(useSwarm()?{swarm}:{}),weekly:challenge?.id||false,seed:challenge?.seed,endless:mode==='endless'||mode==='fortress',
    ...(arena?.id==='fortress'?{protectGenerator}:{})};
}
function generatorLabel(opts){
  return opts?.protectGenerator===false?'Generator off':'Generator on';
}
function settingsLine(a,opts,isHunt,showHorde=true){
  const run=a.id==='fortress'?generatorLabel(opts):opts?.weekly?'Weekly '+opts.weekly:isHunt?'Boss Hunt':opts?.endless?'Endless':'8 waves';
  const labels=[a.name,run,(difficultyInfo[opts?.difficulty]||difficultyInfo.survival)[0]];
  if(showHorde&&!isHunt&&!opts?.weekly)labels.push(opts?.swarm?describeSwarm(opts.swarm):(opts?.hordeSize||1)+'× horde');
  return labels.join(' · ');
}
function openStats(){
  const modal=document.createElement('dialog');
  modal.id='dt-records';
  modal.setAttribute('aria-labelledby','dt-record-title');
  modal.innerHTML='<button type="button" class="dt-close" aria-label="Close">'+svg('close')+'</button><div class="eyebrow"><b class="slashes"></b>Personal bests</div><h3 id="dt-record-title">Field records</h3>'+
    '<div class="dt-front-tabs" role="group" aria-label="Record difficulty">'+buttons('levels',difficultyInfo,id=>difficultyInfo[id][0])+'</div>'+
    (hunt?'':'<div class="dt-caption dt-record-horde">Horde size</div>'+hordeButtons('record-horde'))+
    '<table><thead><tr><th>District</th><th>Runs</th><th>Wins</th><th>Best wave</th><th>Fastest win</th></tr></thead><tbody></tbody></table>'+
    '<div class="dt-caption">Mastery patches</div><div class="dt-patches"></div><p id="dt-record-goal"></p><p id="dt-record-mode"></p><button type="button" class="done">Done</button>';
  const q=connectionReport();
  if(q&&ids.includes(q.map)){
    const detail=document.createElement('p'),time=new Date(q.at).toLocaleString(undefined,{dateStyle:'short',timeStyle:'short'});
    detail.id='dt-connection-report';
    detail.textContent=[q.recovered?'Reconnected':'Disconnected',arenaFor(q.map).name,
      q.wave?'Wave '+q.wave:'Preparation',q.reason,time].join(' · ');
    modal.querySelector('.done').before(detail);
  }
  document.body.append(modal);
  let tier=difficulty,size=recordSize();
  const render=()=>{
    const tbody=modal.querySelector('tbody'),badges=modal.querySelector('.dt-patches');
    const allBadges=new Set();
    for(const b of modal.querySelectorAll('[data-levels]'))b.setAttribute('aria-pressed',String(b.dataset.levels===tier));
    for(const b of modal.querySelectorAll('[data-record-horde]'))b.setAttribute('aria-pressed',String(b.dataset.recordHorde===String(size)));
    tbody.replaceChildren();badges.replaceChildren();
    for(const id of ids)for(const protect of id==='fortress'?[true,false]:[true]){
      if(hunt&&id==='fortress')continue;
      const row=document.createElement('tr'),record=handlers.records?.(id,tier,hunt,protect,size)||{};
      if(!protect&&protectGenerator&&!record.runs)continue;
      if(id===arena.id&&(id!=='fortress'||protect===protectGenerator))row.classList.add('dt-chosen');
      const wave=hunt?'—':record.wave||'—';
      const name=id==='fortress'?'Blackpine · '+generatorLabel({protectGenerator:protect}):arenaFor(id).name;
      for(const v of [name,record.runs||0,record.wins||0,wave,prettyTime(record.time)]){
        const cell=document.createElement('td');cell.textContent=v;row.append(cell);
      }
      for(const badge of record.badges||[])allBadges.add(badge);
      tbody.append(row);
    }
    for(const badge of allBadges){
      const item=document.createElement('span');item.innerHTML='<svg><use href="#mark"/></svg>';item.append(String(badge));badges.append(item);
    }
    const objectives=[
      hunt?['Boss hunter','Defeat a boss.']:[districtPatch[arena.id],arena.id==='fortress'?'Reach wave 9 at Blackpine Station.':'Defend three buildings or complete three weekly contracts in one run.'],
      ['Carpenter','Make three repairs in one run.'],
      ['Lifeline','Rescue two squadmates in one run.'],
      ['Wingmate','Earn 15 assists in one run.'],
      ['No one left','Win with all survivors standing.']
    ];
    const target=objectives.find(([badge])=>!allBadges.has(badge));
    badges.hidden=!allBadges.size;
    modal.querySelector('#dt-record-goal').textContent=target?'Next patch · '+target[0]+' — '+target[1]:'All core patches earned for this district.';
    modal.querySelector('#dt-record-mode').textContent=(hunt?'Boss Hunt':size==='swarm'?'Swarm survival':'Wave survival · '+size+'× horde')+' · '+difficultyInfo[tier][0]+' · Saved on this device';
  };
  render();
  modal.onclick=event=>{
    const b=event.target.closest('button');
    if(b?.dataset.levels){tier=b.dataset.levels;render()}
    else if(b?.dataset.recordHorde){size=b.dataset.recordHorde==='swarm'?'swarm':Number(b.dataset.recordHorde);render()}
    else if(b)modal.close();
    else if(event.target===modal){
      const r=modal.getBoundingClientRect();
      if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)modal.close();
    }
  };
  modal.onclose=()=>modal.remove();modal.showModal();
}
export const front={setup,select,chooseField,selection,navigate,back,settingsLine,generatorLabel,setKit:pickKit};
