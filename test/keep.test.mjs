import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';

const modules=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const hook=registerHooks({
  resolve(id,ctx,next){return Object.hasOwn(modules,id)?{url:'game:'+id,shortCircuit:true}:next(id,ctx)},
  load(url,ctx,next){return url.startsWith('game:')?{shortCircuit:true,format:'module',source:modules[url.slice(5)]}:next(url,ctx)}
});
const {Match}=await import('match');
const {apply}=await import('link');
const {storeFor}=await import('tide/stores.js');
const {generatorTarget}=await import('tide/stronghold.js');
const {supplies}=await import('tide/stock.js');
const {directFrame,restoreFrame}=await import('tide/frames.js');
const {dronePose}=await import('tide/drone-flight.js');
const {keepSites,keepChoices,nearKeep,keepCatalog}=await import('tide/keep-sites.js');
const {keepState,tickKeep,keepTarget}=await import('tide/keep.js');
const {posts,nearPost,postAim,resetPosts,tickPosts}=await import('tide/holdouts.js');
const {stats,prices}=await import('tide/shared.js');
const {airliftPose}=await import('tide/airlift-path.js');
hook.deregister();

const sites=keepSites();
const use=(g,p,i,id)=>apply(g,p,{type:'interact',choice:'keep:'+i+':'+id});
function setup(){
  const g=new Match('KEEP',false,'fortress',false,4);
  const p=g.add('A','p'),friend=g.add('B','b');
  g.begin(p.id);
  return {g,p,friend};
}
function stand(p,i){
  const q=sites[i];
  Object.assign(p,{x:q.x,z:q.z+(q.type==='radio'?1:0),floor:q.floor,y:0,post:null,
    yaw:Math.atan2(-q.dx,-q.dz),pitch:q.pitch});
}
function enemy(i,range=0){
  const q=sites[i];
  return {x:q.x+range*q.dx,z:q.z+range*q.dz,floor:range?0:q.floor,
    hp:2000,id:201,order:1,kind:'walker',attack:0};
}
const mount=(g,p)=>g.act(p,{item:'post',yaw:p.yaw,pitch:p.pitch});

test('Keep stations have stable IDs, clear views, prices and authoritative reach checks',()=>{
  const {g,p,friend}=setup();
  assert.equal(sites.length,27);
  assert.equal(keepState(g).units.length,24);
  assert.equal(posts('fortress').length,8);
  for(const q of sites.slice(0,25)){
    stand(p,q.index);
    assert.equal(nearKeep(p,keepState(g),g.solid),q);
    if(q.type!=='roof')continue;
    const target=enemy(q.index,16);
    assert.equal(postAim(p,p,[target],g.solid,g.arena,false)?.e,target);
    assert.equal(nearPost(p,g.arena,g.solid,keepState(g)),undefined);
    mount(g,p);assert.equal(p.post,null);
  }
  assert.deepEqual(keepChoices(sites[0],keepState(g)).map(c=>c.id),['sentry','minigun','comet']);
  stand(p,0);p.points=424;
  use(g,p,0,'minigun');assert.equal(g.keep.units[0],null);
  p.points=1000;
  for(const [i,id] of [[1,'sentry'],[0,'fence'],[0,'__proto__'],[0,'minigun:0']])use(g,p,i,id);
  p.floor=0;use(g,p,0,'sentry');
  assert.equal(p.points,1000);stand(p,0);
  use(g,p,0,'minigun');use(g,p,0,'minigun');
  assert.equal(p.points,575);
  assert.equal(keepState(g).units[0].builder,p.slot);
  stand(friend,0);use(g,friend,0,'remove');
  assert.equal(g.keep.units[0].kind,'minigun');
  mount(g,friend);assert.equal(friend.post,0);
  use(g,p,0,'remove');assert.ok(g.keep.units[0]);
  mount(g,friend);use(g,p,0,'remove');
  assert.equal(g.keep.units[0],null);assert.equal(p.points,575);
});

