import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {packInput,unpackFrame} from '../src/tide/wire.js';

// Run the actual Durable Object and browser transport together. Only the
// platform classes, socket delivery and wall clock are simulated.
const hooks=registerHooks({
  resolve(id,ctx,next){
    if(id==='cloudflare:workers')return {url:id,shortCircuit:true};
    if(id==='relay')return next('../server/simulation.mjs',{...ctx,parentURL:import.meta.url});
    if(id.startsWith('tide/'))return {url:new URL('../src/'+id,import.meta.url).href,shortCircuit:true};
    return next(id,ctx);
  },
  load(url,ctx,next){
    if(url==='cloudflare:workers')return {format:'module',shortCircuit:true,
      source:'export class DurableObject { constructor(ctx,env){this.ctx=ctx;this.env=env} }'};
    return next(url,ctx);
  }
});
const {SquadRoom}=await import('../server/worker.mjs');
const {serverLink}=await import('../src/tide/connection.js');
hooks.deregister();

const host={type:'enter',mode:'host',name:'Host',wire:2,recovery:true,map:'fortress'};
const join={...host,mode:'join',name:'Guest',code:'BAY123'};
function setup(t,ctx={waitUntil(){}}){
  let room=new SquadRoom(ctx,{});
  const sockets=[],logs=[];
  function reset(){
    clearTimeout(room.tick);
    clearInterval(room.sweep);
    for(const q of room.absent.values())clearTimeout(q.timer);
    for(const c of room.links.values())clearTimeout(c.deadline);
    return room=new SquadRoom(ctx,{});
  }
  t.mock.method(console,'warn',m=>logs.push(m));
  t.mock.timers.enable({apis:['Date','setTimeout','setInterval'],now:100000});
  t.mock.method(performance,'now',()=>Date.now());
  function advance(ms){
    for(let left=ms;left>0;left-=25)t.mock.timers.tick(Math.min(25,left));
  }
  class Socket{
    constructor(url){
      this.url=new URL(url);
      this.readyState=0;this.events={};this.received=[];this.sent=[];
      sockets.push(this);
    }
    open(){
      const result=room.fetch({url:this.url.href,headers:new Headers({'X-Tide-Code':join.code})});
      assert.equal(result.status,101);
      this.readyState=1;
      this.onopen?.();
    }
    send(data){
      assert.equal(this.readyState,1);
      this.sent.push(JSON.parse(data));
      this.events.message({data});
    }
    post(msg){this.send(JSON.stringify(msg))}
    get welcome(){return this.received.find(m=>m.type==='welcome')}
    close(code=1000){
      if(this.readyState===3)return;
      this.readyState=3;
      this.events.close?.({code});
      this.onclose?.({code});
    }
  }
  class WebSocketPair{
    constructor(){
      const client=sockets.at(-1);
      return [client,{
        accept(){},
        addEventListener(type,cb){client.events[type]=cb},
        send(data){
          if(client.silent)return;
          client.received.push(unpackFrame(JSON.parse(data)));
          client.onmessage?.({data});
        },
        close(code){client.close(code)}
      }];
    }
  }
  const globals={WebSocketPair,WebSocket:Socket,window:new EventTarget(),
    location:new URL('https://example.test/'),Response:class {constructor(_,data){Object.assign(this,data)}}};
  for(const [name,value] of Object.entries(globals)){
    const old=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{configurable:true,value});
    t.after(()=>{if(old)Object.defineProperty(globalThis,name,old);else delete globalThis[name]});
  }
  function connect(m){
    const s=new Socket('wss://example.test/live?mode='+m.mode);
    s.open();s.post(m);return s;
  }
  return {room,sockets,advance,connect,logs,reset};
}

