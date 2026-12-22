import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {Match,apply,DT} from '../server/simulation.mjs';
import {siteMaps,roomMaps} from '../src/tide/map-list.js';
import {records,resultTitle,startLog,summary} from '../src/tide/ledger.js';

const hooks=registerHooks({
  resolve(id,ctx,next){
    return id.startsWith('tide/')?{url:new URL('../src/'+id,import.meta.url).href,shortCircuit:true}:next(id,ctx);
  }
});
const {stats}=await import('tide/shared.js');
const {useSite,tickSite}=await import('tide/site-operation.js');
const {siteTargets,washFront,liveEdge,edges}=await import('tide/site-rules.js');
const {siteGuide,siteHint}=await import('tide/site-ui.js');
hooks.deregister();

function run(map,n=2,endless=false,hunt=false){
  const g=new Match('SITES3',n===1,map,hunt,4);
  g.configure({endless});g.options.seed=8762;
  for(let i=1;i<=n;i++)g.add('p'+i,'Player '+i,'repair');
  g.begin('p1');
  return g;
}
function wave(g){
  g.timer=0;g.step();g.next=1e5;
  assert.equal(g.phase,'wave');
}
function at(g,id,i){
  const p=g.players.get('p'+id),{x,z}=g.arena.mission.nodes[i];
  Object.assign(p,{x,z,y:0,floor:0,vx:0,vz:0,vy:0});
  return p;
}
function press(g,id,i){
  const p=at(g,id,i);
  apply(g,p,{type:'input',seq:p.ack+1,yaw:0,pitch:0,buy:true,use:true});
  g.step();
}
function clear(g){
  g.foes=[];g.left=0;g.step();
}
function seconds(g,duration){
  for(let t=0;t<Math.round(duration/DT);t++)g.step();
}
function finish(g){
  const n=g.players.size>1?2:1;
  press(g,1,0);press(g,n,1);
  if(g.arena.id!=='aquarium')press(g,1,2);
  if(g.arena.id==='abbey'&&n===2)press(g,n,2);
}
const infected=(x,z,extra={})=>({x,z,hp:460,floor:0,kind:'walker',...extra});

for(const map of Object.keys(siteMaps)){
  test(map+' has a playable solo objective, a single payout and a persistent shortcut',()=>{
    const g=run(map,1),p=at(g,1,0),i=g.arena.bars.findIndex(q=>q.gate===0);
    assert.ok(i>=0&&g.bars[i]>0);
    assert.equal(g.state().operation.status,'site');
    assert.ok(!g.defense);
    press(g,1,0);assert.equal(g.op.site.stage,'ready');assert.equal(g.op.site.mask,0);
    wave(g);
    const funds=p.points,c=p.loadout[0];
    c.stock=0;
    finish(g);assert.equal(g.op.done,1);assert.ok(g.op.site.awarded);
    assert.equal(p.points,funds+200);assert.equal(c.stock,stats(c).mag);
    assert.equal(g.op.gates,1);assert.equal(g.bars[i],0);
    finish(g);assert.equal(g.op.done,1);assert.equal(p.points,funds+200);
    clear(g);wave(g);
    assert.equal(g.op.site.stage,'ready');assert.equal(g.op.done,1);assert.equal(g.bars[i],0);
  });

  test(map+' counts three distinct successful waves, then sends the whole squad to pickup',()=>{
    const g=run(map);
    // Leave one wave unfinished. Progress survives a miss.
    for(const w of [1,2,3,4]){
      wave(g);
      if(w!==2)finish(g);
      assert.equal(g.op.done,w===1?1:w-1);
      assert.equal(g.extracting,false);
      clear(g);
    }
    const o=g.state().operation;
    assert.equal(o.status,'evac');assert.ok(o.rescue);assert.ok(!o.early&&!o.site);
    const {x,z}=g.arena.mission.exit;
    for(const p of g.players.values())Object.assign(p,{x,z});
    seconds(g,5.1);
    assert.equal(g.phase,'won');assert.equal(g.op.aboard,2);
    const s=g.state();
    startLog(s);summary(s,'p1');
    assert.equal(resultTitle(s),'Rescued');
    assert.equal(records(map).wins,1);
    assert.ok(records(map).badges.includes(siteMaps[map].patch));
    g.begin('p1');
    assert.equal(g.op.done,0);assert.equal(g.op.gates,0);assert.ok(!g.op.site.awarded);
    g.arena.bars.forEach((b,j)=>{if(b.gate===0)assert.equal(g.bars[j],100)});
  });

  test(map+' resets its power each wave in Endless and leaves Boss Hunt alone',()=>{
    const g=run(map,1,true);
    for(let i=0;i<9;i++){
      wave(g);finish(g);assert.equal(g.op.done,i+1);
      clear(g);assert.equal(g.phase,'break');assert.ok(!g.extracting);
    }
    const hunt=run(map,1,false,true);
    assert.ok(!hunt.state().operation);assert.ok(!hunt.op.site);
  });
}