test('Mounted defenses share reserves, take damage and unseat survivors when lost',()=>{
  const {g,p,friend}=setup();
  p.points=1500;stand(p,0);use(g,p,0,'comet');
  g.phase='wave';g.wave=1;
  assert.equal(posts('fortress',keepState(g))[0].kind,'bell');
  const foe=enemy(0,16);g.foes=[foe];
  mount(g,p);assert.equal(p.post,0);
  g.act(p,{fire:true,yaw:p.yaw,pitch:p.pitch});
  assert.equal(g.banks[0].left,7);
  g.age=1;tickPosts(g);assert.ok(foe.hp<2000);
  resetPosts(g);assert.equal(g.banks[0].left,8);
  stand(friend,0);mount(g,friend);assert.equal(friend.post,0);
  g.foes=[enemy(0)];
  tickKeep(g);
  assert.ok(g.keep.units[0].hp<g.keep.units[0].max);
  assert.equal(keepState(g).units[0].attacked,true);
  assert.ok(g.events.some(e=>e.type==='build'&&e.post===0&&e.action==='attack'));
  const before=p.points;use(g,p,0,'repair');
  assert.ok(p.points<before);
  assert.equal(g.keep.units[0].hp,g.keep.units[0].max);
  for(let i=0;i<12;i++){g.age++;tickKeep(g)}
  assert.equal(friend.post,null);
  assert.equal(g.keep.units[0],null);assert.equal(g.banks[0].left,0);
  stand(p,0);p.points=425;use(g,p,0,'minigun');mount(g,p);
  assert.equal(p.post,0);assert.equal(g.banks[0].left,160);
  g.phase='over';g.begin(p.id);
  assert.equal(g.keep.units[0],null);assert.equal(g.banks[0].left,0);
});

test('A sentry can see approaching packs but cannot shoot through the roof or wake a wandering Wretch',()=>{
  const {g,p}=setup();
  stand(p,2);p.points=1449;use(g,p,2,'sentry');
  assert.equal(g.keep.units[2],null);
  p.points=1450;use(g,p,2,'sentry');assert.equal(p.points,0);
  mount(g,p);assert.equal(p.post,null);
  const foe=enemy(2,16),below=enemy(2),witch=enemy(2,12);
  below.floor=0;witch.kind='wretch';
  g.foes=[below,witch,foe];g.phase='wave';g.wave=1;
  tickKeep(g);assert.ok(foe.hp<2000);
  assert.equal(below.hp,2000);assert.equal(witch.hp,2000);
  assert.equal(g.banks[2].left,0);
  assert.equal(keepTarget(g,foe,p,28).index,2);
  assert.equal(keepTarget(g,foe,p,1),null);
  assert.equal(keepTarget(g,{...foe,order:3},p,28),null);
  const prev=foe.hp;g.age=.11;tickKeep(g);assert.equal(foe.hp,prev);
  g.age=.32;tickKeep(g);assert.ok(foe.hp<prev);
});

test('Rooftop sentries fire for an entire long wave at every tier with no charge drain',()=>{
  const {g,p}=setup();
  stand(p,2);p.points=10000;
  assert.match(keepChoices(sites[2],keepState(g))[0].detail,/Unlimited ammo/);
  use(g,p,2,'sentry');
  g.phase='wave';g.wave=3;
  const target=enemy(2,16);
  target.hp=1e6;g.foes=[target];
  for(const [level,damage] of [33,41,50].entries()){
    if(level){
      const upgrade=keepChoices(sites[2],keepState(g))[0];
      assert.match(upgrade.detail,/\+25% base damage/);
      assert.doesNotMatch(upgrade.detail,/rounds|charges|pack/);
      const ready=g.banks[2].ready;
      use(g,p,2,upgrade.id);
      assert.equal(g.banks[2].ready,ready);
    }
    // Three minutes of 10 Hz checks, well past the previous 120–180 shot caps.
    const hp=target.hp;
    for(let i=0;i<1800;i++){g.age+=.1;tickKeep(g)}
    assert.equal(hp-target.hp,600*damage);
    assert.equal(g.banks[2].left,0);
    assert.equal(g.keep.units[2].hp,220+level*110);
  }
  assert.equal(g.events.filter(e=>e.type==='assist').length,1800);
  use(g,p,2,'remove');
  const hp=target.hp;
  g.age++;tickKeep(g);assert.equal(target.hp,hp);
  use(g,p,2,'comet');assert.deepEqual(g.banks[2],{left:8,ready:0});
});

