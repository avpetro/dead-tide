import {roomMaps} from '../src/tide/map-list.js';
import {compactPacket,packFrame,unpackInput,roomSnapshot} from '../src/tide/wire.js';
import {DurableObject} from 'cloudflare:workers';
import {Match,apply,DT,directFrame} from './simulation.mjs';

const shared='SQUAD2',alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const key=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>alphabet[b&31]).join('');
const validCode=/^[A-Z0-9]{6}$/;
const cleanName=name=>String(name||'').replace(/[^a-zA-Z0-9 _.-]/g,'').trim().slice(0,16)||'Survivor';
const active=g=>g&&['break','wave'].includes(g.phase);
const reply=(socket,msg)=>socket.send(JSON.stringify(msg));
const tickMs=DT*1000,graceMs=100000;
const saveInterval=5000,checkpointKey='run-v1';
const directory=env=>env.ROOMS.get(env.ROOMS.idFromName('directory/open-v14'));
const indexHeaders={'Cache-Control':'no-store, max-age=0','X-Content-Type-Options':'nosniff'};

export default {
  async fetch(req,env){
    const url=new URL(req.url);
    if(url.pathname==='/health')return Response.json({game:'dead-tide',version:'2.11.1',server:'durable-object',hz:1/DT},{headers:{'Cache-Control':'no-store'}});
    if(url.pathname==='/games'){
      if(req.method!=='GET')return new Response('GET required',{status:405,headers:indexHeaders});
      try{
        const rooms=await directory(env).browse();
        return Response.json({rooms},{headers:indexHeaders});
      }catch{return Response.json({error:'Lobby search temporarily unavailable.'},{status:503,headers:indexHeaders})}
    }
    if(url.pathname!=='/live')return env.ASSETS.fetch(req);
    if(req.method!=='GET'||req.headers.get('Upgrade')?.toLowerCase()!=='websocket')
      return new Response('WebSocket required',{status:426});
    if(req.headers.get('Origin')!==url.origin)return new Response('Open the game directly.',{status:403});
    const mode=url.searchParams.get('mode');
    if(!['host','join','shared'].includes(mode))return new Response('Unknown lobby',{status:400});
    let code=mode==='shared'?shared:mode==='host'?key(6):url.searchParams.get('code')?.toUpperCase();
    if(mode==='host')while(code===shared)code=key(6);
    if(!code||!validCode.test(code))return new Response('Invalid room',{status:400});
    // Pick the object on the server. A join never creates a playable private room.
    const id=env.ROOMS.idFromName('v1/'+code);
    const headers=new Headers(req.headers);
    headers.set('X-Tide-Code',code);
    return env.ROOMS.get(id).fetch(new Request(req,{headers}));
  }
};

// A stalled network can flush several seconds of normal 40 Hz inputs in a
// single tick. Only valid inputs can use the idle credits the 100-message
// bucket would otherwise discard. Keep the sustained rate and cap the burst.
function admit(link,now,input){
  const gap=Math.max(0,now-link.at),available=link.budget+gap*.075;
  link.at=link.last=now;
  link.budget=Math.min(100,available);
  if(gap>=350&&link.p){
    link.drainUntil=now+500;
    link.credit=Math.max(0,Math.min(320,Math.ceil(gap/tickMs),Math.floor(available-100)));
  }
  if(input&&now<=link.drainUntil&&link.credit>0){link.credit--;return true}
  return --link.budget>=0;
}
function releaseControls(p){
  p.queue.length=0;
  p.input={seq:p.ack,f:0,r:0,yaw:p.yaw,pitch:p.pitch,crouch:!!p.crouch};
  p.aimHeld=p.crankLatch=false;
  p.missed=p.queuedJump=p.ledge=p.speed=p.vx=p.vz=0;
  p.gaps=10;
}

