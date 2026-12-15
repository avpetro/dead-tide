// The hosted page can use its own room service. Calling the same origin also
// works on networks where two browsers cannot connect directly to each other.
import {directFrame,restoreFrame,validInfected,MAX_HORDE} from 'tide/frames.js';
import {directLinks} from 'tide/direct.js';
import {Match} from 'match';
import {DT,arenaFor,guns,tiers} from 'tide/shared.js';
import {apply} from 'link';
import {actionEdge,trimInputs} from 'tide/controls.js';

const sleep=ms=>new Promise(done=>setTimeout(done,ms));
class RoomError extends Error {
  constructor(message,status){super(message);this.status=status}
}
let available;
export async function hasRelay(){
  if(available!==undefined)return available;
  // A static deployment may serve its landing page for all unknown paths.
  // Never start a second room after a timeout or a failed database request.
  const r=await fetch('/api/health',{cache:'no-store',signal:AbortSignal.timeout(6500)});
  if(r.status===404||(r.ok&&r.headers.get('content-type')?.includes('text/html'))){
    await r.body?.cancel();return available=false;
  }
  if(!r.ok)throw new RoomError('Room service is busy. Try again in a moment.');
  const info=await r.json();
  if(info.service!=='dead-tide'||info.version!==2)throw new RoomError('Check the multiplayer service for this site.');
  return available=true;
}
async function request(action,body){
  const response=await fetch('/api/'+action,{method:'POST',body,cache:'no-store',
    headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(6500)});
  if(response.status>=500)throw new Error('Unavailable');
  const data=await response.json();
  if(!response.ok)throw new RoomError(data.error||'Could not join this room.',response.status);
  return data;
}