test('Wire slows without damaging across the span, while a fence stops an attacker until breached',()=>{
  const {g,p}=setup();
  p.points=350;
  stand(p,8);use(g,p,8,'wire');stand(p,9);use(g,p,9,'fence');
  g.phase='wave';g.wave=1;g.age=1;g.left=20;
  const side=enemy(8),front=enemy(9),out=enemy(8,3);
  side.x+=5;
  g.foes=[side,front,out];tickKeep(g);
  assert.equal(side.hp,2000);assert.ok(side.slowUntil>g.age);
  assert.ok(front.blockedUntil>g.age);assert.equal(front.hp,2000);
  assert.equal(out.hp,2000);assert.equal(out.slowUntil,undefined);
  for(let i=0;i<405;i++){g.age+=.1;tickKeep(g)}
  assert.equal(g.keep.units[8].hp,44);
  assert.equal(side.hp,2000);assert.equal(g.keep.units[9],null);
  assert.ok(front.blockedUntil<g.age);
});

test('A radio order survives the prep transition and one collection refills the team',()=>{
  const {g,p,friend}=setup();
  stand(p,24);stand(friend,24);
  use(g,p,24,'order');use(g,friend,24,'order');
  assert.equal(keepState(g).eta,12);
  assert.equal(g.events.filter(e=>e.type==='cargo'&&e.action==='order').length,1);
  g.phase='wave';g.wave=1;stand(p,25);
  g.age=11.9;tickKeep(g);use(g,p,25,'collect');
  assert.ok(!p.inventory.breaker);
  g.age=12;tickKeep(g);assert.ok(keepState(g).drop);
  const clip=friend.loadout[0];clip.mag=clip.stock=0;
  use(g,p,25,'collect');use(g,p,25,'collect');
  assert.ok(p.inventory.breaker);assert.equal(clip.mag,stats(clip).mag);assert.equal(clip.stock,stats(clip).stock);
  assert.equal(friend.bag.med,1);assert.equal(friend.bag.wire,1);
  assert.ok(!keepState(g).drop&&keepState(g).ordered);
  use(g,friend,24,'order');assert.equal(keepState(g).eta,0);
  g.phase='break';use(g,friend,24,'order');
  assert.equal(keepState(g).eta,17);assert.equal(keepState(g).weapon,'Ranger');
  g.age=29;tickKeep(g);p.inventory.ranger={id:'ranger'};
  use(g,p,25,'collect');assert.equal(p.bag.rocket,1);assert.equal(p.loadout[2].id,'rocket');
});

test('Room frames carry builds and timed deliveries without exposing mutable station state',()=>{
  const {g,p}=setup();
  const frame=i=>JSON.parse(JSON.stringify({...g.state(),frame:i,round:1}));
  stand(p,3);p.points=1450;
  const base=frame(1);
  use(g,p,3,'sentry');stand(p,24);use(g,p,24,'order');
  const next=frame(2),delta=directFrame(base,next);
  assert.equal(delta.type,'delta');
  const remote=restoreFrame(base,delta);
  assert.deepEqual(remote.keep,next.keep);
  assert.deepEqual(Object.keys(remote.keep.units[3]).sort(),['builder','hp','kind','level','max']);
  assert.equal(base.keep.units[3],null);
  g.paused=true;g.step();assert.equal(g.age,0);
  g.paused=false;
  for(let i=0;i<480;i++)g.step();
  assert.equal(g.state().keep.drop,true);assert.equal(remote.keep.drop,false);
  assert.deepEqual(remote.banks[3],[0,0]);
  assert.deepEqual(g.state().banks[3],remote.banks[3]);
});

function counter(g,p){
  const {x,z}=storeFor(g.arena);
  Object.assign(p,{x,z,y:0,floor:0,post:null,points:10000});
}
const buy=(g,p,item)=>apply(g,p,{type:'buy',item});

