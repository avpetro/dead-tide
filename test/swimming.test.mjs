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
const {DT}=await import('tide/shared.js');
const {moatDepth,swimDepth,aimHeight}=await import('tide/moat.js');
const {postAim}=await import('tide/holdouts.js');
const {footprint}=await import('tide/loadouts.js');
const {tickSupport}=await import('tide/support.js');
hook.deregister();

function setup(map='fortress'){
  const g=new Match('SWIM',true,map),p=g.add('p','Scout');
  g.begin(p.id);
  Object.assign(g,{wave:4,phase:'wave',left:12});
  Object.assign(p,{x:0,z:4.5,floor:0,grace:0});
  return {g,p};
}
function walker(x,z,id=1){
  return {x,z,floor:0,hp:70,max:70,id,kind:'walker',order:2,attack:0,cool:0,speed:0,hurt:0,repath:0,pace:2.5,yaw:0};
}

test('the four dry lanes meet shallow banks, deep side channels and wet corners',()=>{
  for(const [x,z] of [[0,-1],[1,0],[0,1],[-1,0]]){
    for(const r of [16,17,19,21,23,25,27])for(const shift of [0,2,-2]){
      assert.equal(moatDepth(x*r+z*shift,z*r-x*shift),0);
    }
    const at=d=>moatDepth(x*d+z*9,z*d-x*9);
    assert.equal(at(16),0);
    assert.ok(at(17.6)>0&&at(17.6)<1);
    assert.equal(at(20),1);
    assert.ok(at(23.6)>0&&at(23.6)<1);
    assert.equal(at(25),0);
    assert.equal(moatDepth(20*(x+z),20*(z-x)),1);
  }
  for(const details of [{air:1},{floor:1},{floor:-1},{climb:.2},{crossing:{}},{rise:.7},{act:'pin'}]){
    assert.equal(swimDepth({...walker(8,20),...details}),0);
  }
});

test('all 24 treeline approaches arrive, including swimmers and dry bridge traffic',()=>{
  const {g,p}=setup();
  let wet=0,dry=0;
  for(const [i,[x,z]] of g.arena.pads.entries()){
    const e=walker(x,z,10+i);
    g.foes=[e];p.grace=0;p.hp=100;
    let depth=0;
    for(let j=0;j<1200&&p.hp===100;j++){
      g.age+=DT;g.chase(e,[p]);
      assert.equal(e.swim,swimDepth(e));
      depth=Math.max(depth,e.swim);
    }
    assert.ok(p.hp<100,'no arrival from '+[x,z]);
    assert.equal(e.swim,0,'still swimming on dry ground');
    if(depth>.5)wet++;
    if(depth===0)dry++;
  }
  assert.deepEqual({wet,dry},{wet:20,dry:4});
});

test('channel slows pursuit with no new packet field and leaves other districts dry',()=>{
  const {g,p}=setup();
  const sizes=[];
  for(const x of [0,8]){
    p.x=x;p.z=15.5;
    const e=walker(x,20);
    g.foes=[e];g.chase(e,[p]);
    sizes.push(e.speed);
    const frame=g.state().enemies[0];
    assert.ok(!Object.hasOwn(frame,'swim'));
    assert.equal(swimDepth(frame),e.swim);
  }
  assert.ok(Math.abs(sizes[1]/sizes[0]-.76)<1e-6);
  const city=setup('town'),other=walker(8,20);
  city.g.chase(other,[city.p]);
  assert.ok(!other.swim);
});

test('a low swimmer is visible at the surface and no longer a standing target',()=>{
  const {g}=setup();
  const e={...walker(8,20),swim:1};
  const origin={x:8,z:15,floor:0};
  const aim=y=>postAim(origin,{yaw:Math.PI,pitch:Math.atan2(y-1.6,5)},[e],g.solid,g.arena,false);
  assert.equal(aim(.24).e,e);
  assert.ok(!aim(1.6)?.e);
  assert.ok(Math.abs(aim(.24).y-.24)<.001);
  assert.equal(aimHeight({...e,kind:'warden'}),1.15);
  e.swim=0;assert.equal(aim(1.6).e,e);
});

test('support stays on land or a dry bridge and targets active swimmers before a sleeping Wretch',()=>{
  const {g,p}=setup();
  const place=x=>footprint({x,z:21,floor:0,yaw:0,hp:100,y:0},g.arena,g.solid,[]);
  assert.ok(!place(9));assert.ok(!place(2));assert.ok(place(0));
  const passive={...walker(9,16),kind:'wretch',awake:false};
  const target={...walker(9,20,2),swim:1};
  g.foes=[passive,target];
  g.supports=[{kind:'sentry',id:9,x:9,z:15,floor:0,life:12,pulse:0,owner:p.id}];
  tickSupport(g,[p]);
  assert.equal(passive.hp,70);assert.ok(target.hp<70);
  const event=g.events.find(e=>e.type==='assist');
  assert.ok(Math.abs(event.point[1]-.24)<.001);
});
