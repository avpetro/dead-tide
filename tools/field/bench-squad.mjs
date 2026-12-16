// Run after npm run build. Keep the squad alive to measure sustained
// arrivals, bot decisions, field construction and a single 10 Hz feed.
import {county,join,tick,prepareCountyFrame,countyPacket} from '../../server/simulation.mjs';
import assert from 'node:assert/strict';

for(const mode of ['county','rail','spans'])for(const density of [500,1000]){
  const g=county({mode,density,total:5000}),main=join(g,'Test',false,5),times=[];
  for(let i=0;i<4;i++)join(g,'Ally',true,5);
  for(const p of g.players)p.shield=99;
  let peak=0;
  for(let i=0;i<331;i++){
    const t=performance.now();
    tick(g);
    if(i%2===0)countyPacket(g,main,prepareCountyFrame(g));
    const elapsed=performance.now()-t;
    peak=Math.max(peak,g.foes.length);
    if(i>=31)times.push(elapsed);
  }
  assert.equal(peak,density);
  const meanMs=+(times.reduce((a,b)=>a+b)/times.length).toFixed(1);
  const p95Ms=+times.sort((a,b)=>a-b)[Math.ceil(times.length*.95)-1].toFixed(1);
  const sentries=g.works.filter(o=>o.kind==='sentry').length;
  console.log({mode,density,peak,meanMs,p95Ms,sentries,kills:g.kills});
}