test('Two shoppers share a roof landing zone, with individual timed orders and no duplicate charges',()=>{
  const {g,p,friend}=setup();
  counter(g,p);counter(g,friend);
  p.loadout[1].mag=0;
  buy(g,p,'breaker');buy(g,p,'breaker');
  buy(g,p,'med');buy(g,p,'ammo');buy(g,p,'ammo');
  const balance=10000-prices.breaker-supplies.med.cost-prices.ammo;
  assert.equal(p.points,balance);assert.equal(p.buys,3);
  assert.ok(!p.inventory.breaker&&!p.bag.med);assert.equal(p.loadout[1].mag,0);
  assert.deepEqual(keepState(g).deliveries[0].items,['breaker','med','ammo']);
  g.age=2;buy(g,friend,'rocket');
  stand(p,25);stand(friend,25);
  g.age=9.9;tickKeep(g);use(g,p,25,'collect');assert.equal(p.bag.med,0);
  g.age=11.9;tickKeep(g);use(g,friend,25,'collect');assert.equal(friend.bag.rocket,0);
  g.age=12;tickKeep(g);
  p.hp=0;use(g,p,25,'collect');assert.equal(p.bag.med,0);
  p.hp=60;use(g,p,25,'collect');use(g,p,25,'collect');
  assert.ok(p.inventory.breaker);assert.equal(p.bag.med,1);assert.equal(p.points,balance);
  assert.equal(p.loadout[1].mag,stats(p.loadout[1]).mag);
  assert.equal(keepState(g).deliveries.length,1);
  g.age=12;tickKeep(g);use(g,friend,25,'collect');
  assert.equal(friend.bag.rocket,1);assert.equal(keepState(g).deliveries.length,0);
  assert.equal(g.keep.flight.at,12);assert.equal(keepState(g).drop,false);
});

test('Radio and emergency refills reconcile with paid orders. Pending stock respects inventory caps',()=>{
  const {g,p}=setup();counter(g,p);
  p.bag.med=2;p.loadout[0].mag=0;
  buy(g,p,'breaker');buy(g,p,'med');buy(g,p,'med');buy(g,p,'ammo');
  assert.equal(p.buys,3);
  const station=g.arena.stations.find(s=>s.id==='ammo'&&!s.floor);
  Object.assign(p,{x:station.x,z:station.z});
  p.loadout[0].stock=0;g.use(p);assert.equal(p.loadout[0].stock,stats(p.loadout[0]).mag);
  g.use(p);assert.equal(p.loadout[0].stock,stats(p.loadout[0]).mag,'one emergency case per wave');
  stand(p,24);use(g,p,24,'order');
  g.age=12;tickKeep(g);
  stand(p,25);use(g,p,25,'collect');
  assert.equal(p.bag.med,3);assert.ok(p.inventory.breaker);
  assert.equal(p.bag.med,3);assert.equal(p.points,10000,'team crate supplied the whole paid order');
  assert.ok(!keepState(g).deliveries.length);
});

test('Abandoned paid orders survive a disconnect without giving another player a cash refund',()=>{
  const {g,p,friend}=setup();counter(g,p);
  buy(g,p,'deal:1:0');buy(g,p,'wire');
  assert.equal(p.bag.med,0);assert.equal(p.bag.plate,0);
  stand(friend,25);use(g,friend,25,'collect');assert.equal(friend.bag.med,0);
  const cash=friend.points;
  g.remove(p.id);
  assert.equal(keepState(g).deliveries[0].id,null);
  g.age=12;tickKeep(g);friend.bag.wire=8;
  use(g,friend,25,'collect');
  assert.equal(friend.bag.med,1);assert.equal(friend.bag.plate,50);
  assert.equal(friend.points,cash);
  const back=g.add('new-id','p');stand(back,25);use(g,back,25,'collect');
  assert.equal(back.bag.wire,1);
  assert.equal(keepState(g).deliveries.length,0);
});

