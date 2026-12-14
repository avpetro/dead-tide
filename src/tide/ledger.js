// All diagnostics are private to this browser. Keep aggregate counters only.
// A network interruption is distinct from a lost run and a deliberate exit.
const storage='tide-records-13';
let journal={};
try{const o=JSON.parse(localStorage.getItem(storage));if(o&&typeof o==='object'&&!Array.isArray(o))journal=o}catch{}
for(const row of Object.values(journal))if(Array.isArray(row?.badges)&&row.badges.includes('Warden hunter')){
  row.badges=[...new Set(row.badges.map(b=>b==='Warden hunter'?'Boss hunter':b))];
}
const save=()=>{try{localStorage.setItem(storage,JSON.stringify(journal))}catch{}};
const key=(map,difficulty,hunt)=>[map,difficulty,hunt?'hunt':'survival'].join('/');
const blank=()=>({runs:0,wins:0,wave:0,time:0,badges:[],safe:0,buys:0,rematch:0,wipes:{},disconnect:0});
export const records=(map,difficulty,hunt)=>journal[key(map,difficulty,hunt)]||blank();
const stamp=s=>key(s.map,s.options?.difficulty||'survival',s.hunt);
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t)%60).padStart(2,'0');
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const patches={fortress:'Keeper',ashfield:'Block captain',vesper:'Night porter',town:'Courier',pier:'Harbor pilot',blackwater:'Lamplighter'};
let recap='',samples=[],firstDown=0,peak=0,marked=false;
export function startLog(s,again){
  recap='';samples=[];firstDown=0;peak=0;marked=false;
  if(again){
    const r=journal[stamp(s)]??=blank();r.rematch++;save();
  }
}
export function logAck(ms){if(samples.length<1500)samples.push(Math.round(ms))}
export function logStep(s){
  peak=Math.max(peak,s.enemies.length);
  if(!firstDown&&s.players.some(q=>!q.hp))firstDown=s.age;
}
export function interrupted(s){
  if(!s||marked)return;
  const r=journal[stamp(s)]??=blank();r.disconnect++;save();marked=true;
}
export function resultTitle(s){
  if(s.map==='fortress'){
    if(s.defeat==='generator'||s.core?.hp===0)return 'Generator destroyed';
    return s.solo?'You died':'Squad eliminated';
  }
  if(s.phase==='won')return s.hunt?'Boss defeated':s.operation?.early?'Early pickup':'Extracted';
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
      [s.wave>=5,'Second watch'],[win&&s.options?.weekly,'Weekender'],[win&&s.options?.difficulty==='nightmare','Night watch']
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
      (s.map==='fortress'?'<p>Generator '+Math.ceil((s.core?.hp||0)/10)+'% · '+s.players.filter(q=>q.hp>0).length+' of '+s.players.length+' standing</p>':'')+
      '<p>'+p.kills+' kills · '+(p.assists||0)+' assists · '+(p.rescues||0)+' rescues · '+(p.repairs||0)+' repairs</p>'+
      (gained.length?'<b>Patch unlocked &nbsp; '+gained.map(escape).join(' · ')+'</b>':'')+weekly+
      '<details><summary>Run details &amp; connection</summary>'+
      events.map(e=>'<p>'+clock(e.at)+' &nbsp; '+escape(e.text)+'</p>').join('')+
      '<p>Peak crowd '+peak+(firstDown?' · First down '+clock(firstDown):' · No downs')+'</p>'+
      '<p>On this device · '+r.runs+' runs · '+Math.round(100*r.buys/r.runs)+'% with purchases · '+r.rematch+' rematches</p>'+
      '<p>'+(wipes?failure+wipes[0]+' ('+wipes[1]+') · ':'')+r.disconnect+' disconnects</p>'+
      (samples.length?'<p>Input confirmation · median '+samples[Math.floor(samples.length/2)]+' ms · p95 '+samples[Math.floor(.95*samples.length)]+' ms</p>':'')+
      '</details></div>';
  }
  const stats=s.record?.runs?s.record:records(s.map,s.options?.difficulty||'survival',s.hunt);
  return recap+'<div class="dt-best">'+(s.record?.runs?'Squad record':'Personal record')+' · '+
    (s.map==='fortress'?'Wave '+stats.wave+' · '+stats.runs+(stats.runs===1?' run':' runs'):
      (stats.time?clock(stats.time)+' best time':'Wave '+stats.wave)+' · '+stats.wins+' wins · '+stats.safe+' all safe')+'</div>';
}
