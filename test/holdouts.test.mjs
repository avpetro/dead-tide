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
const {posts,nearPost,postAim,tickPosts,resetPosts}=await import('tide/holdouts.js');
const {apply}=await import('link');
hook.deregister();

function setup(map='ashfield'){
  const g=new Match('BELL',false,map),p=g.add('A','p'),other=g.add('B','q');
  g.begin(p.id);
  g.wave=3;g.phase='wave';g.next=500;g.left=10;
  return {g,p,other};
}
function place(p,q,dist=12){
  Object.assign(p,{x:q.x,z:q.z,floor:q.floor,y:0,yaw:Math.atan2(-q.dx,-q.dz),
    pitch:Math.atan2(1.13-q.floor-1.6,dist),post:null});
  return {x:p.x+q.dx*dist,z:p.z+q.dz*dist,hp:950,floor:0,kind:'walker',id:11};
}
const act=(g,p,i)=>g.act(p,{yaw:p.yaw,pitch:p.pitch,...i});
const mount=(g,p)=>act(g,p,{item:'post'});
test('every house has a window minigun and a roof post with clear outdoor views',()=>{
  for(const map of ['ashfield','pier','town','vesper','blackwater','evergreen','eden','aquarium','mesa','abbey']){
    const {g,p}=setup(map);
    const network=posts(map);
    assert.deepEqual(network.slice(0,4).map(q=>q.kind),['arc','arc','bell','bell']);
    assert.equal(network.filter(q=>q.kind==='bell').length,2);
    for(const h of g.arena.houses){
      const local=network.filter(q=>q.house===h.index);
      const upper=local.find(q=>q.key),roof=local.find(q=>!q.key);
      assert.equal(local.length,2);assert.equal(upper.name,'Minigun');
      assert.ok(roof.floor>upper.floor);
      if(map==='ashfield')assert.notEqual(roof.dx,-h.sx,'avoid decorative gable');
      assert.ok(Math.hypot(upper.x-roof.x,upper.z-roof.z)>5);
    }
    for(const q of posts(map)){
      const name=map+'/'+q.place;
      const e=place(p,q,(q.floor+.47)/Math.tan(-q.pitch));
      assert.equal(nearPost(p,g.arena,g.solid),q,name);
      mount(g,p);assert.equal(p.post,q.index,name);
      assert.equal(postAim(p,p,[e],g.solid,g.arena,q.kind==='bell')?.e,e,name);
      mount(g,p);assert.equal(p.post,null);
    }
  }
});
test('network requests respect floor, proximity, pause, life, occupancy and movement',()=>{
  const {g,p,other}=setup();
  const q=posts(g.arena.id)[0];
  place(p,q);place(other,q);
  function request(who,seq,opts={item:'post'}){
    apply(g,who,{type:'input',seq,yaw:who.yaw,pitch:who.pitch,...opts});g.step();
  }
  p.floor=0;request(p,1);assert.equal(p.post,null);
  place(p,q);p.x-=q.dx*2;p.z-=q.dz*2;
  request(p,2);assert.equal(p.post,null);
  place(p,q);g.paused=true;request(p,3);assert.equal(p.post,null);
  g.paused=false;request(p,4);assert.equal(p.post,0);
  request(other,1);assert.equal(other.post,null);
  request(p,5,{r:1});assert.equal(p.post,null);
  request(other,2);assert.equal(other.post,0);
  other.hp=0;tickPosts(g);assert.equal(other.post,null);
});
test('miniguns have a shared cooldown, reserve and recharge, boards take priority',()=>{
  const {g,p,other}=setup(),q=posts(g.arena.id)[0];
  const e=place(p,q);place(other,q);g.foes=[e];
  mount(g,p);const bank=g.banks[0],fire={fire:true};
  act(g,p,fire);act(g,p,fire);
  assert.equal(bank.left,159);assert.equal(e.hp,898);
  mount(g,p);mount(g,other);act(g,other,fire);assert.equal(bank.left,159);
  g.wires.push({hp:25,key:q.key});tickPosts(g);assert.equal(other.post,null);
  mount(g,p);assert.equal(p.post,null);
  g.wires=[];bank.left=1;g.age+=1;mount(g,p);act(g,p,fire);
  assert.equal(bank.left,0);assert.equal(p.post,null);
  mount(g,p);assert.equal(p.post,null);
  resetPosts(g);assert.equal(g.banks[0].left,160);
  mount(g,p);assert.equal(p.post,0);
  g.arena={...g.arena,houses:g.arena.houses.filter(h=>h.index!==q.house)};
  tickPosts(g);assert.equal(p.post,null);
});
test('bells mark, wait, then resolve once and only on the marked level',()=>{
  const {g,p}=setup(),q=posts(g.arena.id)[2],e=place(p,q,(q.floor+.47)/Math.tan(-q.pitch));
  const high={...e,floor:4,id:12};
  g.foes=[e,high];mount(g,p);act(g,p,{fire:true});
  assert.equal(g.storms.length,1);assert.equal(g.banks[2].left,4);
  g.age+=.65;tickPosts(g);assert.equal(e.hp,950);
  g.age+=.23;tickPosts(g);tickPosts(g);
  assert.equal(g.storms.length,0);assert.equal(e.hp,702);assert.equal(high.hp,950);
});

test('approaching off center seats the player at the opening, held fire streams for the wave',()=>{
  const {g,p}=setup(),q=posts(g.arena.id)[0];
  const e=place(p,q);e.hp=3000;g.foes=[e];p.z+=.6;
  mount(g,p);assert.equal(p.z,q.z);
  for(let i=0;i<40;i++){act(g,p,{fire:true});g.age+=.025}
  assert.equal(e.hp,3000-20*52);assert.equal(g.banks[0].left,140);
  act(g,p,{f:1});assert.equal(p.post,null);
});
