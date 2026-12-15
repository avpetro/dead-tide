import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {setTimeout as sleep} from 'node:timers/promises';
import * as server from '../server/simulation.mjs';

const modules=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const hook=registerHooks({
  resolve(k,ctx,next){return Object.hasOwn(modules,k)?{url:'county:'+k,shortCircuit:true}:next(k,ctx)},
  load(k,ctx,next){return k.startsWith('county:')?{source:modules[k.slice(7)],format:'module',shortCircuit:true}:next(k,ctx)}
});
const {county,join,tick,idle,movePerson,action,interact,unpackCounty,cleanInput}=await import('tide/county-sim.js');
const {places,ground,blocked,stairs,water,caches,distance,bridges,river}=await import('tide/county-land.js');
hook.deregister();
const input=(g,p,i)=>tick(g,{[p.id]:{...idle,...i}});
const stand=(p,a)=>Object.assign(p,{x:a.x,z:a.z,y:a.y??ground(a.x,a.z)});

test('all five starts are walkable, all caches reachable and the bridges cross the river',()=>{
  assert.equal(places.length,5);
  for(const [i,s] of places.entries()){
    const g=county(),p=join(g,'Test',false,i);
    assert.ok(!blocked(p.x,p.y,p.z)&&!water(p.x,p.z));
    stand(p,s);interact(g,p);assert.equal(g.sites[i].level,1);
    for(const c of caches){
      assert.ok(!blocked(c.x,ground(c.x,c.z),c.z)&&!water(c.x,c.z),JSON.stringify(c));
    }
  }
  for(const z of bridges)assert.ok(!water(river(z),z));
  assert.ok(water(river(1600),1600));
});

test('continuous climb, roof traversal and descent on every route',()=>{
  const g=county(),p=join(g,'a');
  for(const stair of stairs){
    const start=stair.points[0],end=stair.points.at(-1);
    stand(p,start);assert.equal(action(g,p)?.type,'up',stair.label);
    interact(g,p);
    for(let i=0;i<165&&p.climb;i++)movePerson(g,p,idle);
    movePerson(g,p,idle);
    assert.equal(p.y,end.y,stair.label);
    assert.equal(action(g,p)?.type,'down',stair.label);
    interact(g,p);for(let i=0;i<165&&p.climb;i++)movePerson(g,p,idle);
    assert.equal(p.y,start.y);assert.ok(distance(p,start)<.01);
  }
  stand(p,{x:814,y:32,z:864});
  for(let i=0;i<435;i++)movePerson(g,p,{...idle,r:1});
  assert.ok(p.x>925&&p.y===32);
});

test('drive or fly every vehicle, take bots along, land before exiting, conserve supplies',()=>{
  for(let j=0;j<county().vehicles.length;j++){
    const g=county(),p=join(g,'Hunter'),bot=join(g,'B',true),v=g.vehicles[j];
    stand(p,v);interact(g,p);assert.equal(p.seat,j,v.kind);
    const start={...v};
    for(let i=0;i<70;i++)input(g,p,{f:1,jump:true});
    assert.ok(distance(start,p)>3,v.kind);assert.equal(bot.seat,j);assert.equal(bot.x,p.x);
    assert.ok(v.fuel<100);
    input(g,p,{service:true});assert.equal(g.stock,6);
    if(['plane','heli'].includes(v.kind)){
      assert.ok(v.y>10);interact(g,p);assert.equal(p.seat,j);
      for(let i=0;i<135;i++)input(g,p,{crouch:true,f:-1});
    }
    if(v.kind==='boat')Object.assign(v,start);
    interact(g,p);assert.equal(p.seat,-1,v.kind);assert.ok(!water(p.x,p.z));
  }
});

test('supply caches, upgrading, recruiting and the five-shelter goal survive a solo save',()=>{
  const g=county(),p=join(g,'a');
  stand(p,places[0]);interact(g,p);interact(g,p);
  assert.equal(g.sites[0].level,2);assert.equal(g.stock,0);
  stand(p,caches[0]);interact(g,p);interact(g,p);assert.equal(g.stock,4);
  stand(p,places[0]);input(g,p,{recruit:true});assert.equal(g.players.length,2);
  g.stock=50;
  for(const s of places){stand(p,s);interact(g,p)}
  assert.ok(g.victory);assert.equal(g.sites[0].level,3);
  const saved=JSON.parse(JSON.stringify(g));
  tick(g);tick(saved);assert.deepEqual(JSON.parse(JSON.stringify(g)),JSON.parse(JSON.stringify(saved)));
});

test('the first herd routes around the barn and can overrun the courtyard',()=>{
  const g=county({density:100,total:500}),p=join(g,'defender');
  stand(p,places[0]);interact(g,p);
  for(let i=0;i<1900&&g.sites[0].hp;i++)input(g,p,{});
  assert.equal(g.sites[0].level,0);
  assert.ok(g.foes.some(e=>distance(e,places[0])<2));
});