test('a delayed burst after hitting the raised drawbridge neither boots the player nor replays old actions',t=>{
  const {room,connect,advance}=setup(t),ws=connect(host);
  ws.post({type:'start'});
  const g=room.game,p=g.players.get(ws.welcome.id),south=g.arena.bars.findIndex(b=>b.z>12);
  let seq=0;
  function input(data){return packInput({seq:++seq,round:room.round,seen:room.frame,yaw:Math.PI,...data})}
  Object.assign(p,{x:-2,z:11.5});
  for(let k=0;k<100;k++){ws.post(input({use:true}));advance(25)}
  assert.equal(g.bars[south],100);
  Object.assign(p,{x:0,z:4.5});
  ws.post(input({fire:true,tap:true}));advance(25);
  const shot=ws.received.at(-1).events.find(e=>e.type==='shot');
  assert.ok(shot.surface&&Math.abs(shot.point[2]-g.arena.bars[south].z)<.25);
  const ammo=p.loadout[0].mag;
  for(const fire of [true,false]){
    const buffered=[];
    for(let i=0;i<104;i++){
      buffered.push(input({f:1,fire,tap:fire&&i%9===0}));
      advance(25);
    }
    buffered.push(input({}));
    for(const packet of buffered)ws.post(packet);
    advance(300);
    assert.equal(ws.readyState,1);
    assert.equal(p.ack,seq);
    assert.equal(p.loadout[0].mag,ammo);
    assert.equal(p.z,4.5);
    assert.equal(g.bars[south],100);
  }
});

test('a full team keeps the dropped player’s seat and rejects a used recovery ticket',t=>{
  const {room,connect,advance,logs}=setup(t),leader=connect(host),guest=connect(join);
  connect(join);connect(join);leader.post({type:'start'});
  const {resume,id}=guest.welcome,game=room.game,p=game.players.get(id);
  assert.ok(resume&&resume!==leader.welcome.resume);
  assert.ok(!JSON.stringify(leader.received).includes(resume));
  Object.assign(p,{points:2900,x:3,z:4});
  guest.post(packInput({seq:1,round:room.round,seen:room.frame,fire:true,tap:true}));
  advance(25);
  const ammo=p.loadout[0].mag,age=game.age;
  guest.close(1006);advance(1000);
  assert.ok(game.age>age);
  assert.equal(connect(join).welcome,undefined);
  const next=connect({...join,resume});
  assert.equal(next.welcome.id,id);
  assert.equal(next.welcome.seq,1);
  assert.ok(next.welcome.resumed&&next.welcome.resume!==resume);
  const state=next.received.find(m=>m.type==='state');
  assert.equal(state.players.length,4);
  const me=state.players.find(q=>q.id===id);
  assert.deepEqual([me.points,me.x,me.z,me.loadout[0].mag],[2900,3,4,ammo]);
  next.post({type:'ping',nonce:1});
  const stale=connect({...join,resume});
  assert.equal(stale.received[0].type,'error');
  assert.equal(next.readyState,1);
  assert.equal(room.game.players.size,4);
  assert.ok(logs.some(m=>m.code===1006)&&logs.some(m=>m.event==='resumed'));
  for(const field of [resume,next.welcome.resume,join.code,id,join.name])
    assert.ok(!JSON.stringify(logs).includes(field));
});

test('a lost welcome can be retried before the old socket reports that it closed',t=>{
  const {room,connect,advance}=setup(t),leader=connect(host);
  leader.post({type:'start'});
  const {id,resume}=leader.welcome;
  const first=connect({...join,resume});
  assert.equal(first.welcome.id,id);
  // The first reply never reached the browser. Retry with the last known ticket.
  const retry=connect({...join,resume});
  assert.equal(retry.welcome.id,id);
  retry.post({type:'ping',nonce:1});
  leader.events.close({code:1006});first.events.close({code:1006});
  advance(100);
  assert.equal(retry.readyState,1);
  assert.equal(room.game.players.size,1);
  assert.equal(room.game.host,id);
  assert.equal(connect({...join,resume}).welcome,undefined);
});

