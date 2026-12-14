import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

const hooks=registerHooks({
  resolve(id,ctx,next){
    return id.startsWith('tide/')?{url:new URL('../src/'+id,import.meta.url).href,shortCircuit:true}:next(id,ctx);
  }
});
const {arenaFor,clear,move,inside,DT,LIMIT,R,solids,dist,storey,nearby,crankOffset,vaultPlan}=await import('tide/shared.js');
const {entrances,packPosition}=await import('tide/director.js');
const {buildGraph}=await import('tide/paths.js');
const {wallRoutes}=await import('tide/traversal.js');
const {roofHeight}=await import('tide/roofs.js');
const {keepSites,nearKeep}=await import('tide/keep-sites.js');
const {facadeStep,boardWindow,nearbyWindow}=await import('tide/climbers.js');
const {storeFor,atStore}=await import('tide/stores.js');
const {Match}=await import('../src/match.js');
hooks.deregister();

const arena=arenaFor('fortress'),solid=solids(arena),hall=arena.houses[0];
const spawn=([x,z])=>({x,z,floor:0,y:0,vy:0,hp:100});
const starts=arena.starts.map(spawn);

test('Blackpine Station has a clear east aisle and a continuous gallery perimeter',()=>{
  assert.equal(arena.id,'fortress');
  assert.equal(arena.houses.length,1);
  assert.equal(hall.doors.length,4);
  assert.equal(arena.bars.length,4);
  assert.equal(hall.w,26);
  assert.equal(hall.passages.length,0);
  assert.ok(!hall.pieces.some(b=>b.kind==='partition'||b.kind==='transom'));
  for(const x of [3.1,4,7,9.4]){
    assert.ok(clear({x,z:-10},{x,z:10},R,solid),'east aisle at '+x);
  }
  assert.ok(!hall.pieces.some(b=>b.bottom===storey&&['partition','furniture'].includes(b.kind)));
  const furnishings=hall.pieces.filter(b=>b.kind==='furniture');
  assert.deepEqual(furnishings.map(b=>b.detail).sort(),['desk','rack','storage']);
  assert.ok(furnishings.every(b=>Math.abs(b.z)>11));
  assert.equal(arena.ramps.length,0);
  assert.ok(!arena.mission);
  // Even with all four bridges raised, the stations and windows must
  // remain reachable from the main stairs without vaulting furniture.
  const closed=solids(arena,[100,100,100,100]);
  const {ground,upper}=buildGraph({...arena,fixed:closed}).planes;
  for(const sign of [-1,1]){
    const x=sign*1.8,edge=sign*9;
    // The generator can be passed at a run on both sides. On the
    // gallery, patrol all four sides without having to zigzag.
    assert.ok(clear({x,z:-11},{x,z:11},R,closed));
    assert.ok(clear({x:edge,z:-9,floor:storey},{x:edge,z:9},R,closed));
    assert.ok(clear({x:-9,z:edge,floor:storey},{x:9,z:edge},R,closed));
  }
  assert.ok(starts.length>=4);
  for(const p of starts){
    assert.ok(inside(p,hall)&&clear(p,p,1,solid));
    assert.ok(starts.every(s=>p===s||dist(p,s)>1.7));
  }
  const shop=storeFor(arena),ammo=arena.stations.filter(s=>s.id==='ammo');
  assert.ok(atStore({...shop,hp:100},arena));
  assert.deepEqual(ammo.map(q=>q.floor).sort(),[0,storey]);
  const sills=hall.windows.map(w=>({...w,x:w.x-w.dx,z:w.z-w.dz}));
  assert.ok(!arena.stations.some(s=>s.id==='forge'));
  assert.ok(!arena.blocks.some(b=>b.kind==='vendor'));
  assert.equal(atStore({hp:100,x:7,z:6.5},arena),false);
  assert.ok(clear({x:9,z:6.5},{x:9,z:6.5},R,solid));
  for(const q of [...starts,...ammo,...sills,shop,hall.stair.low,hall.hatch,...hall.passages]){
    const length=q.floor?upper.get(hall).distance(hall.stair.high,q):ground.distance(starts[0],q);
    assert.ok(Number.isFinite(length),'blocked at '+[q.x,q.z]);
  }
});

test('the radio desk uses the stair back, with direct routes from spawn and room for the squad',()=>{
  const desk=arena.blocks.find(q=>q.kind==='radio');
  const marker=keepSites().find(q=>q.type==='radio'),shop=storeFor(arena);
  assert.equal(desk.x,hall.stair.x);
  assert.ok(desk.z0>hall.stair.z1&&desk.z0-hall.stair.z1<.4);
  assert.deepEqual([desk.x,desk.z],[marker.x,marker.z]);
  assert.equal(shop.x,desk.x);
  assert.ok(clear(shop,shop,R,solid));
  assert.ok(starts.every(p=>clear(p,shop,R,solid)));
  for(const offset of [-1.44,-.48,.48,1.44]){
    const p={...starts[0],x:shop.x+offset,z:shop.z};
    assert.ok(clear(p,p,R,solid));
    assert.ok(atStore(p,arena));
    assert.equal(nearKeep(p,{},solid),marker);
  }
  for(const p of [{...starts[0],x:4,z:-4.8},{...starts[0],x:desk.x,z:hall.stair.z1-.35},
    {...shop,hp:100,floor:storey},{...shop,hp:100,held:1}]){
    assert.equal(atStore(p,arena),false);
    assert.notEqual(nearKeep(p,{},solid),marker);
  }
});