test('offline and Worker worlds agree at 1500 active infected and preserve counts across sectors',()=>{
  const sim=api=>{
    const g=api.county({total:50000,density:1500}),p=api.join(g,'Scout');
    for(let i=0;i<20;i++)api.tick(g);
    assert.equal(g.foes.length,1500);
    const packet=server.countyPacket(g,p),decoded=unpackCounty(packet);
    assert.equal(decoded.foes.length,1500);assert.ok(packet.byteLength<32000);
    assert.ok(distance(decoded.foes[0],g.foes[0])<.04);
    stand(p,places[2]);for(let i=0;i<8;i++)api.tick(g);
    assert.ok(g.foes.every(e=>distance(e,p)<300));
    assert.equal(g.total,g.kills+g.foes.length+g.herds.reduce((a,b)=>a+b.n,0));
    return server.countyPacket(g,p);
  };
  assert.deepEqual(sim(server),sim({county,tick,join}));
  const i=cleanInput({f:200,fire:'yes',pitch:Infinity,x:100,y:12});
  assert.equal(i.f,1);assert.equal(i.fire,false);assert.equal(i.pitch,0);assert.equal(i.x,undefined);
});

test('county public directory, two humans, shared claims and last-player cleanup',async t=>{
  const origin='http://127.0.0.1:8787';
  const list=async()=> (await (await fetch(origin+'/games?county=1')).json()).rooms;
  function client(q){
    const ws=new WebSocket(origin.replace('http:','ws:')+'/live?mode=county&'+q,{headers:{Origin:origin}});
    const c={ws};ws.binaryType='arraybuffer';
    ws.onmessage=e=>{if(typeof e.data==='string')c.id=JSON.parse(e.data).id;else c.g=unpackCounty(e.data)};
    t.after(()=>ws.close());return c;
  }
  async function until(check){
    for(let i=0;i<120;i++){const val=await check();if(val)return val;await sleep(50)}
    assert.fail('county room timed out');
  }
  const host=client('name=Hilltop&bots=1');
  const room=await until(async()=>(await list()).find(s=>s.names.includes('Hilltop')));
  const guest=client('code='+room.code+'&name=Lake');
  await until(()=>host.g?.players.length===3&&guest.g?.players.length===3);
  assert.notEqual(guest.id,host.id);
  for(let i=0;i<55;i++){host.ws.send(JSON.stringify({seq:i+1,f:1}));await sleep(50)}
  host.ws.send(JSON.stringify({seq:56,use:true}));
  await until(()=>guest.g?.sites[0].level===1);
  host.ws.close();await until(()=>guest.g?.players.length===2);
  guest.ws.close();await until(async()=>!(await list()).some(s=>s.code===room.code));
});

test('shared rides have one driver, passengers can leave and a human inherits the wheel',()=>{
  const g=county(),a=join(g,'Ash'),b=join(g,'Lee'),v=g.vehicles[0];
  stand(a,v);stand(b,v);interact(g,a);interact(g,b);
  assert.equal(v.driver,a.id);assert.equal(a.seat,b.seat);
  tick(g,{[a.id]:{...idle,f:1},[b.id]:{...idle,f:-1}});
  assert.ok(v.speed>0);assert.equal(a.x,b.x);assert.equal(a.z,b.z);
  interact(g,a);assert.equal(a.seat,-1);assert.equal(v.driver,b.id);
  interact(g,b);assert.equal(v.driver,0);assert.equal(b.seat,-1);
});

test('shelter customization changes recovery and field service without losing upgrades',()=>{
  const g=county(),p=join(g,'Rae'),site=g.sites[0],truck=g.vehicles[0];
  stand(p,site);interact(g,p);interact(g,p);
  p.hp=50;truck.fuel=12;truck.hp=45;
  input(g,p,{role:true});assert.equal(site.role,1);assert.ok(p.hp>50);
  input(g,p,{role:true});assert.equal(site.role,2);assert.ok(truck.fuel>12&&truck.hp>45);
  input(g,p,{role:true});assert.equal(site.role,3);assert.equal(site.level,2);
});

test('distress calls expire, recur, and let the squad rescue one survivor per call',()=>{
  const g=county(),p=join(g,'Ash');
  g.time=65;tick(g);assert.ok(g.rescue);
  g.time=g.rescue.until;tick(g);assert.equal(g.rescue,null);
  g.time=g.nextCall;tick(g);stand(p,g.rescue);
  const before=g.stock;
  assert.equal(action(g,p).type,'rescue');interact(g,p);
  assert.equal(g.rescue,null);assert.equal(g.stock,before+10);assert.equal(g.players.length,2);
});
