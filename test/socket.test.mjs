// Start Wrangler locally first. These checks never connect to a public room.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {setTimeout as sleep} from 'node:timers/promises';
import {DT,restoreFrame,decodeHorde} from '../server/simulation.mjs';

const origin='http://127.0.0.1:8787';
const tick=DT*1000;
function connect(t,mode,name,code,recovery={}){
  const url=new URL('/live',origin);
  url.protocol='ws:';
  url.searchParams.set('mode',mode);
  if(code)url.searchParams.set('code',code);
  const socket=new WebSocket(url,{headers:{Origin:origin}});
  const c={name,socket,events:[],sent:[],latencies:[],
    send:m=>socket.send(JSON.stringify(m))};
  t.after(()=>socket.close());
  socket.onopen=()=>c.send({type:'enter',mode,name,map:'ashfield',capacity:4,code,...recovery});
  socket.onclose=e=>{c.closed=e.reason||'closed ('+e.code+')'};
  socket.onerror=e=>{c.failure=e.error||new Error('Could not connect. Run npm run dev first.')};
  socket.onmessage=({data})=>{
    try{
      const m=JSON.parse(data);
      if(m.type==='welcome'){c.ticket=m;return}
      if(m.type==='error'){c.error=m.text;return}
      if(m.type!=='delta'&&m.type!=='state')return;
      const w=restoreFrame(c.world,m);
      assert.ok(w,'Invalid snapshot or missing delta baseline');
      assert.ok(Array.isArray(decodeHorde(w.enemies)));
      if(c.world)assert.ok(w.frame>=c.world.frame,'Stale frame');
      c.world=w;
      c.events.push(...w.events);
      const me=w.players.find(p=>p.id===c.ticket.id);
      assert.ok(me,'Own seat missing');
      const now=performance.now();
      while(c.latencies.length<Math.min(c.sent.length,me.ack)){
        c.latencies.push(now-c.sent[c.latencies.length]);
      }
    }catch(e){c.failure=e}
  };
  c.input=(seq,fire=false,load=false)=>{
    c.sent.push(performance.now());
    c.send({type:'input',seq,round:c.world.round,seen:c.world.frame,
      f:seq%40<20?1:-1,r:0,yaw:.1,pitch:.1,sprint:true,fire,tap:fire,load});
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

test('four seats, leader permissions, simultaneous actions and leader departure',async t=>{
  const host=connect(t,'host','Leader');
  await waitFor([host],()=>host.world,'private room');
  const squad=[host];
  for(let i=1;i<=3;i++){
    squad.push(connect(t,'join','Guest '+i,host.ticket.code));
    await waitFor(squad,()=>squad.every(c=>c.world?.players.length===i+1),'seat '+(i+1));
  }
  const extra=connect(t,'join','Overflow',host.ticket.code);
  await waitFor(squad,()=>extra.error||extra.closed,'fifth seat rejected');
  assert.equal(extra.ticket,undefined);
  assert.match(extra.error||extra.closed,/full|capacity|four|limit/i);
  const guest=squad[1];
  guest.send({type:'customize',character:3,kit:'repair',finish:'ember'});
  guest.send({type:'standby',ready:true});
  await waitFor(squad,()=>squad.every(c=>{
    const member=c.world.players.find(q=>q.id===guest.ticket.id);
    return member.character===3&&member.kit==='repair'&&member.finish==='ember'&&c.world.ready.includes(member.id);
  }),'shared character, finish, kit and ready status');
  guest.send({type:'customize',kit:'battery'});
  await waitFor(squad,()=>squad.every(c=>!c.world.ready.includes(guest.ticket.id)),'selection clears ready status');
  squad[1].send({type:'start'});
  await sleep(150);
  assert.ok(squad.every(c=>c.world.phase==='lobby'));
  host.send({type:'start'});
  await waitFor(squad,()=>squad.every(c=>c.world.phase==='break'),'round start');
  const start=performance.now(),count=120;
  for(let seq=1;seq<=count;seq++){
    for(const c of squad)c.input(seq,[4,18,100].includes(seq),seq===19);
    await sleep(Math.max(0,start+seq*tick-performance.now()));
  }
  await waitFor(squad,()=>squad.every(c=>c.world.players.every(p=>p.ack===count)),'final confirmations');
  for(const viewer of squad){
    assert.equal(viewer.latencies.length,count);
    const times=viewer.latencies.toSorted((a,b)=>a-b);
    const pct=p=>Math.round(times[Math.ceil(p*times.length)-1]);
    t.diagnostic(viewer.name+' local cumulative acknowledgements, median '+pct(.5)+' ms, p95 '+pct(.95)+' ms');
    for(const actor of squad){
      const actions=viewer.events.filter(e=>e.id===actor.ticket.id&&['shot','load'].includes(e.type));
      assert.deepEqual(actions.map(e=>e.type+'/'+e.seq),['shot/4','shot/18','load/19','shot/100'],
        actor.name+' actions seen by '+viewer.name);
    }
  }
  const guests=squad.slice(1),age=host.world.age;
  host.socket.close();
  await waitFor(guests,()=>guests.every(c=>c.world.players.length===3&&
    c.world.host===guests[0].ticket.id&&c.world.age>age),'leader handoff');
  for(const c of guests)c.input(count+1);
  await waitFor(guests,()=>guests.every(c=>c.world.players.every(p=>p.ack===count+1)),
    'surviving players continue in the same round');
});

test('an interrupted player resumes the same room over a new WebSocket',async t=>{
  const leader=connect(t,'host','Leader',undefined,{recovery:true});
  await waitFor([leader],()=>leader.world,'private room');
  const {id,code,resume}=leader.ticket;
  assert.ok(resume);
  const guest=connect(t,'join','Guest',code);
  await waitFor([leader,guest],()=>guest.world?.players.length===2,'two seats');
  leader.send({type:'start'});
  await waitFor([leader,guest],()=>leader.world.phase==='break','round start');
  leader.input(1,true);
  await waitFor([leader,guest],()=>leader.latencies.length===1,'confirmed action');
  const {age,round}=leader.world;
  leader.socket.close(4001);
  await waitFor([guest],()=>leader.closed&&guest.world.age>age,'uninterrupted teammate');
  assert.equal(guest.world.players.length,2);
  const next=connect(t,'join','Leader',code,{recovery:true,resume});
  await waitFor([guest,next],()=>next.world,'new baseline');
  assert.ok(next.ticket.resumed&&next.ticket.resume!==resume);
  assert.equal(next.ticket.id,id);
  assert.equal(next.ticket.seq,1);
  assert.equal(next.world.host,id);
  assert.equal(next.world.round,round);
  next.input(2);
  await waitFor([guest,next],()=>guest.world.players.find(p=>p.id===id)?.ack===2,'continued controls');
  next.send({type:'leave'});
  await waitFor([guest],()=>guest.world.players.length===1&&guest.world.host===guest.ticket.id,'voluntary departure');
});

test('two shared joins meet in the same room',async t=>{
  const first=connect(t,'shared','First');
  await waitFor([first],()=>first.world,'shared lobby');
  const second=connect(t,'shared','Second');
  await waitFor([first,second],()=>first.world.players.length===2&&second.world?.players.length===2,'shared roster');
  assert.equal(first.ticket.code,second.ticket.code);
  assert.equal(first.world.host,second.world.host);
});
