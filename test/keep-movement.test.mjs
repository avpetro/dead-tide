import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

const hooks=registerHooks({
  resolve(id,ctx,next){
    return id.startsWith('tide/')?{url:new URL('../src/'+id,import.meta.url).href,shortCircuit:true}:next(id,ctx);
  }
});
const {arenaFor,move,solids,storey,DT,R}=await import('tide/shared.js');
hooks.deregister();

for(const [map,dir] of [['fortress',1],['town',-1]]){
  const arena=arenaFor(map),walls=solids(arena),s=arena.houses.find(h=>h.stair.dir===dir).stair;
  test(arena.name+' sprint jumps descend through the opening without passing through the gallery',()=>{
    const low=dir>0?s.z0:s.z1,len=s.z1-s.z0;
    const yaw=dir>0?0:Math.PI;
    for(const mobility of [0,3])for(const distance of [1.25,len/2,len-.25,len+.22]){
      const p={x:(s.x0+s.x1)/2,z:low+dir*distance,floor:Math.min(storey,storey*distance/len),
        y:0,vx:0,vy:0,vz:-dir*(mobility?9.3125:7.45),hp:100,mobility};
      let landed=false;
      for(let i=0;i<3/DT;i++){
        const y=p.floor+p.y,z=p.z;
        move(p,{yaw,f:1,r:0,sprint:true,jump:i===0},walls);
        const feet=p.floor+p.y,at=(p.z-low)*dir;
        if(at<R-1e-5)assert.ok(feet+1.82<=storey-.18,'head in slab at '+[p.x,feet,p.z]);
        assert.ok(Math.abs(feet-y)<.4,'no vertical snap');
        assert.ok((p.z-z)*dir<=.00001,'no push back up the steps');
        if(at<-.65&&!feet){landed=true;break}
      }
      assert.ok(landed,'can reach ground floor after jumping from '+distance);
    }
  });
}
