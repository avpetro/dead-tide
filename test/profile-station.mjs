// Run with node test/profile-station.mjs after rebuilding the server.
// Add --fortified to deploy two drones and upgrade all defenses first.
// Add --endurance for a full wave 52, using simulated kills to cycle the cap.
// Time input, simulation and a shared dedicated-room packet at 40 Hz.
// Excludes rendering, network latency, startup and client decoding.
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {Match,apply,encodeHorde,directFrame,DT} from '../server/simulation.mjs';
import {packFrame,roomSnapshot} from '../src/tide/wire.js';

function stats(values){
  const sorted=values.toSorted((a,b)=>a-b);
  const at=q=>+sorted[Math.floor(q*sorted.length)].toFixed(3);
  return {mean:+(sorted.reduce((s,n)=>s+n,0)/sorted.length).toFixed(3),p95:at(.95),p99:at(.99),peak:+sorted.at(-1).toFixed(3)};
}
const game=new Match('BLACKP',false,'fortress',false,4);
game.dedicated=true;
const impossible=process.argv.includes('--impossible');
Object.assign(game.options,{seed:52023,difficulty:impossible?'impossible':'nightmare'});
for(let i=0;i<4;i++)game.add('player'+i,'Player '+i,'repair');
const endurance=process.argv.includes('--endurance');
game.begin('player0');game.wave=endurance?51:23;game.timer=0;game.step();
const players=[...game.players.values()];
const fortified=endurance||process.argv.includes('--fortified');
if(fortified){
  // Use the release's actual locations and submit ordinary purchase actions.
  const modules=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
  const hook=registerHooks({
    resolve(id,ctx,next){return Object.hasOwn(modules,id)?{url:'game:'+id,shortCircuit:true}:next(id,ctx)},
    load(url,ctx,next){return url.startsWith('game:')?{shortCircuit:true,format:'module',source:modules[url.slice(5)]}:next(url,ctx)}
  });
  const {keepSites}=await import('tide/keep-sites.js');
  hook.deregister();
  const builder=players[0];
  builder.points=1000000;
  for(const q of keepSites()){
    const id=q.type==='roof'?'sentry':q.type==='field'?(q.index%2?'wire':'fence'):null;
    const choices=id?[id,...Array.from({length:q.type==='field'?4:2},(_,i)=>'upgrade'+(i+1)+'-'+id)]:q.type==='helipad'?['patrol1','frost2']:[];
    if(!choices.length)continue;
    Object.assign(builder,{x:q.x,z:q.z,floor:q.floor});
    for(const option of choices)apply(game,builder,{type:'interact',choice:'keep:'+q.index+':'+option});
  }
  if(game.keep.units.filter((q,i)=>q?.level===(i<8?2:4)).length!==24||game.keep.drones.length!==2)throw Error('Incomplete defenses');
  for(const p of players.slice(0,2))Object.assign(p,{floor:builder.floor,x:p.slot?2:-2,z:2});
}
const delay=[],packets=[],bytes=[],warmup=fortified?500:1000;
let peak=0,fullAt=0,live=0,swimmers=0,base;
// A full horde pauses arrivals for 1.45s. If every post falls, our
// simulated squad removes just one enemy per cycle (up to 70 ticks).
// Budget for that worst case and detect a genuine stall independently.
const limit=endurance?game.total*80+4000:fortified?6400:4000;
let lastProgress=0,previousRemaining=game.total;
for(let frame=1;frame<=limit;frame++){
  // Prevent a wipe from shortening the sample. Rotate through the crowd
  // after warm-up to keep later approaches moving at close to capacity.
  game.core.hp=1000;
  if(!fortified&&frame>warmup&&frame%120===0)game.foes.splice(0,3);
  // Keep a full crowd moving even when all the posts fall. Cycle the
  // oldest attacker, then let the real simulation handle rewards, spawns,
  // defense wear and the break transition. This is a load test only.
  if(endurance&&frame%11===0&&(game.foes.length>=64||!game.left)&&game.foes.length){
    game.damage(players[frame%4],game.foes[0],1e6,false,true);
  }
  const start=performance.now();
  players.forEach((p,i)=>{
    p.grace=100;
    apply(game,p,{type:'input',seq:frame,yaw:frame*.02+i*1.5,pitch:.01,f:1,
      jump:frame%120===i*9,sprint:frame%90<40,fire:frame%230<115,load:frame%230===117});
  });
  game.step();
  const s=game.state();
  s.dedicated=true;s.round=1;s.frame=frame;
  const prepare=performance.now();
  const world=roomSnapshot(s,encodeHorde(s.enemies));
  const packet=JSON.stringify(packFrame(directFrame(base,world,200)));
  const end=performance.now();
  base=world;
  const count=game.foes.length;
  swimmers=Math.max(swimmers,game.foes.reduce((n,e)=>n+(e.swim>.5?1:0),0));
  if(count>peak){peak=count;fullAt=frame*DT}
  if(endurance&&game.phase==='break'&&!count)break;
  if(endurance){
    const remaining=game.left+count;
    if(remaining<previousRemaining){lastProgress=frame;previousRemaining=remaining}
    if(frame-lastProgress>30/DT)throw Error('No progress for 30 seconds with '+remaining+' infected left');
  }
  if(count>64||game.phase!=='wave')throw Error('Invalid pressure sample at tick '+frame);
  if(frame<=warmup)continue;
  delay.push(end-start);packets.push(end-prepare);bytes.push(Buffer.byteLength(packet));live+=count;
}
if(endurance&&(game.phase!=='break'||game.spawned!==game.total))throw Error('Incomplete endurance run');
console.log('Four players, Blackpine '+(impossible?'Impossible':'Nightmare')+' wave '+game.wave+'. Simulation and packet times in ms.');
if(endurance)console.log('Surviving field defenses',game.keep.units.slice(8).filter(Boolean).length,'of 16');
console.log({fortified,spawned:game.spawned,ticks:delay.length,stepMs:1000*DT,peak,firstPeakSeconds:+fullAt.toFixed(3),averageHorde:+(live/delay.length).toFixed(2),
  peakSwimmers:swimmers,overBudget:delay.filter(ms=>ms>1000*DT).length,ms:stats(delay),packetMs:stats(packets),bytesPerGuest:stats(bytes)});