test('Mixed pressure sends enemies after survivors on the roof, roof equipment and the generator',()=>{
  const {g,p}=setup();
  g.phase='wave';g.wave=3;g.left=10;
  stand(p,0);p.points=1450;use(g,p,0,'sentry');
  Object.assign(p,{x:0,z:4,floor:sites[0].floor,grace:0});
  const roles=[];
  for(let order=0;order<10;order++){
    const e={...enemy(0,18),order,id:40+order,pace:2,cool:0,hurt:0,repath:0};
    const pad=keepTarget(g,e,p,35),core=generatorTarget(g,e,p,35);
    assert.ok(!(pad&&core));
    g.chase(e,[p]);
    roles.push(pad?'pad':core?'core':'player');
    assert.equal(!!e.distracted,!!(pad||core));
    if(!core)assert.equal(e.targetDeck?.kind,'roof');
  }
  assert.deepEqual(roles,['core','pad','player','core','pad','player','pad','player','core','player']);
  const close={...enemy(0),order:4};
  assert.equal(keepTarget(g,close,p,5),null);
  close.order=1;assert.ok(keepTarget(g,close,p,5));
  close.order=0;assert.ok(generatorTarget(g,close,p,5));
  close.order=8;assert.ok(!generatorTarget(g,close,p,5));
  // A pursuer within reach of a player on the roof commits to the survivor.
  Object.assign(close,{x:p.x,z:p.z+1,order:2,cool:0,hurt:0,repath:0,pace:2});
  g.chase(close,[p]);assert.equal(close.victim,p.id);
});

test('A full wave can breach the roof, destroy a station and hurt both defenders and generator',()=>{
  // Keep the wave running until all three targets have taken damage. No
  // manual enemy placements or overrides of the pursuit logic.
  const {g,p}=setup();
  g.add('C','c');g.add('D','d');
  p.points=8*425;
  for(let i=0;i<8;i++){stand(p,i);use(g,p,i,'minigun')}
  assert.equal(g.keep.pads.length,8);
  for(const q of g.players.values())Object.assign(q,{
    x:q.slot%2?3:-3,z:q.slot>1?3:-3,floor:sites[0].floor,y:0
  });
  g.wave=12;g.timer=.01;
  let hurt=false,breach=false;
  for(let i=0;i<40*65;i++){
    g.step();
    if(g.core.hp<1000)breach=true;
    g.core.hp=1000;
    for(const q of g.players.values()){
      if(q.hp<100&&q.floor===sites[0].floor)hurt=true;
      q.hp=100;
    }
    if(hurt&&breach&&g.keep.pads.length<8)break;
    g.events.length=0;
  }
  assert.equal(g.wave,13);
  assert.ok(hurt,'roof survivors under attack');
  assert.ok(breach,'generator under attack');
  assert.ok(g.keep.pads.length<8,'roof station destroyed');
});

test('Two squad patrols share the central helipad without shadowing the shared drop',()=>{
  const {g,p,friend}=setup();
  assert.deepEqual(sites.slice(25).map(q=>[q.type,q.x,q.z]),[['drop',4,0],['helipad',0,0]]);
  const base=JSON.parse(JSON.stringify({...g.state(),frame:1,round:1}));
  p.points=4499;stand(p,26);use(g,p,26,'patrol1');
  assert.equal(g.keep.drones.length,0);
  p.points=9000;stand(p,25);use(g,p,26,'patrol1');
  assert.equal(p.points,9000);
  stand(p,26);stand(friend,26);friend.points=9000;
  use(g,p,26,'patrol1');use(g,friend,26,'patrol1');
  assert.equal(friend.points,9000);assert.equal(p.points,4500);
  use(g,friend,26,'patrol2');use(g,p,26,'patrol2');use(g,p,26,'patrol3');
  assert.equal(friend.points,4500);assert.equal(p.points,4500);
  assert.deepEqual(g.events.filter(e=>e.type==='patrol').map(e=>e.slot),[0,1]);
  assert.deepEqual(keepChoices(sites[26],keepState(g)),[]);
  const frame=JSON.parse(JSON.stringify({...g.state(),frame:2,round:1}));
  const delta=directFrame(base,frame);
  assert.equal(delta.type,'delta');
  const remote=restoreFrame(base,delta);
  assert.deepEqual(remote.keep.drones,[{slot:0,launched:0},{slot:1,launched:1.75}]);
  g.age=10;
  const next=JSON.parse(JSON.stringify({...g.state(),frame:3,round:1})),step=directFrame(remote,next);
  assert.equal(step.update.keep,undefined,'constant patrols do not retransmit per frame');
  assert.deepEqual(restoreFrame(remote,step).keep.drones,next.keep.drones);
  const state=keepState(g);
  state.drones[0].launched=50;
  assert.equal(g.keep.drones[0].launched,0);
  g.phase='over';g.begin(p.id);
  assert.equal(g.keep.drones.length,0);
});

