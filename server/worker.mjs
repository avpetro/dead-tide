import {packFrame,unpackInput} from '../src/tide/wire.js';
import {DurableObject} from 'cloudflare:workers';
import {Match,apply,DT,encodeHorde,directFrame} from './simulation.mjs';

const shared='SQUAD2',alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const key=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>alphabet[b&31]).join('');
const validCode=/^[A-Z0-9]{6}$/;
const maps=['ashfield','vesper','town','pier','blackwater','fortress'];
const cleanName=name=>String(name||'').replace(/[^a-zA-Z0-9 _.-]/g,'').trim().slice(0,16)||'Survivor';
const active=g=>g&&['break','wave'].includes(g.phase);
const reply=(socket,msg)=>socket.send(JSON.stringify(msg));
const tickMs=DT*1000;
const directory=env=>env.ROOMS.get(env.ROOMS.idFromName('directory/open-v14'));
const indexHeaders={'Cache-Control':'no-store, max-age=0','X-Content-Type-Options':'nosniff'};

export default {
  async fetch(req,env){
    const url=new URL(req.url);
    if(url.pathname==='/health')return Response.json({game:'dead-tide',version:'20.0',server:'durable-object',hz:1/DT},{headers:{'Cache-Control':'no-store'}});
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

// One live simulation per invite. The first player is the lobby leader,
// with no simulation, bandwidth, or input-timing advantage during play.
// Standard WebSockets keep volatile game state in memory while connected.
export class SquadRoom extends DurableObject {
  constructor(ctx,env){
    super(ctx,env);
    this.links=new Map();
    this.game=null;
    this.frame=0;this.round=0;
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
    const open=!remove&&g.players.size>0&&g.players.size<g.capacity&&['wave','break','lobby'].includes(g.phase);
    const entry=open?{code,map:g.arena.id,phase:g.phase,wave:g.wave,capacity:g.capacity,
      names:[...g.players.values()].map(p=>p.name),created:this.created,hunt:g.hunt,
      difficulty:g.options.difficulty,endless:g.options.endless,weekly:g.options.weekly}:null;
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
      try{this.receive(link,e.data)}catch{this.drop(link,'Connection interrupted. Rejoin with your room code.')}
    });
    server.addEventListener('close',()=>this.drop(link));
    server.addEventListener('error',()=>this.drop(link));
    return respond();
  }
  enter(link,m){
    const {code,mode,socket}=link;
    if(m.type!=='enter'||mode!==m.mode)return this.drop(link,'Invalid room request.');
    if(mode==='join'&&!this.game)return this.drop(link,'Room not found. Check the code and try again.');
    if(mode==='join'&&m.publicOnly===true&&(!this.listed||(!active(this.game)&&this.game.phase!=='lobby')))return this.drop(link,'Lobby closed. Refresh to see open squads.');
    if(mode==='host'&&this.game)return this.drop(link,'Room code in use. Please create another room.');
    if(!this.game){
      const map=maps.includes(m.map)?m.map:'ashfield';
      this.game=new Match(code,false,map,m.hunt===true,mode==='host'&&m.capacity===5?5:4);
      this.game.configure(m);
      this.game.dedicated=true;
      this.listed=mode==='shared'||(mode==='host'&&m.listed===true);
      this.created=Date.now();this.lastAd=null;this.nextIndex=0;
    }
    const p=this.game.add(key(12),cleanName(m.name),m.kit,m.finish);
    if(!p)return this.drop(link,'This room is full.');
    link.wire=m.wire===2?2:1;
    link.p=p;clearTimeout(link.deadline);
    reply(socket,{type:'welcome',wire:link.wire,id:p.id,code,solo:false,shared:code===shared,listed:this.listed});
    this.publish();
    if(!this.sweep)this.sweep=setInterval(()=>{
      if(this.listed&&Date.now()>=this.nextIndex)this.listRoom();
      for(const c of this.links.values())if(Date.now()-c.last>45000)this.drop(c,'Connection timed out.');
    },10000);
  }
  receive(link,data){
    if(!this.links.has(link.socket))return;
    if(typeof data!=='string'||data.length>1536)return this.drop(link,'Invalid control message.');
    const now=Date.now();
    link.budget=Math.min(100,link.budget+(now-link.at)*.075)-1;
    if(link.budget<0)return this.drop(link,'Too many controls.');
    link.at=link.last=now;
    const raw=JSON.parse(data);
    const m=link.wire===2&&Array.isArray(raw)?unpackInput(raw):raw;
    if(!m||typeof m!=='object'||Array.isArray(m))return this.drop(link,'Invalid packet.');
    if(!link.p)return this.enter(link,m);
    if(Number.isSafeInteger(m.seen)&&m.seen<=this.frame)link.seen=Math.max(link.seen,m.seen);
    if(m.type==='ping'){reply(link.socket,{type:'pong',nonce:m.nonce,queue:link.p.queue.length,wait:link.wait||0});return}
    if(m.type==='refresh'){
      if(!link.refreshed||now-link.refreshed>500){
        link.refreshed=now;link.base=null;this.publish();
      }
      return;
    }
    if(m.type==='standby'&&this.game.phase==='lobby'&&link.p.id!==this.game.host){
      if(link.standbyAt>now)return;
      link.standbyAt=now+450;link.p.ready=!!m.ready;
      this.publish();return;
    }
    if(m.type==='start'){
      if(link.p.id!==this.game.host||active(this.game))return;
      this.game.begin(link.p.id);
      this.round++;
      this.publish();
      this.next=Date.now()+tickMs;
      this.tick=setTimeout(()=>this.advance(),tickMs);
      return;
    }
    if(m.round!==this.round||!active(this.game))return;
    if(m.type==='mark'||m.type==='interact'||m.type==='emote')apply(this.game,link.p,m);
    if(m.type==='input'){
      const p=link.p;
      apply(this.game,p,m,Math.min(12,4+p.missed));
      const q=p.queue.at(-1);
      if(q&&q.seq===m.seq&&q.received===undefined)q.received=now;
    }
    if(m.type==='buy'&&typeof m.item==='string'&&m.item.length<=48)apply(this.game,link.p,m);
  }
  advance(){
    if(!active(this.game))return;
    const now=Date.now();
    // Catch up after brief scheduler jitter, bounding per-turn work.
    let steps=0;
    while(this.next<=now&&steps<4&&active(this.game)){
      this.game.step();this.next+=tickMs;steps++;
    }
    if(steps)this.publish();
    if(!active(this.game))return;
    if(this.next<=now)this.next=now+tickMs;
    this.tick=setTimeout(()=>this.advance(),Math.max(1,this.next-Date.now()));
  }
  publish(){
    if(!this.game)return;
    const s=this.game.state();
    if(this.listed&&(s.phase!==this.adPhase||s.wave!==this.adWave||s.host!==this.adHost||s.players.length!==this.adCount)){
      this.listRoom();
      this.adPhase=s.phase;this.adWave=s.wave;this.adHost=s.host;this.adCount=s.players.length;
    }
    if(s.phase==='lobby')s.ready=s.players.filter(q=>this.game.players.get(q.id).ready).map(q=>q.id);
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
    s.enemies=encodeHorde(s.enemies);
    const world=JSON.parse(JSON.stringify(s));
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
      if(active(this.game)&&link.base&&link.base.frame-link.seen>=16&&
         link.base.round===this.round&&this.frame-link.base.frame<8){
        link.backlog.push(...s.events);
        if(link.backlog.length>350)link.backlog.splice(0,link.backlog.length-350);
        continue;
      }
      // Per-connection baselines on an ordered stream. Healthy peers share
      // the same serialized payload, even in a mixed-version room.
      let group=packets.get(link.base);
      if(!group){group={};packets.set(link.base,group)}
      let packet=group[link.wire];
      const encode=msg=>JSON.stringify(link.wire===2?packFrame(msg):msg);
      if(!packet){
        const msg=directFrame(link.base,world,link.wire===2?200:40);
        packet=group[link.wire]={msg,raw:encode(msg)};
      }
      try{
        link.socket.send(link.backlog.length?
          encode({...packet.msg,events:[...link.backlog,...s.events]}):packet.raw);
        link.backlog.length=0;
        link.base=world;
      }catch{queueMicrotask(()=>this.drop(link))}
    }
  }
  // The roster stays in its match. The record object receives only aggregate
  // results, and its name is a one-way digest in a separate room namespace.
  async track(game,s){
    const team=(game.op?.team||[]).slice(0,12).map(q=>q.toLowerCase()).sort();
    const identity=[team,s.map,s.hunt,s.options.difficulty,s.options.endless,s.options.weekly];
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
  drop(link,reason){
    if(!this.links.delete(link.socket))return;
    clearTimeout(link.deadline);
    try{if(reason)reply(link.socket,{type:'error',text:reason})}catch{}
    try{link.socket.close(1000)}catch{}
    if(!link.p||!this.game)return;
    this.game.remove(link.p.id);
    if(this.game.players.size){this.publish();return}
    this.listRoom(true);this.listed=false;this.adCount=0;
    clearTimeout(this.tick);
    clearInterval(this.sweep);
    this.tick=this.sweep=null;this.game=null;this.round=this.frame=0;
  }
}
