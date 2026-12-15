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
const {tickKeep,keepState}=await import('tide/keep.js');
const {keepSites,keepChoices,keepCatalog}=await import('tide/keep-sites.js');
const {keepHint,keepKey,keepOpen,closeKeep}=await import('tide/keep-ui.js');
const {directFrame,restoreFrame}=await import('tide/frames.js');
hook.deregister();

const sites=keepSites();
function setup(){
  const g=new Match('FIELD',false,'fortress',false,4);
  const p=g.add('A','Scout'),ally=g.add('B','Guard');
  g.begin(p.id);g.startWave(2);
  Object.assign(g,{left:100,next:999});
  p.points=ally.points=100000;
  function use(i,id,who=p){
    const {x,z,floor}=sites[i];
    Object.assign(who,{x,z,floor,y:0});
    apply(g,who,{type:'interact',choice:'keep:'+i+':'+id});
  }
  function build(i,kind,tier=1){
    use(i,kind);
    for(let n=1;n<tier;n++)use(i,'upgrade'+n+'-'+kind);
    return g.keep.units[i];
  }
  function spawn(i,kind='walker'){
    const {x,z,dx,dz}=sites[i];
    return {x:x+.91*dx,z:z+.91*dz,floor:0,id:++g.uid,order:2,kind,pace:2.8,
      hp:120,max:120,cool:0,repath:0,speed:0,hurt:0,attack:0,yaw:0};
  }
  return {g,p,ally,build,use,spawn};
}
function scan(g){g.age+=.1;tickKeep(g)}

test('A segment caps pressure at four ordinary attackers, even under constant rotation',()=>{
  assert.deepEqual(keepCatalog.fence.upgrades,[425,850,1650,3000]);
  function seconds(tier,count,kind){
    const {g,build,spawn}=setup();
    build(10,'fence',tier);
    for(let i=0;i<=1600;i++){
      if(i%5===0)g.foes=Array.from({length:count},()=>spawn(10,kind));
      scan(g);
      if(!g.keep.units[10])return i/10;
      if(kind!=='warden')assert.ok(g.foes.every(e=>e.blockedUntil>g.age));
    }
    assert.fail('No breach');
  }
  for(const [i,target] of [16,32,60,100,150].entries()){
    const normal=seconds(i+1,4);
    assert.ok(Math.abs(normal-target)<=.5);
    assert.equal(seconds(i+1,64),normal);
  }
  assert.ok(seconds(1,1)>30);
  for(const k of ['brute','warden']){
    const elapsed=seconds(1,5,k);assert.ok(elapsed>7&&elapsed<15);
  }
});

test('Wire counts crossings, including a seam, a lingering enemy, and an actual return trip',()=>{
  const {g,build,spawn}=setup();
  assert.deepEqual(keepCatalog.wire.upgrades,[250,500,1000,1900]);
  const a=build(9,'wire'),b=build(10,'wire');
  const e={...spawn(9),x:0},quiet=spawn(9,'wretch'),airborne={...spawn(10,'skitter'),air:2};
  g.foes=[e,quiet,airborne];
  for(let i=0;i<80;i++){
    scan(g);
    assert.ok(e.slowUntil>g.age);
    assert.equal(e.hp,120);assert.equal(e.attack,0);
    assert.equal(a.hp+b.hp,89);
    e.x=i%2?.5:-.5;
  }
  assert.ok(!quiet.slowUntil&&!airborne.slowUntil);
  e.z=-23;for(let i=0;i<19;i++)scan(g);
  assert.ok(e.slowUntil>g.age);
  scan(g);scan(g);
  assert.ok(e.slowUntil<g.age);
  e.z=-26;scan(g);assert.equal(a.hp+b.hp,88);
});

test('A thousand crossings only consume the intended number of tier V wire strips',()=>{
  const {g,build,spawn}=setup();
  const strips=[8,9,10].map(i=>build(i,'wire',5));
  for(let i=0;i<1000;i++){
    const lane=8+i%3,e=spawn(lane);
    g.foes=[e];scan(g);scan(g);
    assert.equal(e.hp,120);assert.ok(e.slowUntil>g.age);
  }
  assert.deepEqual(strips.map(u=>u.hp),[166,167,167]);
  assert.deepEqual(keepCatalog.wire.capacity,[45,100,180,300,500]);
});

test('Wave clear restores a quarter of surviving field defenses without replacing lost sites or repairing roof posts',()=>{
  const {g,build,spawn}=setup();
  const fence=build(10,'fence',4),wire=build(11,'wire',5),roof=build(0,'minigun');
  fence.hp=wire.hp=roof.hp=10;
  build(8,'wire').hp=1;
  g.foes=[spawn(8)];scan(g);
  g.foes=[];g.left=0;g.step();
  assert.equal(g.phase,'break');assert.equal(g.keep.units[8],null);
  assert.deepEqual([fence.hp,wire.hp,roof.hp],[260,135,10]);
  for(let i=0;i<5;i++)g.step();
  assert.deepEqual([fence.hp,wire.hp],[260,135]);
});