test('no legacy map is routed into Rescue',()=>{
  for(const id of roomMaps.filter(id=>!siteMaps[id])){
    const g=run(id);
    assert.ok(!g.op?.site);
    if(id!=='fortress')assert.ok(g.state().operation.defense);
    else assert.ok(g.keep);
  }
});

test('a site needs a real seat, ground contact, clear line of sight and a new interaction',()=>{
  const g=run('aquarium');wave(g);
  const p=at(g,1,0);
  assert.equal(useSite(g,{...p}),false);
  for(const [key,value] of Object.entries({hp:0,held:true,pinned:true,shove:true,vault:true,post:0,y:1.5,floor:3.2,x:p.x+3})){
    const old=p[key];p[key]=value;
    assert.equal(useSite(g,p),false,key);
    p[key]=old;
  }
  p.x-=2;
  const blocks=g.solid;
  g.solid=[{x0:p.x+.8,x1:p.x+1.2,z0:p.z-1,z1:p.z+1,bottom:0,h:3}];
  assert.equal(useSite(g,p),false);g.solid=blocks;
  apply(g,p,{type:'site',stage:'backwash',mask:3,node:1,done:3});
  apply(g,p,{type:'input',seq:p.ack+1,use:true});g.step();
  assert.equal(g.op.site.stage,'ready');
  g.paused=true;assert.equal(useSite(g,p),false);g.paused=false;
  press(g,1,0);
  assert.equal(g.op.site.stage,'sweep');assert.equal(g.op.done,0);
});

test('opposite pumps queue a return at the far end, hitting each grounded target once per pass',()=>{
  const g=run('aquarium');wave(g);press(g,1,0);press(g,2,1);
  const m=g.arena.mission,s=g.op.site;
  assert.equal(s.backAt-s.at,3);
  assert.ok(!washFront(m,s,s.at+1).back);
  assert.ok(washFront(m,s,s.backAt+.02).back);
  const e=infected(0,0),high=infected(0,0,{floor:4}),off=infected(5,0);
  g.foes.push(e,high,off);
  for(const time of [s.at+1.5,s.at+1.54,s.backAt+1.43,s.backAt+1.44]){
    g.age=time;tickSite(g);
  }
  assert.equal(e.hp,460-85-175);assert.ok(e.z<0);assert.ok(e.blockedUntil>g.age);
  assert.equal(high.hp,460);assert.equal(off.hp,460);
  assert.ok([...g.players.values()].every(q=>q.hp===100));
  assert.equal(g.events.filter(e=>e.type==='site'&&e.kind==='backwash').length,1);
  assert.deepEqual(siteTargets(m,'aquarium',g.state().operation.site),[]);
});