test('paid winches work from either side and seal each entrance to the lintel',()=>{
  const g=new Match('KEEP',false,'fortress'),p=g.add('p','Scout'),ally=g.add('q','Pilot');
  g.begin(p.id);
  assert.deepEqual(g.bars,[0,0,0,0]);
  function hold(n,use=true){
    for(let i=0;i<n;i++){
      p.queue.push({seq:p.ack+1,use,f:0,r:0,yaw:0,pitch:0});
      g.step();
    }
  }
  g.timer=90;
  for(const [j,b] of arena.bars.entries()){
    const inside={x:b.x-b.dx,z:b.z-b.dz,floor:0};
    const outside={x:b.x+b.dx,z:b.z+b.dz,floor:0};
    const wheel=q=>({...q,x:q.x-b.dz*crankOffset,z:q.z+b.dx*crankOffset});
    Object.assign(p,inside,{points:149});p.bag.wire=1;
    assert.equal(nearby(p,[p,ally],arena,g.bars,g.solid),undefined);
    assert.ok(clear(inside,outside,R,g.solid));
    Object.assign(p,wheel(inside));
    assert.equal(nearby(p,[p,ally],arena,g.bars,g.solid)?.id,'gate');
    g.act(p,{item:'wire',yaw:0,pitch:0});
    hold(100);assert.equal(g.bars[j],0);assert.equal(p.bag.wire,1);
    p.points=150;
    Object.assign(ally,outside);
    hold(100);assert.equal(g.bars[j],0);assert.equal(p.points,150);
    Object.assign(ally,starts[1]);
    hold(50);assert.equal(g.state().drawbridges[j].work,50);
    hold(1,false);assert.equal(g.repair[j],0);
    hold(99);assert.equal(g.bars[j],0);assert.equal(p.points,150);
    hold(1);assert.equal(p.points,0);assert.equal(g.bars[j],100);
    assert.equal(b.h,3.55);
    for(const walls of [g.solid,solids(arena,g.state().bars)]){
      assert.ok(!clear(inside,outside,R,walls));
      assert.equal(vaultPlan(inside,b.dx,b.dz,walls),undefined);
      assert.equal(vaultPlan(outside,-b.dx,-b.dz,walls),undefined);
      const jumper={...starts[0],...inside};
      for(let k=0;k<55;k++)move(jumper,{f:1,r:0,jump:k===0,yaw:Math.atan2(-b.dx,-b.dz)},walls);
      assert.ok(!jumper.vault&&dist(jumper,outside)>1);
    }
    Object.assign(p,wheel(outside));
    g.damageBar(j,50);p.points=30;
    hold(100);assert.equal(p.points,30);assert.equal(g.bars[j],50);
    hold(1,false);hold(60);assert.equal(p.points,0);assert.equal(g.bars[j],100);
    g.damageBar(j,100);
    assert.equal(g.state().drawbridges[j].fall,0);
    hold(16,false);
    assert.ok(!clear(inside,outside,R,g.solid));
    assert.ok(!clear(inside,outside,R,solids(arena,g.state().bars)));
    hold(1,false);
    assert.ok(clear(inside,outside,R,g.solid));
    assert.ok(clear(inside,outside,R,solids(arena,g.state().bars)));
  }
});

test('all 24 forest approaches admit full packs and reach the relay, stairs and roof',()=>{
  const {gates,ground,below}=entrances(arena);
  assert.equal(gates.length,24);
  assert.equal(ground.length+below.length,0);
  const route=buildGraph(arena),sectors=new Set();
  for(const site of gates){
    const r=Math.hypot(site.x,site.z);
    assert.ok(r>=42&&r<=50);
    sectors.add(Math.round(Math.atan2(site.x,-site.z)*12/Math.PI));
    for(let count=1;count<=6;count++){
      const p=packPosition({site,size:6,count});
      assert.ok(Math.max(Math.abs(p.x),Math.abs(p.z))<LIMIT);
      assert.ok(clear(p,p.gate,.55,solid));
    }
    for(const goal of [{x:0,z:1.7,floor:0},hall.stair.high,{x:0,z:0,floor:roofHeight}]){
      assert.ok(Number.isFinite(route.distance(site,goal)),site.name);
    }
  }
  assert.equal(sectors.size,24);
  const walls=wallRoutes(arena,arena.roofs[0]).filter(q=>q.wall);
  assert.equal(new Set(walls.map(q=>[q.dx,q.dz].join())).size,4);
});