test('Drone routes reach every quadrant and pulses respect launch, phase, cover and quiet Wretches',()=>{
  const {g,p,friend}=setup();
  p.points=4500;stand(p,26);use(g,p,26,'patrol1');
  const drone=g.keep.drones[0];
  for(const slot of [0,1]){
    const quadrants=new Set();
    for(let t=6;t<40;t+=.1){
      const {x,y,z,yaw}=dronePose({slot,launched:0},t);
      assert.ok(y>14&&Number.isFinite(yaw));
      const r=Math.hypot(x,z);
      if(r>47)quadrants.add([Math.sign(x),Math.sign(z)].join(','));
    }
    assert.equal(quadrants.size,4);
  }
  const {x,z}=dronePose(drone,4);
  const walker={...enemy(0),x,z,floor:0};
  const wretch={...walker,id:202,kind:'wretch'};
  g.foes=[wretch,walker];
  g.age=3.9;g.phase='wave';g.wave=1;tickKeep(g);
  assert.equal(walker.hp,2000);
  g.age=4;g.phase='break';tickKeep(g);
  assert.equal(walker.hp,2000);
  g.phase='wave';
  const cover={x0:x-1,x1:x+1,z0:z-1,z1:z+1,bottom:4,h:1};
  g.solid.push(cover);tickKeep(g);g.solid.pop();
  assert.equal(walker.hp,2000);
  g.age=4.2;tickKeep(g);
  assert.equal(walker.hp,1898);assert.equal(wretch.hp,2000);
  assert.ok(g.events.some(e=>e.type==='assist'&&e.post===26&&e.drone===0));
  g.age=4.4;tickKeep(g);assert.equal(walker.hp,1898);
  g.remove(p.id);walker.hp=1;
  g.age=4.6;tickKeep(g);
  assert.ok(g.events.some(e=>e.type==='kill'&&e.id===friend.id&&e.cause==='drone'));
});

test('Roof sites have two upgrades and field sites have four. Respect occupancy, stale orders and spent charges',()=>{
  for(const [i,kind] of [[0,'sentry'],[0,'comet'],[0,'minigun'],[8,'wire'],[8,'fence']]){
    const {g,p,friend}=setup(),{cost,max,upgrades,limit}=keepCatalog[kind];
    stand(p,i);stand(friend,i);p.points=10000;friend.points=10000;
    use(g,p,i,kind);
    const u=g.keep.units[i];
    if(kind==='comet'||kind==='minigun'){
      mount(g,friend);use(g,p,i,'upgrade1-'+kind);assert.equal(u.level,0);
      mount(g,friend);
    }
    if(limit)Object.assign(g.banks[i],{left:limit-3,ready:9});
    let spent=cost;
    const roof=sites[i].type==='roof';
    assert.equal(upgrades.length,roof?2:4);
    for(let level=1;level<=upgrades.length;level++){
      const wrong='upgrade'+level+'-other',id='upgrade'+level+'-'+kind;
      use(g,p,i,wrong);u.hp=1;
      const options=keepChoices(sites[i],keepState(g));
      assert.deepEqual(options.map(c=>c.id),['repair',id,'remove']);
      assert.equal(options[1].cost,upgrades[level-1]);
      use(g,p,i,id);use(g,friend,i,id);
      spent+=upgrades[level-1];
      assert.equal(p.points,10000-spent);assert.equal(friend.points,10000);
      assert.equal(u.level,level);assert.equal(u.hp,roof?Math.round(max*(1+.5*level)):keepCatalog[kind].capacity[level]);
      assert.equal(u.max,u.hp);assert.equal(u.power,1+.25*level);
      if(limit){
        assert.equal(posts('fortress',keepState(g))[i].limit,limit*u.power);
        assert.deepEqual(g.banks[i],{left:limit*u.power-3,ready:9});
      }
    }
    assert.deepEqual(keepChoices(sites[i],keepState(g)).map(c=>c.id),['remove']);
    resetPosts(g);
    if(limit)assert.equal(g.banks[i].left,limit*1.5);
  }
});