test('missed timing windows permit a retry and pause freezes the clock',()=>{
  for(const id of ['aquarium','mesa']){
    const g=run(id,1);wave(g);press(g,1,0);
    if(id==='mesa')press(g,1,2);
    const s=g.op.site,deadline=s.until;
    apply(g,g.players.get('p1'),{type:'pause',on:true});
    const t=g.age;seconds(g,1);assert.equal(g.age,t);assert.equal(s.until,deadline);
    apply(g,g.players.get('p1'),{type:'pause',on:false});
    g.age=deadline;press(g,1,1);assert.equal(s.stage,'recharge');
    assert.equal(g.op.done,0);seconds(g,6.1);assert.equal(s.stage,'ready');
    finish(g);assert.equal(g.op.done,1);
  }
});

test('any two pylons link, the third closes the circuit and wire intersections cannot double-hit',()=>{
  const g=run('mesa');wave(g);
  press(g,2,2);press(g,1,2);assert.equal(g.op.site.mask,4);
  press(g,1,0);
  assert.deepEqual(edges.filter(([i,j])=>liveEdge(g.op.site,i,j)),[[2,0]]);
  const {x,z}=g.arena.mission.tips[2],e=infected(x,z),high=infected(x,z,{air:4});
  const hit=()=>{g.foes.push(e,high);tickSite(g);g.foes.length=0};
  g.age+=.1;hit();assert.equal(e.hp,380);
  press(g,2,1);
  assert.equal(g.op.done,1);assert.equal(g.op.site.mask,7);
  g.age+=.1;hit();assert.equal(e.hp,380);
  g.age+=1.71;hit();assert.equal(e.hp,255);assert.equal(high.hp,460);
  seconds(g,17);assert.equal(g.op.site.stage,'done');assert.ok(!liveEdge(g.op.site,0,1));
});

test('carried embers return on a fall or exit, deposited embers survive a checkpoint',()=>{
  let g=run('abbey');wave(g);press(g,1,0);press(g,2,1);
  let s=g.state(),p=s.players[0];
  assert.match(siteGuide(s,p).line,/Carrying 1/);
  assert.match(siteHint(s,p,g.arena.mission,g.solid),/Bring your ember/);
  assert.deepEqual(siteTargets(g.arena.mission,'abbey',s.operation.site,p.id).map(q=>q.name),['Bell rope']);
  s.operation.site.carry[0]='spoof';
  assert.deepEqual(g.op.site.carry,['p1','p2']);
  g.players.get('p2').hp=0;g.step();
  assert.deepEqual(g.op.site.carry,['p1','']);
  press(g,1,2);assert.equal(g.op.site.mask,1);
  g.players.get('p2').hp=100;press(g,2,1);
  g=Match.restore(structuredClone(g.checkpoint()));
  assert.equal(g.op.site.mask,1);
  assert.equal(g.op.site.carry[1],'p2');
  g.remove('p2');assert.equal(g.op.site.carry[1],'');
  press(g,1,1);press(g,1,2);
  assert.equal(g.op.site.stage,'peal');assert.equal(g.op.done,1);
});

test('the peal heals and revives the squad, with a bounded stun that spares the boss',()=>{
  const g=run('abbey');wave(g);press(g,1,1);press(g,1,0);
  const p=at(g,1,2),q=g.players.get('p2');
  p.hp=26;q.hp=0;
  const near=infected(-5,5),boss=infected(-6,4,{kind:'warden'}),far=infected(27,4);
  g.foes.push(near,boss,far);
  g.use(p);
  assert.equal(p.hp,66);assert.equal(q.hp,65);assert.ok(q.grace>0);
  assert.ok(near.blockedUntil>g.age+3);assert.ok(!far.blockedUntil&&!boss.blockedUntil);
  assert.equal(g.op.done,1);
});

test('a mid-combo checkpoint keeps the original deadlines and can finish exactly once',()=>{
  for(const id of ['aquarium','mesa']){
    let g=run(id);wave(g);press(g,1,1);
    const {at,until}=g.op.site;
    g=Match.restore(structuredClone(g.checkpoint()));
    assert.equal(g.op.site.at,at);assert.equal(g.op.site.until,until);
    press(g,2,0);if(id==='mesa')press(g,2,2);
    g=Match.restore(structuredClone(g.checkpoint()));
    finish(g);assert.equal(g.op.done,1);
  }
});
