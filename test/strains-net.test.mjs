import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {Match,apply,encodeHorde,decodeHorde,directFrame} from '../server/simulation.mjs';

// Exercise the actual server against the shipped client rather than a second
// import of the server codec. This catches incomplete single-file rebuilds.
const modules=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const hook=registerHooks({
  resolve(id,ctx,next){return Object.hasOwn(modules,id)?{url:'game:'+id,shortCircuit:true}:next(id,ctx)},
  load(url,ctx,next){return url.startsWith('game:')?{shortCircuit:true,format:'module',source:modules[url.slice(5)]}:next(url,ctx)}
});
const client=await import('relay');
const {restoreFrame,validInfected,MAX_HORDE}=await import('tide/frames.js');
const {packFrame,unpackFrame,packInput,unpackInput}=await import('tide/wire.js');
const {remotePose}=await import('tide/remote-motion.js');
hook.deregister();
const travel=m=>JSON.parse(JSON.stringify(m));
const foe=(id,kind,extra={})=>({id,kind,x:1,z:2,floor:0,yaw:0,speed:3,hurt:0,attack:0,gait:.41,...extra});
const boss=strain=>foe(5,'warden',{hp:3333,max:6000,charge:.52,strain,duck:strain?11:undefined});
const roster=[
  foe(1,'wretch',{act:'roam',wind:0}),
  foe(2,'blister',{act:'prime',wind:.74}),
  foe(3,'reel',{act:'cast',wind:.81,prey:'A1B2C3',aimRange:13.2}),
  foe(4,'skitter',{act:'crouch',wind:.27,prey:0,aimRange:7}),
  boss('maw'),foe(6,'walker'),foe(7,'brute',{climb:.9}),
  foe(8,'canker',{act:'spit',wind:.65,prey:'A1B2C3',aimRange:22}),
  foe(9,'canker',{bloom:true,act:'spit',wind:.77,aimRange:31})
];

test('each boss strain and special attack survives both codecs with every effect combination',()=>{
  for(const strain of ['breaker','brood','maw',undefined])for(let flags=0;flags<4;flags++){
    const all=roster.map(q=>({...(q.id===5?boss(strain):q),...(flags&1?{burning:true}:{}),...(flags&2?{chilled:true}:{})}));
    const rows=travel(encodeHorde(all));
    assert.equal(rows[5].length,flags?12:11);
    assert.equal(rows[4].length,flags||strain?16:15);
    assert.ok(rows.every(a=>a.length<=16));
    assert.deepEqual(travel(client.encodeHorde(all)),rows);
    assert.deepEqual(travel(client.decodeHorde(rows)),travel(all));
    assert.deepEqual(travel(decodeHorde(rows)),travel(all));
    assert.ok(client.decodeHorde(rows).every(validInfected));
  }
});

test('compressed horde deltas preserve and release victims across a reordered squad update',()=>{
  const state=(frame,actors)=>travel({type:'state',round:2,phase:'wave',frame,players:[{id:'A1B2C3'}],
    enemies:encodeHorde(actors),events:[{type:'horror',act:actors[0].act,id:actors[0].id}]});
  const send=(last,next)=>{
    const delta=directFrame(last,next);
    assert.equal(delta.type,'delta');
    assert.ok(delta.rows.every(row=>row[0]<0),'unchanged tuple widths preserve delta encoding');
    const world=restoreFrame(last,unpackFrame(travel(packFrame(delta))));
    assert.deepEqual(world,next);
    return world;
  };
  const a=state(1,roster);
  const attached=[foe(4,'skitter',{act:'pin',prey:0,wind:1}),foe(3,'reel',{act:'pull',prey:'A1B2C3',wind:1}),
    {...boss('maw'),charge:.9},foe(1,'wretch',{act:'rage'})];
  const b=send(a,state(2,attached));
  assert.deepEqual(travel(client.decodeHorde(b.enemies)),attached);
  const free=[foe(4,'skitter',{act:'rest'}),foe(3,'reel'),{...boss('maw'),charge:0,rest:.5}];
  const c=send(b,state(3,free));
  assert.deepEqual(travel(client.decodeHorde(c.enemies)),free);
  assert.deepEqual(travel(client.decodeHorde(a.enemies)),roster,'baseline must stay immutable');
});

test('a full overlapping swarm survives both codecs and the delta guard rejects an extra row',()=>{
  assert.equal(MAX_HORDE,1725);
  const mob=Array.from({length:MAX_HORDE},(_,i)=>foe(i+1,'walker',{x:i%64-32}));
  const state=(frame,actors)=>travel({type:'state',map:'fortress',round:1,phase:'wave',frame,players:[],
    enemies:encodeHorde(actors),events:[]});
  const prev=state(1,mob);
  const next=state(2,mob.map(q=>({...q,z:q.z+.125})));
  const delta=unpackFrame(travel(packFrame(directFrame(prev,next))));
  assert.equal(delta.type,'delta');
  assert.deepEqual(restoreFrame(prev,delta),next);
  assert.deepEqual(travel(client.decodeHorde(prev.enemies)),mob);
  assert.deepEqual(travel(decodeHorde(prev.enemies)),mob);
  const extra=encodeHorde([foe(MAX_HORDE+1,'walker')]);
  assert.equal(client.decodeHorde([...prev.enemies,...extra]),null);
  assert.equal(decodeHorde([...prev.enemies,...extra]),null);
  assert.equal(restoreFrame(null,{...prev,enemies:[...prev.enemies,...extra]}),null);
  assert.equal(restoreFrame(prev,{...delta,rows:[...delta.rows,...extra]}),null);
});