test('attackers from every clearing actually hit the generator or a roof defender',()=>{
  for(const [x,z] of arena.pads)for(const core of [true,false]){
    const g=new Match('KEEP',true,'fortress'),p=g.add('player','Scout');
    g.begin(p.id);
    Object.assign(g,{wave:6,phase:'wave',left:12});
    Object.assign(p,{x:0,z:0,floor:roofHeight,grace:0});
    const e={id:1,order:core?0:2,x,z,floor:0,kind:'runner',hp:120,max:120,hurt:0,
      pace:4.2,cool:0,repath:0,speed:0,attack:0,focus:p.id};
    g.foes=[e];
    const target=core?g.core:p,hp=target.hp;
    for(let i=0;i<1200&&target.hp===hp;i++){
      g.age+=DT;
      g.chase(e,[p]);
    }
    assert.ok(target.hp<hp,(core?'generator':'roof')+' attack stalled from '+[x,z]);
  }
});

test('players can climb stairs and all four exterior ladders and descend the roof hatch',()=>{
  const {low,high}=hall.stair;
  for(const [a,b] of [[low,high],[high,low]]){
    const p={...starts[0],...a};
    for(let i=0;i<110&&dist(p,b)>.13;i++)move(p,{f:1,r:0,yaw:b.z<a.z?0:Math.PI},solid);
    assert.ok(dist(p,b)<=.13&&p.floor===b.floor);
  }
  function climb(p,yaw,floor,walk=false){
    const still={f:0,r:0,yaw};
    if(walk){
      for(let i=0;i<24&&!p.vault;i++)move(p,{...still,f:1},solid);
    }else move(p,{...still,jump:true},solid);
    assert.equal(p.vault?.climb,'ladder');
    for(let i=0;i<100&&p.vault;i++){
      const y=p.floor+p.y;
      move(p,still,solid);
      assert.ok(Math.abs(y-p.floor-p.y)<.28);
    }
    assert.equal(p.floor,floor);
    assert.ok(!p.vault&&clear(p,p,R,solid));
  }
  assert.equal(arena.ladders.length,4);
  for(const l of arena.ladders){
    const yaw=Math.atan2(l.dx,l.dz);
    climb({...starts[0],...l.low},yaw,roofHeight);
    climb({...starts[0],...l.low,x:l.low.x+l.dx,z:l.low.z+l.dz},yaw,roofHeight,true);
  }
  const {x,z}=hall.hatch,p={...starts[0],x,z:z+1.3,floor:storey};
  assert.ok(!arena.floors.some(f=>f.bottom>=2*storey&&inside(hall.hatch,f)));
  climb(p,0,roofHeight);
  climb(p,Math.PI,storey);
  climb(p,0,roofHeight,true);
  for(let i=0;i<20;i++)move(p,{f:1,r:0,yaw:Math.PI},solid);
  assert.ok(!p.vault&&p.floor===roofHeight,'walking across the hatch never initiates descent');
});

test('the roof drop, defenses and radio all have reachable interactions',()=>{
  const sites=keepSites(),keep={drop:true,deliveries:[{id:'buyer',eta:0}]};
  assert.equal(sites.filter(q=>q.type==='roof').length,8);
  assert.equal(sites.filter(q=>q.type==='field').length,16);
  for(const q of sites){
    const p={...starts[0],id:'buyer',x:q.x,z:q.z+(q.type==='radio'?1.2:0),floor:q.floor};
    assert.ok(clear(p,p,R,solid));
    assert.equal(nearKeep(p,keep,solid)?.index,q.index);
    if(q.type==='roof'){
      assert.ok(inside(p,arena.roofs[0]));
      assert.ok(clear(p,{x:p.x+4*q.dx,z:p.z+4*q.dz},1,solid.rooftop));
    }
    if(!q.floor)assert.ok(Number.isFinite(buildGraph(arena).distance(starts[0],p)));
  }
});

test('all twelve window routes support boarding, plank damage and an eventual breach',()=>{
  assert.equal(hall.windows.length,12);
  for(const w of hall.windows){
    const p={...starts[0],x:w.x-w.dx,z:w.z-w.dz,floor:storey,points:500,buys:0};
    const e={x:w.x+w.dx*.84,z:w.z+w.dz*.84,floor:0,id:1,kind:'runner',pace:5,attack:0};
    const game={arena,solid,players:new Map([[1,p]]),wave:1,foes:[e],wires:[],emit(){}};
    boardWindow(game,p);
    assert.equal(nearbyWindow(p,arena,game.wires)?.hp,100);
    const hp=new Set();
    for(let i=0;i<320&&e.floor!==storey;i++){
      facadeStep(game,e,p,DT);
      hp.add(game.wires[0].hp);
    }
    assert.deepEqual([...hp],[100,75,50,25,0]);
    assert.ok(e.floor===storey&&inside(e,hall)&&clear(e,e,.31,solid));
  }
});