// Keys otherwise repeat once per zombie in every update. Tuple order only
// applies in transit. The simulation and renderer continue to use named fields.
export function encodeHorde(enemies){
  return enemies.map(e=>{
    const a=[e.id,e.kind,e.x,e.z,e.floor,e.yaw,e.speed,e.hurt,e.attack,e.gait,e.climb];
    let flags=(e.burning?1:0)|(e.chilled?2:0);
    if(e.kind==='canker'&&e.bloom)flags|=4;
    if(e.kind==='warden'){
      a.push(e.hp,e.max,e.charge,e.rest);
      // Preserve the two effect bits and the old 16-column delta ceiling.
      flags|=Math.max(0,strains.indexOf(e.strain))<<2;
      flags|=(e.duck||0)<<4;
    }
    // Keep action columns stable through wind-up, contact and recovery.
    // A delta can clear the target without resending a whole actor.
    if(specialKinds.has(e.kind))a.push(flags,e.act,e.wind,e.prey,e.aimRange);
    else if(flags)a.push(flags);
    return a;
  });
}
const strains=[undefined,'breaker','brood','maw'];
const specialKinds=new Set(['blister','wretch','reel','skitter','canker']);
export function decodeHorde(rows){
  if(!Array.isArray(rows)||rows.length>MAX_HORDE)return null;
  return rows.map(a=>{
    if(!Array.isArray(a))return a;
    if(a.length>16)return null;
    const [id,kind,x,z,floor,yaw,speed,hurt,attack,gait,climb,hp,max,charge,rest]=a;
    if(![id,x,z,floor,yaw,speed,hurt,attack].every(Number.isFinite))return null;
    const e={id,kind,x,z,floor,yaw,speed,hurt,attack,gait:gait??undefined,climb:climb??undefined};
    const boss=kind==='warden',flags=a[boss?15:11]??0;
    if(!Number.isInteger(flags)||flags<0||flags>(boss?255:kind==='canker'?7:3))return null;
    if(boss){
      Object.assign(e,{hp,max,charge,rest:rest??undefined});
      if(flags>>4&&!(flags&12))return null;
      if(flags&12)e.strain=strains[(flags>>2)&3];
      if(flags>>4)e.duck=flags>>4;
    }else if(specialKinds.has(kind)){
      if(a[12]!=null)e.act=a[12];
      if(a[13]!=null)e.wind=a[13];
      if(a[14]!=null)e.prey=a[14];
      if(a[15]!=null)e.aimRange=a[15];
    }
    if(kind==='canker'&&(flags&4))e.bloom=true;
    if(flags&1)e.burning=true;
    if(flags&2)e.chilled=true;
    return e;
  });
}
function validate(s){
  if(!s||s.type!=='state'||!['town','pier','blackwater','ashfield','vesper','fortress'].includes(s.map)||
    !['lobby','wave','break','over','won'].includes(s.phase)||
    ![s.wave,s.age,s.timer,s.left].every(Number.isFinite)||
    !Array.isArray(s.players)||s.players.length>5||!Array.isArray(s.enemies)||s.enemies.length>MAX_HORDE||
    !Array.isArray(s.items)||s.items.length>120||!Array.isArray(s.events)||s.events.length>350||
    ![s.bars,s.repair].every(arr=>Array.isArray(arr)&&arr.length===arenaFor(s.map).bars.length&&arr.every(Number.isFinite)))return false;
  for(const p of s.players){
    if(!p||![p.hp,p.kills,p.slot,p.x,p.y,p.z,p.floor,p.armor,p.points,p.revive].every(Number.isFinite)||
      !Array.isArray(p.owned)||!Array.isArray(p.loadout)||
      (p.loadout.length!==2&&(p.loadout.length!==3||p.loadout[2]?.id!=='rocket'))||p.loadout.slice(0,2).some(g=>g?.id==='rocket')||
      !p.loadout.some(g=>g&&g.id===p.gun)||!p.loadout.every(g=>g&&Object.hasOwn(guns,g.id)&&
      Number.isFinite(g.mag)&&Number.isFinite(g.stock)&&Number.isInteger(g.level)&&g.level>=0&&g.level<tiers.length))return false;
    p.name=String(p.name).replace(/[^a-zA-Z0-9 _.-]/g,'').slice(0,16);
  }
  return s.enemies.every(validInfected);
}
// If a direct message fails, include the older unconfirmed controls too. A
// newer sequence arriving first would make the host discard a tap in flight.
export function relayBatch(pending,purchases,live,now){
  const inputs=purchases.splice(0,40);
  const due=pending.some(q=>!q.posted&&(!q.sent||now-q.at>=(actionEdge(q.m)?120:180)));
  if(live&&!due)return inputs;
  for(const q of pending){
    if(inputs.length===40)break;
    if(q.posted)continue;
    inputs.push(q.m);q.posted=true;
  }
  return inputs;
}
export function createRelay({allowDirect=true}={}){
  let closed=false,entering=false,identity,match,self,localTimer,latest,phase='lobby';
  let seq=1,ack=0,since=0,admitted=false,paths,hostId,lastSeen;
  let frame=0,eventId=0,round=0,lastDirect=-Infinity,purchase=0;
  let wake,baseline;
  const pending=[],events=[],purchases=[],peers=new Map();
  const quiet=()=>phase==='lobby'||phase==='over'||phase==='won';
  const direct=()=>paths?.ready(hostId)&&(quiet()||performance.now()-lastDirect<240);
  const deliver=o=>{if(!closed)link.onmessage?.({data:JSON.stringify(o)})};
  function disconnect(){
    paths?.close();paths=null;
    if(!identity)return;
    const body=JSON.stringify(identity);identity=null;
    fetch('/api/leave',{method:'POST',keepalive:true,body,headers:{'Content-Type':'application/json'}}).catch(()=>{});
  }
  function close(){
    if(closed)return;
    closed=true;clearTimeout(localTimer);link.readyState=3;wake?.();
    window.removeEventListener('pagehide',close);
    disconnect();link.onclose?.();
  }
  function fail(e){
    if(closed)return;
    deliver({type:'error',text:e instanceof RoomError?e.message:'Lost contact with the site. Check your connection and rejoin.'});
    close();
  }
  function roster(players){
    for(const id of match.players.keys())if(!players.some(q=>q.id===id)){
      peers.delete(id);match.remove(id);
    }
    for(const q of players)if(!match.players.has(q.id)){
      match.add(q.id,q.name);
      peers.set(q.id,{events:[],purchase:0,heard:-Infinity});
    }
  }
  // The channel is bound to an admitted guest, never a player ID from a packet.
  // Both transports share input sequence numbers and purchase IDs.
  function control(id,m,fast){
    const p=match.players.get(id),peer=peers.get(id);
    if(!peer||!p||!m||p===self||(m.round!==undefined&&m.round!==round))return;
    if(['buy','interact','ready','standby','customize'].includes(m.type)){
      if(m.order!==undefined){
        if(!Number.isSafeInteger(m.order)||m.order<=peer.purchase)return;
        peer.purchase=m.order;
      }
      if(m.type==='customize'||m.type==='standby'){if(apply(match,p,m))publish()}
      else if(m.type==='ready'||m.type==='interact'||typeof m.item==='string')apply(match,p,m);
    }else if(m.type==='input'){
      // Leave space to recover short stalls without dropping the steps
      // between a click and a reload. Revert to a small queue once caught up.
      const limit=(fast?3:6)+p.missed;
      apply(match,p,m,Math.min(limit,fast?12:16));
    }
  }
  function broadcast(s,only){
    // Encode once for peers on the same frame. A congested guest keeps
    // their own baseline and event backlog and cannot slow down the others.
    let world,full;
    const packets=new Map();
    for(const [id,peer] of peers){
      if((only&&id!==only)||!paths?.ready(id))continue;
      peer.events.push(...s.events);
      if(peer.events.length>350)peer.events.splice(0,peer.events.length-350);
      if(!paths.writable(id))continue;
      if(!world){
        full=JSON.stringify(wireState(s));
        world=JSON.parse(full);
      }
      const base=peer.deltas?peer.baseline:null;
      let packet=packets.get(base);
      if(!packet){
        const value=directFrame(base,world);
        packet={value,raw:value===world?full:JSON.stringify(value)};
        packets.set(base,packet);
      }
      const data=peer.events.length===s.events.length?packet.raw:
        JSON.stringify({...packet.value,events:peer.events});
      if(paths.send(id,data)){
        peer.baseline=world;
        peer.events.length=0;
      }
    }
  }
  function wireState(s){
    return {...s,enemies:encodeHorde(s.enemies)};
  }
  function publish(){
    const wasIdle=quiet();
    latest=match.state();phase=latest.phase;
    if(wasIdle&&!quiet())wake?.();
    latest.frame=++frame;latest.round=round;
    for(const e of latest.events)e.netId=++eventId;
    events.push(...latest.events);
    if(events.length>350)events.splice(0,events.length-350);
    broadcast(latest);
    deliver(latest);
  }
  function launch(ticket,options){
    match=new Match(ticket.code,false,ticket.map,ticket.hunt,ticket.capacity);
    if(ticket.map==='fortress')match.configure(options);
    match.add(ticket.id,ticket.players.find(q=>q.id===ticket.id).name);
    roster(ticket.players);self=match.players.get(ticket.id);
    publish();
    let previous=performance.now(),acc=0;
    // Re-arm at the next simulation deadline. A callback that happens
    // to run 1 ms early mustn't leave the whole room waiting another 25 ms.
    const tick=()=>{
      const now=performance.now();acc+=Math.min(400,now-previous);previous=now;
      let changed=false;
      while(acc>=DT*1000){acc-=DT*1000;match.step();changed=true}
      if(changed&&!quiet())publish();
      if(!closed)localTimer=setTimeout(tick,Math.max(1,Math.ceil(DT*1000-acc-(performance.now()-now))));
    };
    localTimer=setTimeout(tick,DT*1000);
  }
  // Frame numbers belong to the simulation, not the transport. A slow HTTP
  // reply must never roll back a newer direct snapshot or replay its effects.
  function accept(s,fast){
    if(!s)return;
    if(fast&&!Number.isSafeInteger(s.frame))return;
    if(Number.isSafeInteger(s.frame)&&s.frame<=frame){
      if(s.frame===frame)lastSeen=Date.now();
      return;
    }
    s.enemies=decodeHorde(s.enemies);
    if(!validate(s)||s.host!==hostId){
      if(fast)return;
      throw new RoomError('The host is using an incompatible game. Refresh and try again.');
    }
    const mine=s.players.find(q=>q.id===self.id);
    if(!mine)return;
    if((s.round!==undefined&&s.round!==round)||!mine.hp){
      round=s.round??round;pending.length=0;purchases.length=0;
    }
    while(pending.length&&pending[0].m.seq<=mine.ack)pending.shift();
    if(Number.isSafeInteger(s.frame))frame=s.frame;
    s.events=s.events.filter(e=>{
      if(!Number.isSafeInteger(e?.netId))return true;
      if(e.netId<=eventId)return false;
      eventId=e.netId;return true;
    });
    if(fast)lastDirect=performance.now();
    admitted=true;lastSeen=Date.now();phase=s.phase;
    deliver(s);
  }
  function opened(id){
    if(match){
      broadcast(latest,id);
    }else{
      // Bridge the transition even if unconfirmed controls are still in HTTP.
      if(paths.send(id,JSON.stringify({inputs:pending.map(q=>q.m),deltas:1}))){
        for(const q of pending)q.sent=true;
      }
    }
  }
  function receive(id,msg){
    if(closed)return;
    if(match){
      const peer=peers.get(id);
      if(!peer||!Array.isArray(msg.inputs)||msg.inputs.length>40)return;
      peer.heard=performance.now();
      if(msg.deltas===1)peer.deltas=true;
      for(const m of msg.inputs)control(id,m,true);
    }else if(id===hostId){
      const world=restoreFrame(baseline,msg);
      if(!world)return;
      // Even when a newer relay frame was already displayed, advance the
      // independent direct baseline. accept() expands tuples for the game.
      if(Array.isArray(world.players)&&world.players.length<=5&&
          Array.isArray(world.enemies)&&world.enemies.length<=MAX_HORDE&&world.enemies.every(Array.isArray)){
        baseline=world;
      }else baseline=null;
      accept({...world},true);
    }
  }
  function relayInputs(){
    // Retain directly sent commands until confirmed. If either direction
    // stalls, the relay can recover them without waiting for an ICE timeout.
    return relayBatch(pending,purchases,direct(),performance.now());
  }
  function allDirect(){
    if(!match)return direct();
    if(!peers.size)return false;
    for(const [id,peer] of peers){
      if(!paths?.ready(id)||performance.now()-peer.heard>350)return false;
    }
    return true;
  }
  async function sync(autoFind,pipeline){
    lastSeen=Date.now();
    let warned=false,received=0,failure,stopped=false;
    const inflight=new Set(),history=[];
    async function exchange(n,body){
      let result;
      for(let retry=0;!closed&&!stopped;retry++){
        try{result=await request('sync',body);break}
        catch(e){
          if(n<=received||closed||stopped)return;
          if(e instanceof RoomError||retry>=3)throw e;
          await sleep(200*(retry+1));
        }
      }
      if(closed||stopped||n<=received)return;
      received=n;
      if(match){
        const changed=result.players.length!==match.players.size||result.players.some(q=>!match.players.has(q.id));
        if(changed)roster(result.players);
        for(const row of result.inputs){
          if(row.n<=ack)continue;
          ack=row.n;control(row.id,row.data,false);
        }
        if(changed||phase!==match.phase)publish();
      }else{
        accept(result.state,false);
        if(result.state)since=Math.max(since,result.rev);
        const waiting=autoFind&&!admitted;
        const elapsed=Date.now()-lastSeen;
        if(waiting&&!warned&&elapsed>=3200){warned=true;deliver({type:'waiting'})}
        if(elapsed>(waiting?48000:18000))throw new RoomError('The host stopped responding. Ask them to reopen the game.');
      }
      if(!closed)paths.sync(result);
    }
    try{
      while(!closed){
        if(failure)throw failure;
        // Maintain the 20 Hz ceiling even on a long or uneven route.
        // Increase overlap only when the room service can recover all
        // intervening controls and effects from out-of-order requests.
        const idle=quiet(),fast=allDirect();
        if(inflight.size>=(idle||fast?1:pipeline)){
          await Promise.race(inflight);
          continue;
        }
        const data=match?{ack,state:{...wireState(latest),events:events.splice(0)}}:{since,inputs:relayInputs()};
        const n=seq++;
        while(history.length&&history[0].n<=received)history.shift();
        const previous=history.at(-1)?.batch;
        const earlier=history.slice(0,-1).map(q=>q.batch);
        history.push({n,batch:match?data.state.events:data.inputs});
        const body=JSON.stringify({...identity,seq:n,...data,previous:previous?.length?previous:undefined,
          earlier:earlier.some(b=>b.length)?earlier:undefined});
        const task=exchange(n,body).catch(e=>{failure=e}).finally(()=>inflight.delete(task));
        inflight.add(task);
        if(!idle&&!fast)await sleep(50);
        else await new Promise(resolve=>{
          // An action during a handoff can interrupt an idle/heartbeat wait.
          // Keep the same 20 Hz HTTP ceiling and in-flight limits.
          const started=performance.now();
          const finish=()=>{wake=null;resolve()};
          const timer=setTimeout(finish,idle?260:180);
          wake=()=>{
            clearTimeout(timer);wake=null;
            setTimeout(finish,Math.max(0,50-(performance.now()-started)));
          };
        });
      }
    }finally{stopped=true}
  }
  async function enter(m,renew=true){
    const body=JSON.stringify({...m,joinKey:crypto.randomUUID()});
    let t;
    try{t=await request('enter',body)}
    catch(e){
      if(closed||e instanceof RoomError)throw e;
      await sleep(350);
      if(closed)return;
      t=await request('enter',body);
    }
    identity={code:t.code,token:t.token};
    if(closed){disconnect();return}
    self={id:t.id};hostId=t.host;
    deliver({type:'welcome',code:t.code,id:t.id,solo:false,shared:t.shared});
    if(t.host===t.id)launch(t,m);
    if(closed)return;
    const credentials=identity;
    paths=directLinks(t,payload=>request('signal',JSON.stringify({...credentials,...payload})),receive,opened,allowDirect);
    const autoFind=m.mode==='shared'&&t.shared&&renew&&!match;
    try{await sync(autoFind,t.pipeline===4?4:2)}
    catch(e){
      if(closed||!autoFind||admitted||!(e instanceof RoomError)||e.status!==410)throw e;
      disconnect();baseline=null;seq=1;since=0;pending.length=0;
      deliver({type:'waiting',fresh:true});
      if(!closed)await enter(m,false);
    }
  }
  const link={readyState:0,close,
    get transport(){return match?'Host':direct()?'Direct':'Relay'},
    get routes(){
      if(!match||!peers.size)return '';
      let active=0;
      for(const [id,peer] of peers)if(paths?.ready(id)&&performance.now()-peer.heard<350)active++;
      return active+' direct · '+(peers.size-active)+' relay';
    },
    send(raw){
      if(closed)return;
      const m=JSON.parse(raw);
      if(!entering&&m.type==='enter'){entering=true;enter(m).catch(fail);return}
      if(match){
        const previous=match.phase;
        apply(match,self,m);
        if(m.type==='start'&&previous!==match.phase){round++;publish()}
        else if(previous==='lobby'&&m.type==='customize')publish()
      }else if(paths&&['input','buy','interact','ready','standby','customize'].includes(m.type)){
        m.round=round;
        if(['buy','interact','ready','standby','customize'].includes(m.type)){
          m.order=++purchase;
          paths.send(hostId,JSON.stringify({inputs:[m]}));
          if(purchases.length<40)purchases.push(m);
        }else{
          const at=performance.now();
          // Keep edge commands over replaceable movement samples, bounded
          // by both the wire limit and the client's two-second replay window.
          while(pending.length&&pending[0].at<at-2000)pending.shift();
          const record={m,sent:false,at,posted:false};
          pending.push(record);
          trimInputs(pending,40);
          if(paths.ready(hostId)){
            const queued=pending.filter(q=>!q.sent);
            if(paths.send(hostId,JSON.stringify({inputs:queued.map(q=>q.m)}))){
              for(const q of queued)q.sent=true;
            }
          }
          if(!record.sent&&actionEdge(m))wake?.();
        }
      }
    }
  };
  window.addEventListener('pagehide',close);
  queueMicrotask(()=>{if(!closed){link.readyState=1;link.onopen?.()}});
  return link;
}