test('A destroyed upgrade can be rebuilt once by the team at base price. Changing type or dismantling clears it',()=>{
  for(const kind of ['wire','fence']){
    const {g,p,ally,build,use,spawn}=setup(),cost=keepCatalog[kind].cost;
    const unit=build(9,kind,4),frame=n=>JSON.parse(JSON.stringify({...g.state(),frame:n,round:1}));
    const initial=frame(1);
    const cash=p.points;
    use(9,'upgrade4-'+kind);use(9,'upgrade4-'+kind,ally);
    assert.equal(p.points,cash-keepCatalog[kind].upgrades[3]);assert.equal(ally.points,100000);
    unit.hp=1;g.foes=[spawn(9)];scan(g);g.foes=[];
    const next=frame(2),state=restoreFrame(initial,directFrame(initial,next));
    assert.equal(state.keep.units[9],null);
    assert.deepEqual(state.keep.rebuild[9],{kind,level:4});
    const opt=keepChoices(sites[9],state.keep).find(o=>o.id===kind);
    assert.equal(opt.cost,cost);assert.equal(opt.max,unit.max);assert.match(opt.name,/T5/);
    keepState(g).rebuild[9].level=0;
    assert.equal(keepState(g).rebuild[9].level,4);
    use(9,kind,ally);use(9,kind);
    const rebuilt=g.keep.units[9],bill=ally.points;
    assert.equal(bill,100000-cost);assert.equal(rebuilt.level,4);assert.equal(rebuilt.hp,rebuilt.max);
    const after=frame(3);
    assert.deepEqual(restoreFrame(state,directFrame(state,after)).keep,after.keep);
    assert.ok(!after.keep.rebuild);
    rebuilt.hp=1;const before=p.points;
    use(9,'repair',ally);use(9,'repair');
    assert.ok(ally.points<bill);assert.equal(p.points,before);
    use(9,'remove',ally);assert.equal(build(9,kind).level,0);
    use(9,'upgrade1-'+kind);
    g.keep.units[9].hp=1;g.foes=[spawn(9)];scan(g);
    assert.ok(keepState(g).rebuild[9]);
    const other=kind==='wire'?'fence':'wire',cashLeft=p.points;
    assert.equal(build(9,other).level,0);
    assert.equal(p.points,cashLeft-keepCatalog[other].cost);
    use(9,'upgrade1-'+kind);use(9,kind);use(9,'repair');
    assert.equal(p.points,cashLeft-keepCatalog[other].cost);
    assert.ok(!keepState(g).rebuild);
  }
});

test('Field hints offer tier IV and V, then manage. Saved tier changes close a stale menu',()=>{
  const {g,p,build,use}=setup();
  const u=build(10,'wire',3),hint=()=>keepHint(g.state(),p,g.solid);
  assert.match(hint(),/Upgrade.*180 crossings/);
  u.level=4;u.hp=u.max=500;
  assert.match(hint(),/Manage.*500 crossings/);
  u.hp=1;
  g.foes=[{x:p.x,z:p.z,floor:0,hp:100}];scan(g);g.foes=[];
  assert.match(hint(),/Rebuild.*T5 saved/);
  const messages=[];
  const press=code=>keepKey(code,g.state(),p,g.solid,m=>messages.push(m));
  press('KeyE');assert.ok(keepOpen());
  g.keep.rebuild.clear();press('Digit1');
  assert.ok(!keepOpen());assert.equal(messages.length,0);
  closeKeep();
  const fence=build(10,'fence',5);
  assert.match(hint(),/100% intact/);
  fence.hp--;
  assert.match(hint(),/99% intact/);
  press('KeyE');assert.ok(keepOpen());
  use(10,'remove');build(10,'wire');
  press('Digit1');
  assert.ok(!keepOpen());assert.equal(messages.length,0);
});

test('The last stragglers struggle for three seconds, then vault intact fences using the simulated arc',()=>{
  for(const i of [10,14,18,22]){
    const {g,p,ally,build,spawn}=setup();
    const u=build(i,'fence',5),q=sites[i],e=spawn(i);
    Object.assign(p,{x:0,z:4.5,floor:0});
    g.foes=[e,spawn(i)];
    for(let j=0;j<160;j++)g.step();
    assert.ok(!e.crossing&&e.blockedUntil>g.age);
    g.left=0;
    let highest=0,first;
    const side=()=>(e.x-q.x)*q.dx+(e.z-q.z)*q.dz;
    for(let j=0;j<168;j++){
      const x=e.x,z=e.z;g.step();
      if(e.crossing)first??=j;
      highest=Math.max(highest,e.floor);
      assert.ok(Math.hypot(e.x-x,e.z-z)<.35);
      if(Math.abs(side())<.18)assert.ok(e.floor>1.54);
    }
    assert.ok(first>=119&&first<126);assert.ok(highest>1.6&&side()<-1.16);
    assert.ok(u.hp>0&&p.hp>0&&ally.hp>0);
  }
});

test('Wire delays a grounded Skitter in actual movement and the pack cannot push it straight through',()=>{
  function crossing(tier){
    const {g,p,ally,build,spawn}=setup();
    const u=tier&&build(10,'wire',tier),q=sites[10];
    g.core=null;
    Object.assign(p,{x:q.x,z:-16.2,floor:0});
    Object.assign(ally,{x:0,z:0,floor:0});
    const e={...spawn(10,'skitter'),x:q.x,z:-27.2,pace:11.45,ready:1000};
    g.foes=[e];
    for(let i=0;i<600&&e.z< -22;i++)g.step();
    assert.ok(e.z>=-22,'the attacker must eventually escape');
    if(u)assert.equal(u.hp,u.max-1);
    return g.age;
  }
  const free=crossing(0),basic=crossing(1),max=crossing(5);
  assert.ok(basic>free+2,JSON.stringify({free,basic,max}));
  assert.ok(max>basic+1.5,JSON.stringify({free,basic,max}));
  const {g,p,build,spawn}=setup();
  build(10,'wire',1);
  Object.assign(p,{x:6.5,z:-16.2,floor:0});
  const e={...spawn(10,'runner'),pace:8},start=e.z;
  g.foes=[e,...Array.from({length:6},(_,i)=>({...spawn(10),z:start-.06*(i+1)}))];
  g.step();
  assert.ok(e.slowUntil>g.age);
  assert.ok(Math.hypot(e.x-6.5,e.z-start)<=1.2/40+1e-6);
});
