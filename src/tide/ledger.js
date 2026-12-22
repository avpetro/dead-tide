// Device-local counters and one bounded, non-identifying connection report.
// Never save socket messages, roster details, room codes or recovery tokens.
// A network interruption is distinct from a lost run and a deliberate exit.
const storage='tide-records-13';
let journal={};
try{const o=JSON.parse(localStorage.getItem(storage));if(o&&typeof o==='object'&&!Array.isArray(o))journal=o}catch{}
const save=()=>{try{localStorage.setItem(storage,JSON.stringify(journal))}catch{}};
// Preserve the existing station scores. Survival without the generator has its own best.
const key=(map,difficulty,hunt,protect,size=1)=>[map,difficulty,
  map==='fortress'&&protect===false?'no-generator':hunt?'hunt':'survival'].join('/')+
  (size===1?'':'/horde-'+size);
const blank=()=>({runs:0,wins:0,wave:0,time:0,badges:[],safe:0,buys:0,rematch:0,wipes:{},disconnect:0});
// An incomplete older save should not block the menu or a match recap.
for(const [id,data] of Object.entries(journal)){
  if(!data||typeof data!=='object'||Array.isArray(data)){delete journal[id];continue}
  const row=journal[id]=blank();
  for(const k of Object.keys(row))if(typeof row[k]==='number'&&Number.isFinite(data[k])&&data[k]>=0)row[k]=data[k];
  if(data.wipes&&typeof data.wipes==='object')row.wipes=Object.fromEntries(
    Object.entries(data.wipes).filter(([wave,n])=>/^\d+$/.test(wave)&&Number.isSafeInteger(n)&&n>0));
  if(Array.isArray(data.badges))row.badges=[...new Set(data.badges.filter(q=>typeof q==='string')
    .map(q=>q==='Warden hunter'?'Boss hunter':q))];
}
export const records=(map,difficulty='survival',hunt=false,protect=true,size=1)=>journal[key(map,difficulty,hunt,protect,size)]||blank();
const recordTier=s=>s.options?.recordDifficulty||s.options?.difficulty||'survival';
const recordSize=s=>s.options?.swarm?'swarm':s.options?.recordHordeSize??s.options?.hordeSize??1;
const stamp=s=>key(s.map,recordTier(s),s.hunt,s.options?.protectGenerator,recordSize(s));
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t)%60).padStart(2,'0');
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const patches={aquarium:'Tide keeper',mesa:'Line technician',abbey:'Bell ringer',evergreen:'Ski patrol',eden:'Botanist',fortress:'Keeper',ashfield:'Block captain',vesper:'Night porter',town:'Courier',pier:'Harbor pilot',blackwater:'Lamplighter'};
let recap='',samples=[],firstDown=0,peak=0,marked=false;
const issueKey='tide-last-interruption';
const categories=new Set(['offline','timeout','socket error','too many controls','invalid packet','server','session expired']);
const category=value=>categories.has(value)||typeof value==='string'&&/^close [1-4]\d{3}$/.test(value)?value:'connection lost';
let lastIssue,activeMap,currentWave,recoveries=0;
try{lastIssue=JSON.parse(localStorage.getItem(issueKey))}catch{}
export function connectionReport(){
  const q=lastIssue;
  if(!q||typeof q.map!=='string'||!Object.hasOwn(patches,q.map)||!Number.isSafeInteger(q.wave)||q.wave<0||
    !Number.isSafeInteger(q.at)||q.at<=0||!Number.isFinite(new Date(q.at).getTime()))return;
  return {at:q.at,map:q.map,wave:q.wave,recovered:q.recovered===true,reason:category(q.reason)};
}
function reportIssue(map,wave,recovered,reason){
  lastIssue={at:Date.now(),map,wave,recovered,reason:category(reason)};
  try{localStorage.setItem(issueKey,JSON.stringify(lastIssue))}catch{}
}
export function logRecovery(reason){
  if(marked||!activeMap)return;
  recoveries++;
  reportIssue(activeMap,currentWave,true,reason);
}
export function startLog(s,again){
  activeMap=s.map;currentWave=s.wave;recoveries=0;
  recap='';samples=[];firstDown=0;peak=0;marked=false;
  if(again){
    const r=journal[stamp(s)]??=blank();r.rematch++;save();
  }
}
export function logAck(ms){if(samples.length<1500)samples.push(Math.round(ms))}
export function logStep(s){
  currentWave=s.wave;
  peak=Math.max(peak,s.enemies.length);
  if(!firstDown&&s.players.some(q=>!q.hp))firstDown=s.age;
}
export function interrupted(s,reason){
  if(!s||marked)return;
  reportIssue(s.map,s.wave,false,reason);
  const r=journal[stamp(s)]??=blank();r.disconnect++;save();marked=true;
}
export function resultTitle(s){
  if(s.map==='fortress'){
    if(s.options?.protectGenerator!==false&&(s.defeat==='generator'||s.core?.hp===0))return 'Generator destroyed';
    return s.solo&&s.players.length===1?'You died':'Squad eliminated';
  }
  if(s.phase==='won')return s.hunt?'Boss defeated':s.operation?.rescue?'Rescued':s.operation?.early?'Early pickup':'Extracted';
  return s.operation?.stranded?'Left behind':'Overrun';
}
export function summary(s,id){
  if(!marked){
    marked=true;
    const p=s.players.find(q=>q.id===id)||s.players[0],r=journal[stamp(s)]??=blank();
    if(!firstDown&&s.players.some(q=>!q.hp))firstDown=s.age;
    const win=s.phase==='won'&&!s.operation?.early,safe=win&&s.players.every(q=>q.hp>0)&&(s.hunt||s.operation?.aboard===s.players.length);
    r.runs++;if(p.buys)r.buys++;
    r.wave=Math.max(r.wave,s.wave);
    if(win){r.wins++;r.time=Math.min(s.age,r.time||Infinity);if(safe)r.safe++}
    else if(s.phase==='over')r.wipes[s.wave]=(r.wipes[s.wave]||0)+1;
    const gained=[];
    for(const [test,title] of [
      [p.repairs>=3,'Carpenter'],[p.rescues>=2,'Lifeline'],[p.assists>=15,'Wingmate'],
      [s.map==='fortress'?s.wave>=9:s.operation?.done>=3,patches[s.map]],[safe,'No one left'],[win&&s.hunt,'Boss hunter'],
      [s.wave>=5,'Second watch'],[win&&s.options?.weekly,'Weekender'],[win&&['nightmare','impossible'].includes(recordTier(s)),'Night watch']
    ])if(test&&!r.badges.includes(title)){r.badges.push(title);gained.push(title)}
    let weekly='';
    if(s.options?.weekly){
      const w=journal['weekly/'+s.options.weekly]??=blank();
      w.runs++;w.wave=Math.max(s.wave,w.wave);
      if(win){w.time=Math.min(w.time||Infinity,s.age);w.wins++}
      weekly='<p>Weekly attempts '+w.runs+' · '+(w.time?'Fastest win '+clock(w.time):'Best wave '+w.wave)+'</p>';
    }
    save();
    const events=(s.log||[]).filter(e=>!e.text.includes('picked up')).slice(-3);
    const wipes=Object.entries(r.wipes).sort((a,b)=>b[1]-a[1])[0];
    const failure=s.map==='fortress'?'Most runs ended on wave ':'Most wipes on wave ';
    samples.sort((a,b)=>a-b);
    recap='<div class="dt-result">'+
      (s.options?.recordDifficulty?'<p>Scored on '+escape(recordTier(s))+' · Easiest setting used</p>':'')+
      (s.options?.swarm?'<p>Swarm record</p>':s.options?.recordHordeSize||recordSize(s)!==1?'<p>Horde record · '+escape(recordSize(s))+'×'+(s.options?.recordHordeSize?' · Lowest size used':'')+'</p>':'')+
      (s.map==='fortress'?'<p>'+(s.options?.protectGenerator===false?'Generator off':'Generator '+Math.ceil((s.core?.hp||0)/10)+'%')+' · '+s.players.filter(q=>q.hp>0).length+' of '+s.players.length+' standing</p>':'')+
      '<p>'+p.kills+' kills · '+(p.assists||0)+' assists · '+(p.rescues||0)+' rescues · '+(p.repairs||0)+' repairs</p>'+
      (gained.length?'<b>Patch unlocked &nbsp; '+gained.map(escape).join(' · ')+'</b>':'')+weekly+
      '<details><summary>Run details &amp; connection</summary>'+
      events.map(e=>'<p>'+clock(e.at)+' &nbsp; '+escape(e.text)+'</p>').join('')+
      '<p>Peak crowd '+peak+(firstDown?' · First down '+clock(firstDown):' · No downs')+'</p>'+
      '<p>On this device · '+r.runs+' runs · '+Math.round(100*r.buys/r.runs)+'% with purchases · '+r.rematch+' rematches</p>'+
      '<p>'+(wipes?failure+wipes[0]+' ('+wipes[1]+') · ':'')+r.disconnect+' disconnects</p>'+
      (recoveries?'<p>Connection restored '+recoveries+(recoveries===1?' time':' times')+' this run</p>':'')+
      (samples.length?'<p>Input confirmation · median '+samples[Math.floor(samples.length/2)]+' ms · p95 '+samples[Math.floor(.95*samples.length)]+' ms</p>':'')+
      '</details></div>';
  }
  const stats=s.record?.runs?s.record:records(s.map,recordTier(s),s.hunt,s.options?.protectGenerator,recordSize(s));
  return recap+'<div class="dt-best">'+(s.record?.runs?'Squad record':'Personal record')+' · '+
    (s.map==='fortress'?'Wave '+stats.wave+' · '+stats.runs+(stats.runs===1?' run':' runs'):
      (stats.time?clock(stats.time)+' best time':'Wave '+stats.wave)+' · '+stats.wins+' wins · '+stats.safe+' all safe')+'</div>';
}