test('Tier three boosts automatic, mounted and field defense effects in play',()=>{
  for(const [i,kind] of [[0,'minigun'],[0,'comet'],[2,'sentry'],[8,'wire'],[8,'fence']]){
    const {g,p}=setup();p.points=10000;stand(p,i);
    for(const id of [kind,'upgrade1-'+kind,'upgrade2-'+kind])use(g,p,i,id);
    const foe=enemy(i,i===8?0:16);g.foes=[foe];g.phase='wave';g.wave=1;
    if(kind==='comet'||kind==='minigun'){
      mount(g,p);g.act(p,{fire:true,yaw:p.yaw,pitch:p.pitch});
      g.age=1;tickPosts(g);
      assert.equal(2000-foe.hp,kind==='comet'?372:78);
    }else{
      tickKeep(g);
      if(kind==='fence')assert.equal(g.keep.units[i].hp,600-2);
      else if(kind==='wire'){
        assert.equal(foe.slowUntil,3);assert.equal(foe.wirePace,.14);assert.equal(foe.hp,2000);assert.equal(g.keep.units[i].hp,179);
      }else assert.equal(2000-foe.hp,44);
    }
  }
});

test('The Frost patrol slows a bounded group without piercing cover or waking a Wretch',()=>{
  const {g,p}=setup();
  stand(p,26);p.points=9000;
  const opts=keepChoices(sites[26],keepState(g),p);
  assert.deepEqual(opts.map(q=>[q.id,q.cost]),[['patrol1',4500],['frost1',4500]]);
  use(g,p,26,'frost1');use(g,p,26,'frost1');
  assert.equal(p.points,4500);
  const [d]=g.keep.drones;
  assert.deepEqual(keepState(g).drones,[{slot:0,launched:0,frost:true}]);
  const {x,z}=dronePose(d,4);
  const target={...enemy(0),x,z,floor:0};
  const quiet={...target,kind:'wretch',id:202,x:x+.3};
  const distant={...target,id:203,x:x+5};
  const covered={...target,id:204,x:x-3};
  const frozen={...target,id:205,x:x+1,chillUntil:9};
  const group=Array.from({length:8},(_,i)=>({...target,id:210+i,z:z+(i+1)*.45}));
  g.foes=[target,quiet,distant,covered,frozen,...group];
  g.solid.push({x0:x-2,x1:x-1.7,z0:z-1,z1:z+1,bottom:0,h:3});
  g.age=4;g.phase='wave';g.wave=1;tickKeep(g);
  assert.equal(target.hp,1949);
  assert.equal(target.chillUntil,5.65);
  assert.ok(g.events.some(e=>e.type==='assist'&&e.frost&&e.drone===0));
  for(const e of [quiet,distant,covered])assert.equal(e.chillUntil,undefined);
  assert.equal(frozen.chillUntil,9);
  assert.equal(group.filter(e=>e.chillUntil>4).length,5);
  assert.ok(group.every(e=>e.hp===2000));
});

