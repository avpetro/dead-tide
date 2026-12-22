// Local integration only. Room state and directory leases are separate objects.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {setTimeout as sleep} from 'node:timers/promises';
import {readPacket} from '../src/tide/wire.js';
import {DT,restoreFrame,decodeHorde} from '../server/simulation.mjs';

const origin='http://127.0.0.1:8787';
const tick=DT*1000;
function connect(t,mode,name,code,listed=true,settings={}){
  const url=new URL('/live',origin);
  url.protocol='ws:';
  url.searchParams.set('mode',mode);
  if(code)url.searchParams.set('code',code);
  const socket=new WebSocket(url,{headers:{Origin:origin}});
  socket.binaryType='arraybuffer';
  const c={name,socket,binary:0,
    send:m=>socket.send(JSON.stringify(m))};
  t.after(()=>socket.close());
  socket.onopen=()=>c.send({type:'enter',mode,name,map:'town',...settings,capacity:4,code,listed,publicOnly:listed,finish:mode==='host'?'royal':name==='Third'?'bad':'ion'});
  socket.onclose=e=>{c.closed=e.reason||'closed ('+e.code+')'};
  socket.onerror=e=>{c.failure=e.error||new Error('Could not connect. Run npm run dev first.')};
  socket.onmessage=({data})=>{
    try{
      if(data instanceof ArrayBuffer)c.binary++;
      const m=readPacket(data,c.world);
      if(m.type==='welcome'){c.ticket=m;return}
      if(m.type==='error'){c.error=m.text;return}
      if(m.type!=='delta'&&m.type!=='state')return;
      const w=restoreFrame(c.world,m);
      assert.ok(w,'Invalid snapshot or missing delta baseline');
      assert.ok(Array.isArray(decodeHorde(w.enemies)));
      if(c.world)assert.ok(w.frame>=c.world.frame,'Stale frame');
      c.world=w;
      assert.ok(w.players.some(p=>p.id===c.ticket.id),'Own seat missing');
    }catch(e){c.failure=e}
  };
  return c;
}
async function waitFor(players,check,label){
  const end=performance.now()+6000;
  for(;;){
    for(const c of players){
      if(c.failure)throw c.failure;
      if(c.error||c.closed)assert.fail(c.name+' '+(c.error||c.closed));
    }
    if(check())return;
    assert.ok(performance.now()<end,'Timed out waiting for '+label);
    await sleep(5);
  }
}

async function list(check,label){
  const start=Date.now();
  for(;;){
    const r=await fetch(origin+'/games');
    assert.ok(r.ok,'Lobby list returned '+r.status);
    assert.match(r.headers.get('cache-control'),/no-store/);
    const {rooms}=await r.json();
    if(check(rooms))return;
    assert.ok(Date.now()-start<5000,'Directory '+label+' '+JSON.stringify(rooms));
    await sleep(30);
  }
}
test('search, public seats, privacy, standby, session handoff, cleanup',async t=>{
  const a=connect(t,'host','North'),b=connect(t,'host','South'),priv=connect(t,'host','Hidden',undefined,false);
  await waitFor([a,b,priv],()=>a.world&&b.world&&priv.world,'three lobbies');
  const code=a.ticket.code,byCode=rooms=>rooms.find(r=>r.code===code);
  assert.ok(a.ticket.listed&&b.world.listed&&!priv.ticket.listed);
  await list(rooms=>{
    assert.ok(!rooms.some(r=>r.code===priv.ticket.code));
    return byCode(rooms)?.names[0]==='North'&&rooms.some(r=>r.code===b.ticket.code&&r.map==='town');
  },'find both');
  const denied=connect(t,'join','Wrong',priv.ticket.code);
  await waitFor([priv],()=>denied.closed||denied.error,'private room not joinable via search');
  assert.ok(!denied.ticket);
  const second=connect(t,'join','Guest two',code);
  await waitFor([a,second],()=>second.world&&a.world.players.length===2,'guest');
  second.send({type:'standby',ready:true});
  await waitFor([a,second],()=>a.world.ready?.includes(second.ticket.id),'ready');
  await list(rooms=>byCode(rooms)?.names.includes('Guest two'),'names');
  const third=connect(t,'join','Third',code),fourth=connect(t,'join','Fourth',code);
  const team=[a,second,third,fourth];
  await waitFor(team,()=>team.every(c=>c.world?.players.length===4),'full');
  await list(rooms=>!byCode(rooms),'hide full');
  a.send({type:'start'});
  await waitFor(team,()=>team.every(c=>c.world.phase==='break'),'play');
  for(const viewer of team){
    assert.equal(viewer.world.players.find(p=>p.id===a.ticket.id).finish,'royal');
    assert.equal(viewer.world.players.find(p=>p.id===third.ticket.id).finish,'field');
    assert.equal(viewer.world.players.find(p=>p.id===second.ticket.id).finish,'ion');
    assert.ok(viewer.world.players.every(p=>p.loadout.every(q=>q.finish===p.finish)));
  }
  second.send({type:'emote',emote:'moon',round:second.world.round});
  for(let seq=1;seq<=10;seq++){
    second.send({type:'input',round:second.world.round,seq,crouch:true,yaw:.1,pitch:.1,seen:second.world.frame});
    await sleep(tick);
  }
  await waitFor(team,()=>team.every(c=>c.world.players.some(p=>p.id===second.ticket.id&&p.crouch>.7&&p.emote==='moon')),'broadcast pose');
  a.socket.close();
  await list(rooms=>byCode(rooms)?.names[0]==='Guest two'&&byCode(rooms).phase==='break','active handoff');
  for(const c of team.slice(1))c.socket.close();
  await list(rooms=>!byCode(rooms),'remove empty');
});


