// Run after npm run build. Measure Blackpine's simulation and the shared
// multiplayer packet, excluding rendering and network latency.
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
import {Match,apply,directFrame,DT} from '../server/simulation.mjs';
import {compactPacket,roomSnapshot} from '../src/tide/wire.js';

const modules=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const hook=registerHooks({
  resolve(id,ctx,next){return Object.hasOwn(modules,id)?{url:'game:'+id,shortCircuit:true}:next(id,ctx)},
  load(url,ctx,next){return url.startsWith('game:')?{shortCircuit:true,format:'module',source:modules[url.slice(5)]}:next(url,ctx)}
});
const {keepSites}=await import('tide/keep-sites.js');
hook.deregister();

for(const amount of [500,1000,1500]){
  const g=new Match('FOREST',false,'fortress',false,4);
  g.dedicated=true;g.configure({swarm:{amount,density:amount}});g.options.seed=52023;
  const players=Array.from({length:4},(_,i)=>g.add('p'+i,'Player '+i));
  const p=players[0];g.begin(p.id);
  const home={x:p.x,z:p.z,floor:p.floor};
  p.points=10000;
  for(const site of keepSites().filter(q=>q.type==='roof'&&q.index%2===0)){
    Object.assign(p,{x:site.x,z:site.z,floor:site.floor});
    apply(g,p,{type:'interact',choice:'keep:'+site.index+':sentry'});
  }
  Object.assign(p,home);
  assert.equal(g.keep.units.filter(q=>q?.kind==='sentry').length,4);
  g.wave=6;g.startWave(4);g.next=0;
  const delay=[],bursts=new Map();
  let base,bytes=0,spawnMs,slowBase,slowBytes=0;
  const backlog=[];
  for(let frame=1;frame<=18/DT;frame++){
    g.core.hp=1000;
    for(const q of players)q.grace=100;
    const t=performance.now();
    g.step();
    const s=g.state(true);
    s.dedicated=true;s.round=1;s.frame=frame;
    const world=roomSnapshot(s,s.enemies);
    const packet=compactPacket(directFrame(base,world,200,true),base,world);
    const ms=performance.now()-t;
    if(frame===1){
      assert.equal(s.enemies.length,amount);
      assert.equal(g.left,0);
      spawnMs=+ms.toFixed(2);
    }
    // Measure the bandwidth option outside the timed default path. It
    // sends once every four simulation ticks, including intervening events.
    if(!slowBase||frame-slowBase.frame>=4){
      const slow=directFrame(slowBase,world,200,true);
      const payload=compactPacket({...slow,events:backlog.concat(s.events)},slowBase,world);
      if(frame*DT>=2&&frame*DT<=9)slowBytes+=Buffer.byteLength(payload);
      slowBase=world;backlog.length=0;
    }else backlog.push(...s.events);
    base=world;
    // The four posts have continuous line of sight across the forest
    // approach. After nine seconds, the front ranks pass under the roof.
    if(frame*DT<2||frame*DT>9)continue;
    delay.push(ms);bytes+=Buffer.byteLength(packet);
    for(const e of s.events)if(e.type==='assist')bursts.set(e.post,(bursts.get(e.post)||0)+1);
  }
  assert.equal(bursts.size,4);
  assert.ok([...bursts.values()].every(count=>count>=22));
  delay.sort((a,b)=>a-b);
  console.log({amount,spawnMs,remaining:g.foes.length,bursts:Object.fromEntries(bursts),
    meanMs:+(delay.reduce((a,b)=>a+b)/delay.length).toFixed(2),p95Ms:+delay[Math.floor(.95*delay.length)].toFixed(2),
    late:delay.filter(ms=>ms>DT*1000).length,ticks:delay.length,bytesPerPeerPerTick:Math.round(bytes/delay.length),
    lowDataBytesPerTick:Math.round(slowBytes/delay.length)});
}