test('the final disconnected player gets a bounded pause, but explicit exits release immediately',t=>{
  const {room,connect,advance}=setup(t);
  const first=connect(host);
  first.post({type:'start'});advance(250);
  const age=room.game.age;
  first.close(1006);advance(20000);
  assert.equal(room.game.age,age);
  const again=connect({...join,resume:first.welcome.resume});
  assert.equal(again.welcome.id,first.welcome.id);
  advance(100);
  assert.ok(room.game.age>age);
  again.close(1006);advance(100100);
  assert.equal(room.game,null);
  assert.equal(connect({...join,resume:again.welcome.resume}).welcome,undefined);
  const second=connect(host);
  second.post({type:'start'});second.post({type:'leave'});
  assert.equal(room.game,null);
});

test('a wave can begin during recovery and a defeat releases the missing leader before a rematch',t=>{
  const {room,connect,advance}=setup(t),leader=connect(host),guest=connect(join);
  leader.post({type:'start'});
  const game=room.game;
  game.timer=.025;leader.close(1006);advance(100);
  assert.equal(game.phase,'wave');
  const back=connect({...join,resume:leader.welcome.resume});
  assert.equal(back.welcome.id,leader.welcome.id);
  back.close(1006);
  game.record={}; // Keep the separate lifetime score service out of this test.
  game.core.hp=0;advance(100);
  assert.equal(game.phase,'over');
  assert.equal(game.host,guest.welcome.id);
  assert.equal(game.players.size,1);
  guest.post({type:'start'});
  assert.equal(room.round,2);
  assert.equal(connect({...join,resume:back.welcome.resume}).welcome,undefined);
  assert.equal(game.players.size,1);
});

async function play(t){
  const env=setup(t),link=serverLink(),messages=[],resumes=[],attempts=[];
  link.onpacket=m=>messages.push(m);
  link.onresumed=info=>resumes.push(info);
  link.onreconnecting=info=>attempts.push(info);
  link.onopen=()=>link.sendPacket({type:'enter',mode:'host',name:'Host',map:'fortress'});
  await Promise.resolve();
  const socket=env.sockets[0];
  socket.open();assert.equal(socket.welcome.listed,true);
  link.sendPacket({type:'start'});env.advance(50);
  assert.equal(messages.at(-1).phase,'break');
  return {...env,socket,link,messages,resumes,attempts};
}
test('the browser silently restores one session with a fresh baseline and no stale controls',async t=>{
  const {socket,link,advance,sockets,messages,resumes,attempts}=await play(t);
  const {id,resume}=socket.welcome;
  link.sendPacket({type:'input',seq:1,f:1});advance(25);
  socket.close(1006);
  assert.ok(link.reconnecting);
  link.sendPacket({type:'input',seq:2,fire:true,tap:true});
  advance(1000);
  assert.equal(sockets.length,2);
  const next=sockets[1];
  assert.equal(next.url.searchParams.get('mode'),'join');
  assert.equal(next.url.searchParams.get('code'),join.code);
  assert.ok(!next.url.href.includes(resume));
  next.open();advance(100);
  assert.ok(attempts.length>0);
  assert.equal(next.sent[0].resume,resume);
  assert.equal(resumes.length,1);
  assert.equal(resumes[0].seq,1);
  assert.equal(link.reconnecting,false);
  assert.equal(messages.filter(m=>m.type==='welcome').length,1);
  assert.ok(!JSON.stringify(messages).includes(resume));
  assert.equal(messages.at(-1).players[0].id,id);
  assert.equal(messages.at(-1).players[0].ack,1);
  assert.ok(!next.sent.some(Array.isArray));
  link.sendPacket({type:'input',seq:2});advance(25);
  assert.equal(messages.at(-1).players[0].ack,2);
  link.close();
  assert.ok(next.sent.some(m=>m.type==='leave'));
  advance(25000);
  assert.equal(sockets.length,2);
});
test('the browser retries a lost welcome without acknowledging a ticket it never saw',async t=>{
  const {socket,link,sockets,advance,resumes}=await play(t);
  socket.close(1006);advance(300);
  sockets[1].silent=true;
  sockets[1].open();advance(4700);
  assert.deepEqual(sockets[1].sent.map(m=>m.type),['enter']);
  assert.equal(sockets.length,3);
  sockets[2].open();advance(100);
  assert.equal(sockets[2].sent[0].resume,socket.welcome.resume);
  assert.equal(resumes.length,1);
  assert.equal(link.playerId,socket.welcome.id);
  link.close();
});
test('a silent connection is retried and unanswered retries stop at the deadline',async t=>{
  const {socket,link,sockets,advance,messages}=await play(t);
  socket.silent=true;
  advance(10000);
  assert.ok(link.reconnecting&&sockets.length>=2);
  advance(22000);
  assert.equal(link.reconnecting,true);
  advance(55000);
  assert.equal(link.readyState,3);
  assert.equal(messages.filter(m=>m.type==='error').length,1);
  const opened=sockets.length;
  advance(30000);
  assert.equal(sockets.length,opened);
});
test('leaving while disconnected cancels a pending retry',async t=>{
  const {socket,link,advance,sockets}=await play(t);
  socket.close(1006);
  assert.ok(link.reconnecting);
  link.close();advance(30000);
  assert.equal(sockets.length,1);
});