test('guest validation rejects bad strain data, prey and non-finite windups',()=>{
  for(const bad of [{kind:'ghost'},{strain:'maw'},{act:{}},{act:'leap'},{wind:Infinity},{wind:-1},
    {wind:1.4},{prey:[]},{aimRange:-3},{x:NaN}]){
    assert.equal(validInfected({...roster[2],...bad}),false);
  }
  assert.equal(validInfected(boss('wrong')),false);
  const [invalid]=encodeHorde([boss('maw')]);
  invalid[15]=16;
  assert.equal(client.decodeHorde([invalid])[0],null);
});

test('a leap and its pin do not coast beyond the server impact when packets stall',()=>{
  const actor={root:{position:{x:0,y:0,z:0}},dead:0};
  const arena={fixed:[],bars:[]};
  const show=(act,x,age)=>remotePose(actor,foe(4,'skitter',{x,act}),{age,bars:[]},.01,arena);
  show('crouch',0,0);
  show('leap',.2,.025);
  for(let i=0;i<20;i++)show('leap',.2,.025);
  assert.ok(actor.root.position.x<=.2);
  show('pin',.4,.05);
  for(let i=0;i<30;i++)show('pin',.4,.05);
  assert.ok(actor.root.position.x<=.4);
});

for(const [kind,click] of [['reel',false],['skitter',false],['skitter',true]])test(kind+' replicates struggle progress and releases a lone guest after repeated '+(click?'clicks':'jump commands'),()=>{
  const game=new Match('PLAY01',false,'ashfield',false,4);
  game.dedicated=true;
  const p=game.add('S1','North');
  game.begin(p.id);game.timer=0;game.step();
  game.left=0;p.grace=0;
  const attacker=foe(++game.uid,kind,{x:p.x,z:p.z+6,floor:p.floor,hp:200,max:200,cool:0,repath:0,pace:4,focus:p.id});
  game.foes=[attacker];
  let base,held=0,taps=0;
  const count=kind==='reel'?5:6;
  const actions=new Set;
  for(let frame=1;frame<=100;frame++){
    const jump=!!held&&frame%5===0;
    if(jump)taps++;
    const input={type:'input',seq:frame,seen:frame-1,round:1,jump:jump&&!click,fire:click&&jump,tap:click&&jump};
    apply(game,p,unpackInput(travel(packInput(input))));
    game.step();
    const s=game.state();
    const next=travel({...s,enemies:encodeHorde(s.enemies),round:1,frame});
    const msg=unpackFrame(travel(packFrame(directFrame(base,next,200))));
    base=restoreFrame(base,msg);
    assert.deepEqual(base,next);
    const [e]=client.decodeHorde(base.enemies);
    assert.ok(validInfected(e));
    assert.deepEqual(travel(e),travel(s.enemies[0]));
    actions.add(e.act);
    held=base.players[0].held;
    if(held){
      assert.equal(held,e.id);
      assert.equal(e.prey,p.id);
    }
    if(held){
      const me=base.players[0];
      assert.equal(me.pinned,kind==='skitter');
      assert.equal(me.escape,taps);assert.equal(me.escapeMax,count);
    }
    if(jump&&taps<count)assert.ok(held);
    if(jump&&taps===count){
      assert.equal(held,0);
      assert.equal(base.players[0].y,0);
      assert.equal(e.prey,undefined);
      break;
    }
  }
  assert.equal(taps,count);
  assert.deepEqual([...actions],kind==='reel'?['cast','pull','rest']:['crouch','leap','pin','rest']);
});

test('Blister splatter on an exposed guest follows the host timer through packed frames and clears',()=>{
  const g=new Match('PLAY01',false,'ashfield',false,4);
  g.dedicated=true;
  const host=g.add('S1','North'),guest=g.add('S2','South');
  g.begin(host.id);g.timer=0;g.step();g.next=999;
  Object.assign(host,{x:9,z:20,grace:0});
  Object.assign(guest,{x:9,z:8,grace:0});
  const e=foe(++g.uid,'blister',{x:9,z:0,hp:180,max:180,pace:4,repath:0,cool:0});
  g.foes=[e];
  let base;
  function send(frame){
    const s=g.state(),next=travel({...s,enemies:encodeHorde(s.enemies),round:1,frame});
    base=restoreFrame(base,unpackFrame(travel(packFrame(directFrame(base,next)))));
    assert.deepEqual(base,next);
    return base.players.find(p=>p.id===guest.id);
  }
  send(1);g.damage(host,e,250);
  const hit=send(2);
  assert.ok(hit.hp<100&&hit.splatter>1.5&&hit.splatter<2.5);
  assert.equal(base.players[0].splatter,0);
  assert.equal(host.hp,100);
  for(let n=0;n<100;n++)g.step();
  assert.equal(send(3).splatter,0);
});