test('A single flight carries radio orders and team supplies, preserving the actual weapon on pickup',()=>{
  const {g,p,friend}=setup();
  buy(g,p,'airdrop');buy(g,p,'armor');
  assert.equal(g.keep.cargo,null);assert.equal(p.armor,0);
  counter(g,p);counter(g,friend);
  g.solo=true;g.shop(p,true);
  buy(g,p,'airdrop');buy(g,p,'airdrop');
  for(const item of ['forge','forge','armor','armor','speed','fit:spark:sight:dot','fit:spark:sight:prism',
    'fit:spark:magType:quick','med','med','salvage','medic','cache'])buy(g,p,item);
  assert.equal(p.buys,10);
  assert.equal(p.armor,0);assert.equal(p.mobility,0);
  assert.equal(p.inventory.spark.level,0);assert.ok(!p.inventory.spark.sight);
  assert.equal(p.cargo,'');assert.deepEqual(p.perks,[]);
  const manifest=keepState(g).deliveries[0],balance=p.points;
  assert.deepEqual(manifest.items,['forge','armor','speed','fit:spark:sight:dot','fit:spark:magType:quick','med','med','salvage','medic','cache']);
  assert.deepEqual(manifest.goods,{med:2});
  assert.equal(manifest.targets[0],'spark');
  assert.equal(manifest.eta,12);
  g.step();assert.equal(g.age,0);g.shop(p,false);g.solo=false;
  g.age=4;buy(g,friend,'armor');
  assert.equal(g.keep.flight.at,12);
  assert.equal(keepState(g).deliveries[1].eta,8);
  assert.equal(friend.armor,0);
  buy(g,p,'ripper');
  assert.equal(p.gun,'ripper');
  g.age=12;tickKeep(g);
  stand(p,25);use(g,p,25,'collect');
  assert.equal(g.keep.cargo,null);assert.equal(p.shipment,null);
  assert.equal(p.inventory.spark.level,1);assert.equal(p.inventory.ripper.level,0);
  assert.equal(p.inventory.spark.sight,'dot');assert.equal(p.inventory.spark.magType,'quick');
  assert.equal(p.armor,1);assert.equal(p.mobility,1);assert.equal(p.points,balance);
  assert.equal(p.bag.med,3);assert.equal(p.cargo,'cache');
  assert.deepEqual(p.perks,['salvage','medic']);
  use(g,p,25,'collect');assert.equal(p.armor,1);assert.equal(friend.armor,0);
  assert.ok(friend.shipment);
  stand(friend,25);use(g,friend,25,'collect');assert.equal(friend.armor,1);
  assert.equal(keepState(g).deliveries.length,0);
  assert.ok(keepState(g).flight,'the helicopter departs even when the crate has been opened');
  g.age=17;tickKeep(g);assert.equal(keepState(g).flight,undefined);
});

test('Saved kits settle on pickup, without duplicating a returned support or cash',()=>{
  const {g,p}=setup();counter(g,p);
  buy(g,p,'cache');g.age=12;tickKeep(g);stand(p,25);use(g,p,25,'collect');
  assert.equal(p.cargo,'cache');
  stand(p,24);buy(g,p,'kit:breaker,ripper,cache,medic');
  assert.equal(p.cargo,'');assert.ok(!p.inventory.breaker);
  assert.equal(p.points,10000-200-prices.breaker-250);
  const cash=p.points;
  buy(g,p,'cache');buy(g,p,'medic');buy(g,p,'breaker');
  assert.equal(p.points,cash);assert.equal(p.shipment.lines.length,1);
  assert.equal(p.shipment.at,29);
  assert.equal(g.keep.flight.at,12);
  g.age=17;tickKeep(g);assert.equal(g.keep.flight.at,29);
  g.age=29;tickKeep(g);stand(p,25);use(g,p,25,'collect');
  assert.equal(p.cargo,'cache');assert.equal(p.points,cash);assert.equal(p.gun,'breaker');
  assert.deepEqual(p.perks,['medic']);assert.equal(p.buys,2);
});

test('The emergency cases share a per-survivor allowance across prep and combat',()=>{
  const {g,p,friend}=setup();
  const cache=(player,index)=>{
    const {x,z,floor}=g.arena.stations.filter(q=>q.id==='ammo')[index];
    Object.assign(player,{x,z,floor});
    player.loadout[0].stock=0;
    g.use(player);
    return player.loadout[0].stock;
  };
  const mag=stats(p.loadout[0]).mag,balance=p.points;
  assert.equal(cache(p,0),mag);
  assert.equal(cache(p,1),0);
  assert.equal(cache(friend,0),mag);
  Object.assign(g,{phase:'wave',wave:1});
  assert.equal(cache(p,0),0);
  g.phase='break';assert.equal(cache(p,1),mag);
  assert.equal(p.points,balance);assert.equal(p.buys,0);
});

test('The airlift path stays continuous in hover and ends after fly-out',()=>{
  const flight={at:42};
  assert.equal(airliftPose(29,flight),null);
  assert.ok(airliftPose(30,flight).x<0);
  for(let time=37;time<=42;time+=.25){
    const pos=airliftPose(time,flight);
    assert.equal(pos.x,sites[25].x);assert.ok(Math.abs(pos.z-sites[25].z)<1e-8);
    assert.ok(pos.y>sites[25].floor+12);
  }
  assert.ok(airliftPose(46.5,flight).x>30);
  assert.equal(airliftPose(47,flight),null);
});
