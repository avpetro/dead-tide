import {queueInput} from 'tide/controls.js';
import {validInfected,MAX_HORDE,encodeHorde,decodeHorde} from 'tide/frames.js';
// Single-file client. Solo stays entirely on this machine. In co-op the host
// simulates the room and a WebRTC data channel carries each guest's inputs.
import {Match} from 'match';
import {clamp,DT,arenaFor,guns,tiers} from 'tide/shared.js';
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const randomKey=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>alphabet[b%32]).join('');
const name=s=>String(s||'').replace(/[^a-zA-Z0-9 _.-]/g,'').trim().slice(0,16)||'Survivor';
const address=c=>'deadtide-v25-'+c;
function siteKey(){
  const {protocol,origin,pathname}=window.location;
  if(protocol!=='https:'&&protocol!=='http:')return '';
  return origin+pathname.replace(/\/index\.html$/i,'/').replace(/\/+$/,'');
}
// The code doubles as the PeerJS address so people can still join by code.
// The full site key is checked in the shared handshake to catch collisions.
function siteCode(key){
  let hash=2166136261;
  for(let i=0;i<key.length;i++)hash=Math.imul(hash^key.charCodeAt(i),16777619);
  return Array.from({length:6},(_,i)=>alphabet[(hash>>>(i*5))&31]).join('');
}
const num=x=>Number.isFinite(x)?x:0;
export function apply(room,p,m,bufferSize=5){
  if(m.type==='customize'||m.type==='standby')return room.customize(p,m);
  if(m.type==='difficulty')return room.changeDifficulty(p,m.difficulty);
  if(m.type==='swarm')return room.changeSwarm(p,m.swarm);
  if(m.type==='hordeSize')return room.changeHordeSize(p,m.hordeSize);
  if(m.type==='emote')room.emote(p,m.emote);
  if(m.type==='mark')room.mark(p);
  if(m.type==='interact')room.interact(p,m);
  if(m.type==='start')room.begin(p.id);
  if(m.type==='ready')room.skip(p,m);
  if(m.type==='shop')room.shop(p,m.open);
  if(m.type==='buy')room.buy(p,m.item);
  if(m.type==='pause'&&room.solo){room.paused=!!m.on;p.queue=[]}
  if(m.type!=='input'||room.shopping||room.paused||p.hp<=0||!['wave','break'].includes(room.phase))return;
  const i={seq:Math.floor(clamp(num(m.seq),0,1e9)),yaw:clamp(num(m.yaw),-1e5,1e5),pitch:clamp(num(m.pitch),-1.42,1.42),r:clamp(num(m.r),-1,1),f:clamp(num(m.f),-1,1)};
  i.slot=m.slot===1||m.slot===2||m.slot===3?m.slot:0;
  if(['grenade','lure','wire','med','kit','post','melee'].includes(m.item))i.item=m.item;
  for(const key of ['deploy','jump','crouch','sprint','aim','fire','use','buy','switch','load'])i[key]=m[key]===true;
  // Older peers send only fire. Preserve the leading edge, not every tick
  // of a held button. A tap cannot manufacture a fire command on its own.
  i.tap=i.fire&&(m.tap===true||(m.tap===undefined&&!(p.queue.at(-1)??p.input)?.fire));
  queueInput(p,i,bufferSize);
}
export function createLink(){
  let peer,channel,timer,deadline,retry,reconnect,room,self,closed=false,joined=false,site='';
  const connected=new Map();
  const post=data=>{if(!closed)link.onmessage?.({data})};
  const deliver=m=>post(JSON.stringify(m));
  const fail=text=>{if(!closed){deliver({type:'error',text});close()}};
  function close(){
    if(closed)return;
    closed=true;link.readyState=3;clearInterval(timer);clearTimeout(deadline);clearTimeout(retry);clearTimeout(reconnect);
    peer?.destroy();link.onclose?.()
  }
  function received(conn){
    if(!room||room.solo){conn.close();return}
    let player;const giveUp=setTimeout(()=>{if(!player)conn.close()},13000);
    conn.on('data',raw=>{
      if(typeof raw!=='string'||raw.length>2048)return;
      let m;try{m=JSON.parse(raw)}catch{return}
      if(!m||typeof m!=='object')return;
      if(!player){
        if(m.type!=='enter'||m.mode!=='join'||m.code!==room.code){conn.close();return}
        if(m.site&&m.site!==site){
          conn.send(JSON.stringify({type:'error',text:'This shared room belongs to a different site. Ask the host for a private invite.'}));return
        }
        player=room.add(randomKey(12),name(m.name),m.kit,m.finish,m.character);
        if(!player){conn.send(JSON.stringify({type:'error',text:'This room is full.'}));return}
        clearTimeout(giveUp);connected.set(player.id,conn);
        conn.send(JSON.stringify({type:'welcome',id:player.id,code:room.code,solo:false,shared:!!site}));
      }else apply(room,player,m);
    });
    const bye=()=>{clearTimeout(giveUp);if(player){connected.delete(player.id);room.remove(player.id);player=null}};
    conn.on('close',bye);conn.on('error',bye)
  }
  function host(m,code){
    room=new Match(code,m.mode==='solo',m.map,m.hunt,m.mode==='host'?m.capacity:5);room.configure(m);self=room.add(randomKey(12),name(m.name),m.kit,m.finish,m.character);
    if(room.solo)room.begin(self.id);
    deliver({type:'welcome',id:self.id,code,solo:room.solo,shared:!!site});
    if(closed)return;
    // In solo the animation loop owns time. No second clock, JSON roundtrip
    // or network prediction can get ahead of the player's movement.
    if(room.solo){
      link.advance=i=>{
        if(i)apply(room,self,i);
        room.step();
        return room.state();
      };
      deliver(room.state());
      return;
    }
    let tick=0,previous=performance.now(),elapsed=0;
    timer=setInterval(()=>{
      const now=performance.now();
      elapsed+=Math.min(500,now-previous);previous=now;
      let broadcast=false;
      while(elapsed>=DT*1000){
        elapsed-=DT*1000;
        room.step();if(++tick%2===0)broadcast=true;
      }
      if(!broadcast)return;
      const s=room.state();
      // A thousand named rows exceed the direct channel's packet budget.
      // Use the same compact tuples as Cloudflare for dense groups.
      const raw=JSON.stringify(s.enemies.length>64?{...s,enemies:encodeHorde(s.enemies)}:s);
      for(const conn of connected.values())if(conn.open&&(conn.dataChannel?.bufferedAmount??0)<128000)conn.send(raw);
      deliver(s)
    },DT*1000)
  }
  function enter(m){
    if(room||deadline)return;
    if(m.mode==='solo'){host(m,randomKey(6));return}
    if(m.mode==='shared'){
      site=siteKey();
      if(!site){fail('Open the hosted site to use its shared room, or join with a room code.');return}
    }
    const code=site?siteCode(site):m.mode==='join'?m.code:randomKey(6);
    if(!/^[A-Z0-9]{6}$/.test(code)){fail('Enter the six characters from the room code.');return}
    deadline=setTimeout(()=>fail('Connection timed out. Keep the host tab open and try again, or use the server edition.'),18000);
    attempt(m,code,m.mode==='join',0);
  }
  function attempt(m,code,joining,tries){
    let current,opened=false;
    try{current=peer=new window.Peer(joining?address(randomKey(15)):address(code),{secure:true,debug:0})}catch{fail('WebRTC is unavailable in this browser.');return}
    const active=()=>!closed&&current===peer;
    // Only the winner of the unique site address can start the match. A
    // concurrent arrival waits for that host and never invents a second room.
    function asGuest(delay){
      peer=null;channel=null;current.destroy();
      retry=setTimeout(()=>{if(!closed)attempt(m,code,true,tries+1)},delay)
    }
    function lost(){
      if(!active())return;
      if(joined){close();return}
      if(site&&tries<3){asGuest(tries*450);return}
      fail(site?'The shared host is unavailable. Ask the host to keep the game open, then retry.':'Room unavailable. Check the code and that the host is online.')
    }
    current.on('open',()=>{
      if(opened||!active())return;opened=true;
      if(!joining){clearTimeout(deadline);host(m,code);return}
      channel=current.connect(address(code),{serialization:'raw',reliable:true});
      if(!channel){lost();return}
      channel.on('open',()=>{if(active())channel.send(JSON.stringify({...m,mode:'join',code,site}))});
      channel.on('data',raw=>{
        if(!active()||typeof raw!=='string'||raw.length>120000)return;
        let state;try{state=JSON.parse(raw)}catch{return}
        if(!state||typeof state!=='object')return;
        if(state.type==='welcome'){
          if(joined||state.code!==code||!/^[A-Z0-9]{12}$/.test(state.id))return;
          if(site&&state.shared!==true){fail('This room is private. Ask your host for an invite.');return}
          clearTimeout(deadline);joined=true;state.solo=false;
        }else if(state.type==='state'){
          if(!joined||!Array.isArray(state.players)||state.players.length>5||!Array.isArray(state.enemies)||state.enemies.length>MAX_HORDE)return;
          if(!['pier','blackwater','town','ashfield','vesper','evergreen','eden','fortress'].includes(state.map)||typeof state.hunt!=='boolean')return;
          const length=arenaFor(state.map).bars.length;
          if(![state.bars,state.repair].every(v=>Array.isArray(v)&&v.length===length&&v.every(Number.isFinite)))return;
          if(Array.isArray(state.enemies[0]))state.enemies=decodeHorde(state.enemies);
          if(!state.enemies?.every(validInfected))return;
          if(![state.wave,state.age,state.left,state.timer].every(Number.isFinite)||!['lobby','break','wave','over','won'].includes(state.phase))return;
          if(!Array.isArray(state.events)||!Array.isArray(state.items)||state.items.length>120||state.events.length>350)return;
          for(const p of state.players){
            if(!p||![p.hp,p.kills,p.points,p.slot,p.x,p.y,p.z,p.floor,p.armor,p.revive].every(Number.isFinite)||!Array.isArray(p.owned)||!Array.isArray(p.loadout)||!(p.loadout.length===2||p.loadout.length===3&&p.loadout[2]?.id==='rocket'))return;
            if(!p.loadout.every(g=>g&&Number.isInteger(g.level)&&g.level>=0&&g.level<tiers.length&&Number.isFinite(g.mag)&&Number.isFinite(g.stock)&&Object.hasOwn(guns,g.id))||!p.loadout.some(g=>g.id===p.gun))return;
            p.name=name(p.name);
          }
        }else if(state.type==='error'){fail(state.text);return}
        else return;
        deliver(state)
      });
      channel.on('close',lost);channel.on('error',lost)
    });
    current.on('connection',conn=>{if(active()&&!joining)received(conn);else conn.close()});
    current.on('error',e=>{
      if(!active())return;
      if(site&&!joining&&e.type==='unavailable-id'){
        if(room)fail('The shared host changed. Rejoin the shared room.');
        else asGuest(100);
        return
      }
      if(room||joined)return;
      if(joining&&e.type==='peer-unavailable'){lost();return}
      fail(e.type==='unavailable-id'?'This room code is taken. Create a new room.':'PeerJS could not connect. Try a different network or the server edition.')
    });
    current.on('disconnected',()=>{
      if(!active()||!opened)return;
      clearTimeout(reconnect);
      reconnect=setTimeout(()=>{if(active()&&current.disconnected&&!current.destroyed)current.reconnect()},2500)
    });
  }
  const link={readyState:0,close,send(raw){
    if(closed)return;
    const m=JSON.parse(raw);
    if(m.type==='enter'){enter(m);return}
    if(room){
      const changed=apply(room,self,m);
      // The solo frame clock stops in the pause menu. Confirm a changed
      // setting there immediately without advancing the simulation.
      if(room.solo&&(m.type==='start'||changed&&['difficulty','hordeSize','swarm'].includes(m.type)))deliver(room.state());
    }
    else if(channel?.open)channel.send(raw)
  }};
  queueMicrotask(()=>{if(!closed){link.readyState=1;link.onopen?.()}});
  return link
}
