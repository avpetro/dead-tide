// Manual benchmark: node test/profile-horde.mjs after building the game.
// Times input handling, simulation and snapshot creation on this machine.
// Excludes rendering, transport, packet assembly, and startup. Compare the
// same workload across builds on the same idle machine and Node version.
import {createHash} from 'node:crypto';
import {Match,apply} from '../server/simulation.mjs';

const maps=['ashfield','pier','town','blackwater','vesper','evergreen','eden','aquarium','mesa','abbey'];
const ramp=300;
const ms=value=>value.toFixed(3);
function describe(times){
  const sorted=times.toSorted((a,b)=>a-b);
  const at=q=>ms(sorted[Math.floor(q*sorted.length)]);
  return {ticks:sorted.length,mean:ms(sorted.reduce((sum,t)=>sum+t,0)/sorted.length),p50:at(.5),p95:at(.95),p99:at(.99)};
}
function profile(id,seed,count){
  const game=new Match('TESTME',false,id,false,4);
  game.dedicated=true;
  Object.assign(game.options,{seed,difficulty:'nightmare'});
  for(let n=1;n<=4;n++)game.add(n,'Player '+n,'repair');
  game.begin(1);game.wave=7;game.timer=0;game.step();
  const players=[...game.players.values()];
  const times=[],signature=createHash('sha256');
  let rand=seed,enemies=0;
  const original=Math.random;
  try{
    // Seed gameplay randomness only inside this synchronous offline run.
    Math.random=()=>((rand=1664525*rand+1013904223>>>0)/4294967296);
    for(let i=1;i<=count+ramp;i++){
      const start=performance.now();
      players.forEach((p,j)=>{
        const yaw=(j%2===0?1:-1)*(i*.018+j*1.49);
        p.grace=100; // prevent early wipes from changing the sample length
        apply(game,p,{type:'input',seq:i,yaw,pitch:.018,f:1,r:i%260>215?.45:0,
          jump:i%140===j*11,sprint:i%90<30,fire:i%260>100&&i%260<200,load:i%260===209});
      });
      // Accelerate only the unmeasured lead-in to reach a full wave.
      if(i<275&&i%7===0)game.next=0;
      game.step();
      const s=game.state();
      if(i>ramp){times.push(performance.now()-start);enemies+=game.foes.length}
      if(i%75===0)signature.update(JSON.stringify([s.players,s.enemies,s.wave,s.ruins]));
    }
  }finally{Math.random=original}
  return {times,averageHorde:enemies/count,digest:signature.digest('hex').slice(0,15)};
}

profile('ashfield',6666,200); // warm up the runtime
const all=[],rows=[];
for(const map of maps){
  const {times,averageHorde,digest}=profile(map,52023,1200);
  all.push(...times);
  rows.push({map,...describe(times),averageHorde,digest});
}
console.log('Four players in Nightmare wave eight. Durations in milliseconds.');
console.table([...rows,{map:'all',...describe(all)}]);
