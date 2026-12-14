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
const {directFrame,restoreFrame}=await import('tide/frames.js');
const {keepSites,keepChoices,nearKeep}=await import('tide/keep-sites.js');
const {keepState,tickKeep,keepTarget}=await import('tide/keep.js');
const {posts,nearPost,postAim,resetPosts,tickPosts}=await import('tide/holdouts.js');
const {stats}=await import('tide/shared.js');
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
  assert.equal(sites.length,26);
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
  stand(friend,0);use(g,friend,0,'remove');
  assert.equal(g.keep.units[0].kind,'minigun');
  mount(g,friend);assert.equal(friend.post,0);
  use(g,p,0,'remove');assert.ok(g.keep.units[0]);
  mount(g,friend);use(g,p,0,'remove');
  assert.equal(g.keep.units[0],null);assert.equal(p.points,575);
});

test('Mounted defenses share reserves, take damage and unseat survivors when lost',()=>{
  const {g,p,friend}=setup();
  stand(p,0);use(g,p,0,'comet');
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
  stand(p,2);p.points=850;use(g,p,2,'sentry');
  mount(g,p);assert.equal(p.post,null);
  const foe=enemy(2,16),below=enemy(2),witch=enemy(2,12);
  below.floor=0;witch.kind='wretch';
  g.foes=[below,witch,foe];g.phase='wave';g.wave=1;
  tickKeep(g);assert.ok(foe.hp<2000);
  assert.equal(below.hp,2000);assert.equal(witch.hp,2000);
  assert.equal(g.banks[2].left,119);
  assert.equal(keepTarget(g,foe,p,28).index,2);
  assert.equal(keepTarget(g,foe,p,1),null);
  assert.equal(keepTarget(g,{...foe,order:3},p,28),null);
  const prev=foe.hp;g.age=.11;tickKeep(g);assert.equal(foe.hp,prev);
  g.age=.32;tickKeep(g);assert.ok(foe.hp<prev);
});

test('Wire hurts and slows across the span, while fences hold a pack until breached',()=>{
  const {g,p}=setup();
  p.points=350;
  stand(p,8);use(g,p,8,'wire');stand(p,9);use(g,p,9,'fence');
  g.phase='wave';g.wave=1;g.age=1;
  const side=enemy(8),front=enemy(9),out=enemy(8,3);
  side.x+=5;
  g.foes=[side,front,out];tickKeep(g);
  assert.ok(side.hp<2000&&side.slowUntil>g.age);
  assert.ok(front.blockedUntil>g.age);assert.equal(front.hp,2000);
  assert.equal(out.hp,2000);assert.equal(out.slowUntil,undefined);
  for(let i=0;i<18;i++){g.age++;tickKeep(g)}
  assert.equal(g.keep.units[8],null);assert.equal(g.keep.units[9],null);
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
  assert.equal(keepState(g).eta,12);assert.equal(keepState(g).weapon,'Ranger');
  g.age=24;tickKeep(g);p.inventory.ranger={id:'ranger'};
  use(g,p,25,'collect');assert.equal(p.bag.rocket,1);assert.equal(p.loadout[2].id,'rocket');
});

test('Room frames carry builds and timed deliveries without exposing mutable station state',()=>{
  const {g,p}=setup();
  const frame=i=>JSON.parse(JSON.stringify({...g.state(),frame:i,round:1}));
  stand(p,3);
  const base=frame(1);
  use(g,p,3,'sentry');stand(p,24);use(g,p,24,'order');
  const next=frame(2),delta=directFrame(base,next);
  assert.equal(delta.type,'delta');
  const remote=restoreFrame(base,delta);
  assert.deepEqual(remote.keep,next.keep);
  assert.deepEqual(Object.keys(remote.keep.units[3]).sort(),['hp','kind','max']);
  assert.equal(base.keep.units[3],null);
  g.paused=true;g.step();assert.equal(g.age,0);
  g.paused=false;
  for(let i=0;i<480;i++)g.step();
  assert.equal(g.state().keep.drop,true);assert.equal(remote.keep.drop,false);
  assert.equal(g.state().banks[3][0],120);
});