test('Blackpine publishes the host rule and guests cannot change it',async t=>{
  for(const protectGenerator of [false,true]){
    const host=connect(t,'host','Lookout',undefined,true,{map:'fortress',protectGenerator});
    await waitFor([host],()=>host.world,'Blackpine lobby');
    const code=host.ticket.code;
    const byCode=rooms=>rooms.find(r=>r.code===code);
    await list(rooms=>byCode(rooms)?.protectGenerator===protectGenerator,'match rule');
    const guest=connect(t,'join','Keeper',code,true,{map:'fortress',protectGenerator:!protectGenerator});
    const team=[host,guest];
    await waitFor(team,()=>team.every(c=>c.world?.players.length===2),'second survivor');
    host.send({type:'start'});
    await waitFor(team,()=>team.every(c=>c.world.phase==='break'),'station preparation');
    for(const c of team){
      assert.equal(c.world.options.protectGenerator,protectGenerator);
      assert.ok(c.world.keep);
      assert.equal(!!c.world.core,protectGenerator);
    }
    host.socket.close();guest.socket.close();
    await list(rooms=>!byCode(rooms),'closed station');
  }
});

test('A squad can see and undo each break vote before a unanimous early start',async t=>{
  const host=connect(t,'host','Resupply',undefined,false);
  await waitFor([host],()=>host.world,'private lobby');
  const guest=connect(t,'join','Runner',host.ticket.code,false);
  const team=[host,guest];
  await waitFor(team,()=>team.every(c=>c.world?.players.length===2),'both seats');
  host.send({type:'start'});
  await waitFor(team,()=>team.every(c=>c.world.phase==='break'),'prepare');
  const vote=(c,ready)=>c.send({type:'ready',wave:c.world.wave,round:c.world.round,ready});
  vote(guest,true);
  await waitFor(team,()=>team.every(c=>c.world.breakReady?.includes(guest.ticket.id)),'guest vote');
  assert.ok(team.every(c=>c.world.timer>3));
  vote(guest,false);
  await waitFor(team,()=>team.every(c=>c.world.breakReady?.length===0),'undo');
  vote(host,true);
  await waitFor(team,()=>team.every(c=>c.world.breakReady?.[0]===host.ticket.id),'host vote');
  assert.ok(team.every(c=>c.world.timer>3));
  vote(guest,true);
  await waitFor(team,()=>team.every(c=>c.world.breakReady?.length===2&&c.world.timer<=3),'short countdown');
  await waitFor(team,()=>team.every(c=>c.world.phase==='wave'&&c.world.wave===1),'first wave');
  assert.ok(team.every(c=>!c.world.breakReady?.length));
});