function checkpointStore(){
  const entries=new Map();
  const kv={
    get:key=>structuredClone(entries.get(key)),
    put:(key,s)=>entries.set(key,structuredClone(s)),
    delete:key=>entries.delete(key)
  };
  return {entries,storage:{kv,async setAlarm(){}},waitUntil(){}};
}

test('both survivors resume a wave-three checkpoint on a fresh worker after a 36s outage',t=>{
  const ctx=checkpointStore(),{room,connect,advance,reset}=setup(t,ctx);
  const sessions=[connect(host),connect(join)].map(q=>q.welcome);
  const game=room.game;
  room.receive([...room.links.values()][0],JSON.stringify({type:'start'}));
  game.wave=2;game.startWave(2);
  game.bars[1]=100;game.core.hp=850;
  const a=game.players.get(sessions[0].id);
  a.points=2500;a.inventory.spark.level=3;a.input.fire=true;
  a.queue.push({seq:14,fire:true});
  room.publish();
  assert.equal(ctx.entries.size,1);
  const fresh=reset();
  advance(36000);
  const denied=connect({...join,resume:'X'.repeat(32)});
  assert.equal(denied.welcome,undefined);
  assert.equal(fresh.absent.size,2);
  const savedAge=fresh.game.age;
  advance(250);
  assert.equal(fresh.game.age,savedAge);
  const returned=sessions.map(s=>connect({...join,resume:s.resume}));
  const p=fresh.game.players.get(a.id);
  assert.ok(!p.input.fire&&!p.queue.length);
  assert.equal(fresh.game.wave,3);
  assert.equal(fresh.game.core.hp,850);
  assert.equal(fresh.game.bars[1],100);
  assert.equal(p.points,2500);
  assert.equal(p.loadout[0].level,3);
  assert.equal(fresh.round,1);
  assert.deepEqual(returned.map(q=>q.welcome.id),sessions.map(s=>s.id));
  returned[0].post({type:'ping',nonce:1});
  advance(500);
  assert.ok(fresh.game.age>savedAge);
  assert.equal(fresh.absent.size,0);
  for(const q of returned){
    const state=q.received.find(m=>m.type==='state');
    assert.equal(state.wave,3);
    assert.equal(state.players.length,2);
    for(const s of sessions)assert.ok(!JSON.stringify(state).includes(s.resume));
  }
  const room2=reset();
  assert.equal(connect({...join,resume:sessions[0].resume}).welcome,undefined);
  for(const q of returned){
    const again=connect({...join,resume:q.welcome.resume});
    assert.ok(again.welcome.resumed);
    again.post({type:'leave'});
  }
  assert.equal(room2.game,null);
  assert.equal(ctx.entries.size,0);
});

test('a cold room never revives departed, defeated or expired seats',t=>{
  const ctx=checkpointStore(),{connect,reset,advance}=setup(t,ctx);
  for(const end of ['leave','over','expire']){
    const a=connect(host);
    a.post({type:'start'});
    assert.equal(ctx.entries.size,1);
    if(end==='leave')a.post({type:'leave'});
    if(end==='over'){
      const room=reset();
      const q=connect({...join,resume:a.welcome.resume});
      room.game.record={};room.game.core.hp=0;advance(50);
      assert.equal(room.game.phase,'over');
      assert.equal(ctx.entries.size,0);
      q.post({type:'leave'});
    }
    reset();
    if(end==='expire')advance(101000);
    assert.equal(connect({...join,resume:a.welcome.resume}).welcome,undefined);
    assert.equal(ctx.entries.size,0);
  }
});