// One live simulation per invite. The first player is the lobby leader,
// with no simulation, bandwidth, or input-timing advantage during play.
// The tick stays in memory. A private, short-lived checkpoint lets an
// interrupted room wake up without treating its survivors as new players.
export class SquadRoom extends DurableObject {
  constructor(ctx,env){
    super(ctx,env);
    this.links=new Map();
    // Keep recovery credentials out of the player, snapshots and directory.
    this.absent=new Map();
    this.game=null;
    this.frame=0;this.round=0;
  }
  // This object also backs the directory and lifetime scores. Only game
  // objects write this key. No ticket ever enters a player or public frame.
  saveRoom(force=false){
    const kv=this.ctx.storage?.kv;
    if(!kv)return;
    const now=Date.now(),game=this.game;
    if(!active(game))return this.forgetRoom();
    const phase=game.phase+'/'+game.wave;
    if(!force&&this.savedPhase===phase&&now<this.nextSave)return;
    const seats=[];
    for(const link of [...this.links.values(),...this.absent.values()]){
      if(!link.recovery||!link.p)continue;
      const {token,prior,priorUntil}=link;
      seats.push({id:link.p.id,token,prior,priorUntil,until:link.until??now+graceMs});
    }
    if(!seats.length)return this.forgetRoom();
    this.savedPhase=phase;this.nextSave=now+saveInterval;
    try{
      // Synchronous KV copies a single structured value atomically, retaining
      // references within the live game graph. No per-tick storage traffic.
      const saved={seats,until:Math.max(...seats.map(q=>q.until)),frame:this.frame,
        round:this.round,listed:this.listed,invite:this.invite,created:this.created,match:game.checkpoint()};
      kv.put(checkpointKey,saved);
      this.saved=true;
      this.scheduleCleanup(saved.until);
    }catch(error){this.report('checkpoint',null,error)}
  }
  scheduleCleanup(until){
    if(this.alarmPending)return;
    this.alarmPending=true;
    this.ctx.waitUntil(this.ctx.storage.setAlarm(until+1000).catch(error=>{
      this.alarmPending=false;this.report('cleanup-alarm',null,error);
    }));
  }
  async alarm(){
    this.alarmPending=false;
    const kv=this.ctx.storage.kv,saved=kv.get(checkpointKey);
    if(!saved)return;
    if(saved.until>Date.now())this.scheduleCleanup(saved.until);
    else {kv.delete(checkpointKey);this.saved=false}
  }
  forgetRoom(){
    if(!this.saved)return;
    try{
      this.ctx.storage.kv.delete(checkpointKey);
      this.saved=false;this.savedPhase=null;
    }catch(error){this.report('clear-checkpoint',null,error)}
  }
  restoreRoom(code,rollback=false){
    const kv=this.ctx.storage?.kv;
    if(!kv)return false;
    try{
      const saved=kv.get(checkpointKey),now=Date.now();
      if(!saved)return false;
      if(saved.until<=now){kv.delete(checkpointKey);return false}
      const seats=saved.seats.filter(q=>q.until>now);
      if(!seats.length)return false;
      const game=Match.restore(saved.match);
      if(game.code!==code||!active(game))return false;
      // Never recreate a player whose exit has already been confirmed.
      const roster=new Set(seats.map(q=>q.id));
      for(const [id,p] of game.players)if(!p.bot&&!roster.has(id))game.remove(id);
      if(!active(game)||!game.humans)return false;
      if(rollback){
        for(const link of [...this.links.values()])this.detach(link,null,4001);
        for(const q of this.absent.values())clearTimeout(q.timer);
        this.absent.clear();
      }
      this.game=game;this.saved=true;this.created=saved.created;
      this.invite=saved.invite;this.listed=!this.invite&&saved.listed;
      this.frame=saved.frame;this.round=saved.round;
      this.lastAd=null;this.nextIndex=0;this.nextSave=0;this.adPhase=null;
      for(const seat of seats){
        const p=game.players.get(seat.id);
        if(p)this.hold(p,seat);
      }
      this.pauseEmpty();
      this.report('room-restored');
      return true;
    }catch(error){this.report('restore-failed',null,error);return false}
  }
  // The directory runs in a separate object. List writes never gate a game
  // tick. Leases expire even when an instance stops without a close event.
  directoryTable(){
    const sql=this.ctx.storage.sql;
    if(!this.hasTable){
      sql.exec('CREATE TABLE IF NOT EXISTS open_games (code TEXT PRIMARY KEY, updated INTEGER, info TEXT)');
      this.hasTable=true;
    }
    return sql;
  }
  advertise(code,room){
    const sql=this.directoryTable();
    if(room){
      sql.exec('INSERT OR REPLACE INTO open_games(code,updated,info) VALUES(?,?,?)',code,Date.now(),JSON.stringify(room));
      if(!this.purgeAt||Date.now()>this.purgeAt){
        this.purgeAt=Date.now()+45000;
        sql.exec('DELETE FROM open_games WHERE updated < ?',Date.now()-60000);
      }
    }else sql.exec('DELETE FROM open_games WHERE code=?',code);
  }
  browse(){
    const rows=this.directoryTable().exec('SELECT info FROM open_games WHERE updated >= ? ORDER BY updated DESC LIMIT 200',Date.now()-50000).toArray();
    return rows.map(row=>JSON.parse(row.info)).sort((a,b)=>
      Number(b.phase==='lobby')-Number(a.phase==='lobby')||b.names.length-a.names.length||a.created-b.created);
  }
  listRoom(remove=false){
    if(!this.listed||!this.game)return;
    const g=this.game,code=g.code;
    const open=!remove&&g.humans>this.absent.size&&g.players.size<g.capacity&&['wave','break','lobby'].includes(g.phase);
    const entry=open?{code,map:g.arena.id,phase:g.phase,wave:g.wave,capacity:g.capacity,
      names:[...g.players.values()].sort((a,b)=>(b.id===g.host)-(a.id===g.host)).map(p=>p.name),bots:g.players.size-g.humans,created:this.created,hunt:g.hunt,
      difficulty:g.options.difficulty,hordeSize:g.options.hordeSize??1,swarm:g.options.swarm,endless:g.options.endless,weekly:g.options.weekly,protectGenerator:g.options.protectGenerator}:null;
    const msg=JSON.stringify(entry);
    if(msg===this.lastAd&&(this.nextIndex>Date.now()||!open))return;
    this.lastAd=msg;this.nextIndex=Date.now()+18000;
    const prev=this.indexSent||Promise.resolve();
    this.indexSent=prev.then(()=>directory(this.env).advertise(code,entry))
      .catch(()=>{this.nextIndex=0;this.lastAd=null});
    this.ctx.waitUntil(this.indexSent);
  }
  fetch(req){
    const mode=new URL(req.url).searchParams.get('mode'),code=req.headers.get('X-Tide-Code');
    if(!this.game)this.restoreRoom(code);
    const [client,server]=Object.values(new WebSocketPair());
    const respond=()=>new Response(null,{status:101,webSocket:client});
    server.accept();
    if(this.links.size>=12){
      reply(server,{type:'error',text:'Room busy. Try again shortly.'});server.close(1000);return respond();
    }
    const now=Date.now();
    const link={socket:server,mode,code,seen:this.frame,last:now,budget:100,at:now,backlog:[],base:null};
    this.links.set(server,link);
    link.deadline=setTimeout(()=>this.drop(link,'Connection timed out.'),10000);
    server.addEventListener('message',e=>{
      try{this.receive(link,e.data)}catch(error){
        this.report('receive',link,error);
        this.drop(link,'Connection interrupted. Rejoin with your room code.');
      }
    });
    server.addEventListener('close',e=>{
      // An explicit leave removes the link in receive(). A proxy or a
      // server restart can also produce a normal close or Going Away.
      this.interrupt(link,'close',e.code);
    });
    server.addEventListener('error',()=>this.interrupt(link,'socket'));
    return respond();
  }
  report(event,link,error){
    // Never include packets, invite codes, recovery keys, names or error text.
    const info={event,map:this.game?.arena.id,wave:this.game?.wave,frame:this.frame,slot:link?.p?.slot};
    if(error instanceof Error){
      info.kind=error.name;info.at=error.stack?.match(/:(\d+:\d+)\)?(?:\n|$)/)?.[1];
      console.error(info);
    }else{
      if(typeof error==='number')info.code=error;
      console.warn(info);
    }
  }
  reclaim(token){
    if(!active(this.game)||typeof token!=='string'||token.length!==32)return;
    const now=Date.now();
    // The previous connection can still be half-open. Detach it before
    // binding the same player so a delayed close cannot remove the new link.
    for(const old of [...this.absent.values(),...this.links.values()]){
      if(!old.recovery||(old.until!=null&&old.until<=now))continue;
      if(old.token!==token&&!(old.prior===token&&old.priorUntil>now))continue;
      if(old.socket)this.detach(old);
      else{
        clearTimeout(old.timer);
        this.absent.delete(old.p.id);
      }
      releaseControls(old.p);
      return old;
    }
  }
  enter(link,m){
    const {code,mode,socket}=link;
    if(m.type!=='enter'||mode!==m.mode)return this.drop(link,'Invalid room request.');
    if(mode==='join'&&!this.game)return this.drop(link,'Room not found. Refresh the list and try again.');
    // Require an explicit choice from modern hosts. Preserve older unlisted
    // rooms, but never let any protocol version bypass an invitation.
    const friends=mode==='host'&&m.inviteOnly===true;
    if(friends&&m.listed!==false)return this.drop(link,'Choose Invite friends to host privately.');
    if(mode==='host'&&m.compact===true&&m.listed!==true&&!friends)return this.drop(link,'Choose Open public lobby or Invite friends.');
    const resume=Object.hasOwn(m,'resume');
    const old=resume&&mode==='join'&&this.reclaim(m.resume);
    if(resume&&!old)return this.drop(link,'Reconnect expired. Search for the squad to rejoin.');
    const invited=!!this.invite&&mode==='join'&&m.invite===this.invite&&m.publicOnly!==true;
    if(!resume&&(this.invite||m.invite)&&!invited)return this.drop(link,'This invitation is missing or expired.');
    if(!resume&&mode==='join'&&(invited||m.publicOnly===true||m.compact===true)&&((!this.listed&&!invited)||this.absent.size===this.game.humans||
      (!active(this.game)&&this.game.phase!=='lobby')))return this.drop(link,'Lobby closed. Refresh to see open squads.');
    if(mode==='host'&&this.game)return this.drop(link,'Room code in use. Please create another room.');
    if(!this.game){
      const map=roomMaps.includes(m.map)?m.map:'ashfield';
      this.game=new Match(code,false,map,m.hunt===true,mode==='host'&&m.capacity===5?5:4);
      this.game.configure(m);
      this.game.dedicated=true;
      this.invite=friends?key(24):undefined;
      this.listed=mode==='shared'||(mode==='host'&&m.listed===true);
      this.created=Date.now();this.lastAd=null;this.nextIndex=0;
    }
    const p=old?.p||this.game.add(key(12),cleanName(m.name),m.kit,m.finish,m.character);
    if(!p)return this.drop(link,'This room is full.');
    link.wire=m.wire===2?2:1;
    link.canker=m.canker===true;
    link.compact=link.wire===2&&link.canker&&m.compact===true;
    link.lowData=link.compact&&m.lowData===true;
    link.p=p;clearTimeout(link.deadline);
    link.recovery=resume||m.recovery===true;
    if(link.recovery)link.token=key(32);
    if(resume){
      // A lost welcome must be retryable until the client acknowledges it.
      link.prior=m.resume;
      link.priorUntil=old.prior===m.resume?old.priorUntil:(old.until??Date.now()+graceMs);
      this.report('resumed',link);
    }
    try{
      reply(socket,{type:'welcome',wire:link.wire,id:p.id,code,solo:false,shared:code===shared,
        listed:this.listed,invite:this.invite,resume:link.token,resumed:resume,seq:p.ack});
    }catch{return this.interrupt(link,'welcome')}
    if(active(this.game)&&this.tick==null){
      this.startClock();
      this.listRoom();
    }
    this.nextSave=0;
    this.publish();
    if(!this.sweep)this.sweep=setInterval(()=>{
      if(this.listed&&Date.now()>=this.nextIndex)this.listRoom();
      for(const c of this.links.values())if(Date.now()-c.last>45000)this.interrupt(c,'timeout');
    },10000);
  }
  receive(link,data){
    if(!this.links.has(link.socket))return;
    if(typeof data!=='string'||data.length>1536)return this.drop(link,'Invalid control message.');
    const now=Date.now();
    let raw;
    try{raw=JSON.parse(data)}catch{return this.drop(link,'Invalid packet.')}
    const m=link.wire===2&&Array.isArray(raw)?unpackInput(raw):raw;
    if(!m||typeof m!=='object'||Array.isArray(m))return this.drop(link,'Invalid packet.');
    const input=m.type==='input'&&link.p&&m.round===this.round&&Number.isSafeInteger(m.seq)&&m.seq>link.p.ack&&m.seq<=1e9;
    if(!admit(link,now,input)){
      this.report('control-limit',link);
      return this.drop(link,'Too many controls.');
    }
    if(!link.p)return this.enter(link,m);
    if(m.type==='bandwidth'){link.lowData=link.compact&&m.lowData===true;return}
    if(m.type==='leave')return this.drop(link);
    if(link.prior&&(m.type==='ping'||input)){
      link.prior=null;
      // Do not resurrect the old ticket if a restart follows this ACK.
      this.saveRoom(true);
    }
    if(Number.isSafeInteger(m.seen)&&m.seen<=this.frame)link.seen=Math.max(link.seen,m.seen);
    if(m.type==='ping'){
      try{reply(link.socket,{type:'pong',nonce:m.nonce,queue:link.p.queue.length,wait:link.wait||0})}
      catch{this.interrupt(link,'pong')}
      return;
    }
    if(m.type==='refresh'){
      if(!link.refreshed||now-link.refreshed>500){
        link.refreshed=now;link.base=null;this.publish();
      }
      return;
    }
    if(m.type==='standby'||m.type==='customize'){
      if(this.game.phase==='lobby'&&apply(this.game,link.p,m))this.publish();
      return;
    }
    if(m.type==='start'){
      if(link.p.id!==this.game.host||active(this.game))return;
      this.game.begin(link.p.id);
      this.round++;
      this.publish();
      this.startClock();
      return;
    }
    if(m.type==='difficulty'||m.type==='hordeSize'||m.type==='swarm'){
      const lobby=this.game.phase==='lobby';
      if((!lobby||m.round!==undefined)&&m.round!==this.round)return;
      if(apply(this.game,link.p,m)){
        this.nextSave=0;
        this.listRoom();
        if(lobby)this.publish();
      }
      return;
    }
    if(m.round!==this.round||!active(this.game))return;
    if(m.type==='mark'||m.type==='interact'||m.type==='emote'||m.type==='ready')apply(this.game,link.p,m);
    if(input){
      const p=link.p;
      // Discard the backlog only when a real burst follows silence. A fresh
      // pair of taps arriving together should still run on successive ticks.
      if(now<=link.drainUntil&&(p.queue.length>=3||now<link.batchUntil)&&m.seq>(p.queue.at(-1)?.seq??p.ack)){
        p.queue.length=0;p.missed=0;link.batchUntil=now+tickMs;
      }
      apply(this.game,p,m,Math.min(12,4+p.missed));
      const q=p.queue.at(-1);
      if(q&&q.seq===m.seq&&q.received===undefined)q.received=now;
    }
    if(m.type==='buy'&&typeof m.item==='string'&&m.item.length<=48)apply(this.game,link.p,m);
  }
  startClock(){
    clearTimeout(this.tick);
    this.next=Date.now()+tickMs;
    this.tick=setTimeout(()=>this.advance(),tickMs);
  }
  advance(){
    this.tick=null;
    if(!active(this.game)||this.game.humans===this.absent.size)return;
    const now=Date.now();
    // When the entire team has gone silent, don't keep playing an empty
    // match for the full socket timeout. A healthy teammate keeps it live.
    if(now>=(this.checkIdle||0)){
      this.checkIdle=now+1000;
      const live=[...this.links.values()].filter(c=>c.p);
      if(live.length&&live.every(c=>c.recovery&&now-c.last>=10000)){
        for(const c of live)this.interrupt(c,'squad-timeout');
        return;
      }
    }
    // Catch up after brief scheduler jitter, bounding per-turn work.
    let steps=0;
    try{
      while(this.next<=now&&steps<4&&active(this.game)){
        this.game.step();this.next+=tickMs;steps++;
      }
      if(steps)this.publish();
    }catch(error){
      // Restart once from a known good tick. Bound retries in case the
      // checkpoint itself triggers the same deterministic fault.
      this.report('simulation',null,error);
      if(this.game&&now>=(this.retryAfter||0)){
        this.retryAfter=now+30000;
        if(this.restoreRoom(this.game.code,true))return;
      }
      this.shutdown();
      for(const c of this.links.values())this.drop(c,'The match stopped unexpectedly. Start a new room.');
      return;
    }
    if(!active(this.game))return;
    if(this.next<=now)this.next=now+tickMs;
    this.tick=setTimeout(()=>this.advance(),Math.max(1,this.next-Date.now()));
  }
  publish(){
    if(!this.game)return;
    if(!active(this.game)&&this.absent.size){
      // Never carry a held seat (especially the leader) into a rematch.
      for(const q of this.absent.values()){
        clearTimeout(q.timer);this.game.remove(q.p.id);
      }
      this.absent.clear();
      if(!this.game.humans)return this.shutdown();
    }
    const s=this.game.state(true);
    if(this.listed&&(s.phase!==this.adPhase||s.wave!==this.adWave||s.host!==this.adHost||s.players.length!==this.adCount)){
      this.listRoom();
      this.adPhase=s.phase;this.adWave=s.wave;this.adHost=s.host;this.adCount=s.players.length;
    }
    s.listed=!!this.listed;
    if((s.phase==='won'||s.phase==='over')&&!this.game.record){
      const game=this.game,round=this.round;
      game.record={pending:true};
      this.ctx.waitUntil(this.track(game,s).then(record=>{
        if(this.game===game&&this.round===round){game.record=record;this.publish()}
      }).catch(()=>{if(this.game===game&&this.round===round)game.record={offline:true}}));
    }
    s.dedicated=true;
    s.round=this.round;
    s.frame=++this.frame;
    const current=roomSnapshot(s,s.enemies);
    let legacy,classic;
    const packets=new Map();
    for(const link of this.links.values()){
      if(!link.p)continue;
      if(link.lastAck!==link.p.ack){
        link.lastAck=link.p.ack;
        const at=link.p.input?.received;
        if(at!==undefined){
          const ms=Math.min(2000,Math.max(0,Date.now()-at));
          link.wait=Math.round(link.wait==null?ms:link.wait*.8+ms*.2);
        }
      }
      // Slow screens do not block other players. Keep distinct events while
      // coalescing old positions until this guest acknowledges another frame.
      const gap=this.frame-link.base?.frame;
      if(active(this.game)&&link.base?.round===this.round&&link.base.phase===s.phase&&
         ((link.base.frame-link.seen>=16&&gap<8)||(link.lowData&&gap<4))){
        link.backlog.push(...current.events);
        if(link.backlog.length>350)link.backlog.splice(0,link.backlog.length-350);
        continue;
      }
      // Per-connection baselines on an ordered stream. Healthy peers share
      // the same serialized payload, even in a mixed-version room.
      // A tab opened on v1.4 cannot decode the Bloom flag. Keep its
      // baseline separate until the player reloads for the new models.
      let world=current;
      if(!link.compact){
        // Cached clients do not have a Quill rig.
        classic??=current.enemies.some(a=>a[1]==='quill')?
          {...current,enemies:current.enemies.map(a=>a[1]==='quill'?[a[0],'walker',...a.slice(2,11)]:a)}:current;
        world=classic;
        if(!link.canker){
          legacy??=classic.enemies.some(a=>a[1]==='canker')?
            {...classic,enemies:classic.enemies.map(a=>a[1]==='canker'?[a[0],'brute',...a.slice(2,11)]:a)}:classic;
          world=legacy;
        }
      }
      let group=packets.get(link.base);
      if(!group){group={};packets.set(link.base,group)}
      const motion=link.compact&&world.enemies.length>=24;
      const format=link.compact?0:link.wire+(link.canker?0:2);
      let packet=group[format];
      const encode=msg=>motion?compactPacket(msg,link.base,world):JSON.stringify(link.wire===2?packFrame(msg):msg);
      if(!packet){
        const msg=directFrame(link.base,world,link.wire===2?200:40,motion);
        packet=group[format]={msg,raw:encode(msg)};
      }
      try{
        link.socket.send(link.backlog.length?
          encode({...packet.msg,events:[...link.backlog,...s.events]}):packet.raw);
        link.backlog.length=0;
        link.base=world;
      }catch{queueMicrotask(()=>this.interrupt(link,'send'))}
    }
    this.saveRoom();
  }
  // The roster stays in its match. The record object receives only aggregate
  // results, and its name is a one-way digest in a separate room namespace.
  async track(game,s){
    const team=(game.op?.team||[]).slice(0,12).map(q=>q.toLowerCase()).sort();
    const identity=[team,s.map,s.hunt,s.options.recordDifficulty||s.options.difficulty,s.options.endless,s.options.weekly];
    if(s.map==='fortress'&&s.options.protectGenerator===false)identity.push('no-generator');
    const size=s.options.recordHordeSize??s.options.hordeSize??1;
    if(s.options.swarm)identity.push('swarm');
    if(size!==1)identity.push('horde-'+size);
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(identity)));
    const code=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
    const record=this.env.ROOMS.get(this.env.ROOMS.idFromName('scores/v13/'+code));
    const win=s.phase==='won'&&!s.operation?.early;
    const safe=win&&s.players.length===team.length&&s.players.every(p=>p.hp>0)&&(s.hunt||s.operation?.aboard===team.length);
    return record.score({wave:s.wave,time:s.age,win,safe});
  }
  async score({wave,time,win,safe}){
    const current=await this.ctx.storage.get('record')||{wave:0,time:0,runs:0,wins:0,safe:0};
    current.wave=Math.max(wave,current.wave);current.runs++;
    if(win){current.wins++;current.time=Math.min(current.time||Infinity,time)}
    if(safe)current.safe++;
    await this.ctx.storage.put('record',current);
    return current;
  }
  detach(link,reason,code=1000){
    if(!this.links.delete(link.socket))return false;
    clearTimeout(link.deadline);
    try{if(reason)reply(link.socket,{type:'error',text:reason})}catch{}
    try{link.socket.close(code)}catch{}
    return true;
  }
  interrupt(link,event,code){
    if(!this.links.has(link.socket))return;
    if(!link.recovery||!link.p||!active(this.game))return this.drop(link,event==='timeout'?'Connection timed out.':undefined);
    this.report(event,link,code);
    this.detach(link,null,4001);
    this.hold(link.p,link);
    this.pauseEmpty();
    this.saveRoom(true);
  }
  hold(p,{token,prior,priorUntil,until=Date.now()+graceMs}){
    // A reserved seat must not keep a dropped ember away from the squad.
    this.game.returnEmbers(p.id);
    releaseControls(p);
    const held={recovery:true,p,token,prior,priorUntil,until};
    this.absent.set(p.id,held);
    held.timer=setTimeout(()=>{
      if(this.absent.get(p.id)!==held)return;
      this.absent.delete(p.id);
      this.report('expired',held);
      this.removePlayer(p);
    },Math.max(1,until-Date.now()));
  }
  pauseEmpty(){
    if(this.game.humans!==this.absent.size)return;
    clearTimeout(this.tick);this.tick=null;
    this.listRoom(true);
  }
  drop(link,reason){
    if(this.detach(link,reason)&&link.p&&this.game)this.removePlayer(link.p);
  }
  removePlayer(p){
    this.nextSave=0;
    this.game.remove(p.id);
    if(!this.game.humans)return this.shutdown();
    this.pauseEmpty();
    this.publish();
  }
  shutdown(){
    this.forgetRoom();this.retryAfter=0;
    this.listRoom(true);this.listed=false;this.invite=undefined;this.adCount=0;
    for(const q of this.absent.values())clearTimeout(q.timer);
    this.absent.clear();
    clearTimeout(this.tick);
    clearInterval(this.sweep);
    this.tick=this.sweep=null;this.game=null;this.round=this.frame=0;
  }
}