test('Blackpine host and guest receive the same full swarm and only the host can resize it',async t=>{
  const host=connect(t,'host','Lookout',undefined,true,{map:'fortress',wire:2,canker:true,compact:true,swarm:{amount:500,density:500}});
  await waitFor([host],()=>host.world,'public swarm lobby');
  const guest=connect(t,'join','Scout',host.ticket.code,true,{wire:2,compact:true,canker:true,lowData:true});
  const team=[host,guest];
  await waitFor(team,()=>team.every(c=>c.world?.players.length===2),'both seats');
  host.send({type:'swarm',swarm:{amount:1000,density:1000}});
  await waitFor(team,()=>team.every(c=>c.world.options.swarm?.amount===1000),'confirm lobby count');
  host.send({type:'start'});
  await waitFor(team,()=>team.every(c=>c.world.phase==='break'),'preparation');
  guest.send({type:'swarm',round:guest.world.round,swarm:{amount:50,density:25}});
  for(const c of team)c.send({type:'ready',wave:0,round:c.world.round,ready:true});
  await waitFor(team,()=>team.every(c=>c.world.phase==='wave'&&c.world.enemies.length===1000),'full swarm');
  for(const c of team){
    assert.equal(c.world.options.swarm.density,1000);
    assert.equal(c.world.left,1000);
    assert.equal(new Set(decodeHorde(c.world.enemies).map(q=>q.id)).size,1000);
  }
  await waitFor(team,()=>team.every(c=>c.binary>=2),'binary motion for both peers');
  guest.send({type:'bandwidth',lowData:false,seen:guest.world.frame});
  host.send({type:'swarm',round:host.world.round,swarm:{amount:500,density:250}});
  await waitFor(team,()=>team.every(c=>c.world.options.swarm?.density===250),'live edit');
  assert.ok(team.every(c=>c.world.enemies.length===1000));
});

test('public bot seats appear on both clients and only people can inherit or sustain the room',async t=>{
  const host=connect(t,'host','BotHost',undefined,true,{bots:2,map:'fortress',wire:2,canker:true,compact:true});
  await waitFor([host],()=>host.world?.players.length===3,'two bots');
  const code=host.ticket.code,room=list=>list.find(r=>r.code===code);
  await list(rs=>room(rs)?.bots===2&&room(rs).names[0]==='BotHost','list bots');
  const guest=connect(t,'join','NewHost',code,true,{bots:99,wire:2,canker:true,compact:true});
  const squad=[host,guest];
  await waitFor(squad,()=>squad.every(c=>c.world?.players.length===4),'filled squad');
  assert.ok(squad.every(c=>c.world.players.filter(q=>q.bot).length===2));
  host.send({type:'start'});
  await waitFor(squad,()=>squad.every(c=>c.world.players.filter(q=>q.bot&&q.ack>3).length===2),'bot inputs replicated');
  host.socket.close();
  await waitFor([guest],()=>guest.world.host===guest.ticket.id,'human leader');
  await list(rs=>room(rs)?.names[0]==='NewHost','new leader');
  guest.socket.close();
  await list(rs=>!room(rs),'last human left');
});

test('an invite squad stays off the board, rejects code-only joins and can pass the lead',async t=>{
  const settings={map:'mesa',compact:true,wire:2,canker:true,recovery:true};
  const a=connect(t,'host','Lena',undefined,false,{...settings,inviteOnly:true});
  await waitFor([a],()=>a.world,'invite room');
  const {code,invite}=a.ticket;
  assert.match(invite,/^[A-HJ-NP-Z2-9]{24}$/);assert.notEqual(invite,a.ticket.resume);
  assert.ok(!a.world.listed&&!JSON.stringify(a.world).includes(invite));
  const hidden=()=>list(rooms=>!rooms.some(r=>r.code===code),'invite room excluded');
  await hidden();
  for(const [listed,data] of [[false,{}],[false,{invite:'BAD'}],[true,{...settings,invite}]]){
    const c=connect(t,'join','Wrong',code,listed,data);
    await waitFor([a],()=>c.error||c.closed,'reject invalid invitation');assert.ok(!c.ticket);
  }
  const b=connect(t,'join','Noor',code,false,{...settings,invite});
  await waitFor([a,b],()=>b.world&&a.world.players.length===2,'private squad');
  assert.equal(b.ticket.invite,invite);
  assert.notEqual(a.ticket.resume,b.ticket.resume);
  a.send({type:'leave'});
  await waitFor([b],()=>b.world.host===b.ticket.id,'pass lead');
  b.send({type:'start'});
  await waitFor([b],()=>b.world.operation?.site,'private match');
  await hidden();
  const c=connect(t,'join','Kim',code,false,{...settings,invite});
  await waitFor([b,c],()=>c.world&&b.world.players.length===2,'late arrival');
  assert.equal(c.world.map,'mesa');
  assert.deepEqual(c.world.operation.site,b.world.operation.site);
  assert.ok(!JSON.stringify(c.world).includes(invite));
  b.send({type:'leave'});c.send({type:'leave'});
});