test('a single bad simulation tick rolls back once and the survivors can resume',t=>{
  const ctx=checkpointStore(),{room,connect,advance}=setup(t,ctx);
  t.mock.method(console,'error',()=>{});
  const seat=connect(host);
  seat.post({type:'start'});
  room.game.step=()=>{throw Error('injected fault')};
  advance(50);
  assert.equal(room.absent.size,1);
  const fresh=connect({...join,resume:seat.welcome.resume});
  assert.equal(fresh.welcome.id,seat.welcome.id);
  advance(500);
  assert.ok(room.game.age>0);
  room.game.step=()=>{throw Error('repeated fault')};
  advance(50);
  assert.equal(room.game,null);
  assert.equal(ctx.entries.size,0);
});

test('a render stall can recover with a frame refresh, without changing sockets',async t=>{
  const {socket,sockets,link,advance}=await play(t);
  socket.silent=true;
  advance(5400);
  assert.ok(socket.sent.some(q=>q.type==='refresh'));
  assert.ok(!link.reconnecting);
  socket.silent=false;
  advance(4000);
  assert.equal(sockets.length,1);
  assert.ok(!link.reconnecting);
  link.close();
});

test('a going-away close and a slow handshake still recover the original seat',async t=>{
  const {socket,sockets,link,advance}=await play(t);
  socket.close(1001);
  advance(6500);
  assert.equal(sockets.length,2);
  sockets[1].open();
  assert.equal(sockets[1].welcome.id,socket.welcome.id);
  assert.ok(!link.reconnecting);
  link.close();
});

test('a whole squad on silent half-open sockets stops taking damage while offline',t=>{
  const {room,connect,advance}=setup(t);
  const a=connect(host),b=connect(join);
  a.post({type:'start'});
  advance(11600);
  assert.equal(room.absent.size,2);
  const age=room.game.age;
  advance(34000);
  assert.equal(room.game.age,age);
  const seats=[a,b].map(c=>connect({...join,resume:c.welcome.resume}));
  assert.deepEqual(seats.map(q=>q.welcome.id),[a.welcome.id,b.welcome.id]);
  advance(100);
  assert.ok(room.game.age>age);
});

test('a recovered invite room keeps its privacy, frees carried embers and retains deposits',t=>{
  const ctx=checkpointStore(),{room,connect,reset,logs}=setup(t,ctx);
  const a=connect({...host,map:'abbey',inviteOnly:true,listed:false,compact:true});
  const {invite}=a.welcome;
  const b=connect({...join,invite});
  a.post({type:'start'});
  const g=room.game;g.startWave(2);
  function press(socket,i){
    const {x,z}=g.arena.mission.nodes[i],p=g.players.get(socket.welcome.id);
    Object.assign(p,{x,z});g.use(p);
  }
  press(a,0);press(a,2);press(b,1);
  assert.equal(g.op.site.mask,1);assert.ok(g.op.site.carry[1]);
  room.saveRoom(true);
  const next=reset();
  const alpha=connect({...join,resume:a.welcome.resume,publicOnly:true});
  assert.equal(alpha.welcome.id,a.welcome.id);assert.equal(alpha.welcome.invite,invite);
  assert.ok(!next.listed);
  assert.equal(next.game.op.site.mask,1);assert.equal(next.game.op.site.carry[1],'');
  assert.equal(connect(join).welcome,undefined);
  const beta=connect({...join,resume:b.welcome.resume});
  assert.equal(beta.welcome.id,b.welcome.id);
  assert.ok(!JSON.stringify(logs).includes(invite));
  assert.ok(!JSON.stringify(next.game.state()).includes(invite));
});
