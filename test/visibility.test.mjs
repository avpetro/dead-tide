import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

const hooks=registerHooks({
  resolve(id,ctx,next){
    return id.startsWith('tide/')?{url:new URL('../src/'+id,import.meta.url).href,shortCircuit:true}:next(id,ctx);
  }
});
const {arenas,layer,slide,solids,clear,storey}=await import('tide/shared.js');
const {buildGraph}=await import('tide/paths.js');
hooks.deregister();

// A copy of the original ordered layers has no broad-phase cache. Use it
// as the full-scan reference on the same generated walls and floor rules.
test('banded horde movement and sight tests agree with full sweeps on every district',()=>{
  let seed=177;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(const a of Object.values(arenas)){
    const indexed=solids(a),full=Object.assign(indexed.slice(),indexed);
    for(const key of ['ground','upper','below'])full[key]=indexed[key].slice();
    for(let i=0;i<400;i++){
      const h=a.houses[i%a.houses.length];
      const floor=i%3===0?storey:i%3===1&&a.ramps.length?-4:0;
      const p={floor,x:floor>0?h.x:0,z:floor>0?h.z:0};
      const walls=layer(p,indexed);
      const b=walls[Math.floor(rand()*walls.length)];
      // Enter along faces, overlap corners and hit exact band boundaries.
      p.x=b.x0+rand()*(b.x1-b.x0+2)-1;
      p.z=b.z0+rand()*(b.z1-b.z0+2)-1;
      if(i%4===0)p.x=Math.round(p.x/2)*2;
      if(i%4===1)p.z=Math.round(p.z/2)*2;
      const dx=(rand()-.5)*(i%3?3:9),dz=(rand()-.5)*(i%3?3:9);
      const q={x:p.x+dx,z:p.z+dz},r=[0,.31,.36,1,1.1][i%5];
      assert.equal(clear(p,q,r,indexed),clear(p,q,r,full),a.id+' sight '+i);
      const expected={...p};
      slide(expected,dx,dz,r,full);slide(p,dx,dz,r,indexed);
      assert.deepEqual(p,expected,a.id+' sweep '+i);
    }
  }
});

test('a wall hint from the previous position cannot block a newly clear route',()=>{
  const fixed=[
    {x0:2,x1:2.5,z0:1,z1:6},
    {x0:4,x1:4.5,z0:0,z1:4},
    {x0:6,x1:6.5,z0:4,z1:7}
  ];
  const build=()=>buildGraph({fixed,houses:[],ramps:[]}).planes.ground;
  const warm=build(),a={x:0,z:3};
  for(let i=0;i<64;i++){
    const b={x:7.25,z:.1+i*.12};
    const fresh=build();
    assert.equal(warm.distance(a,b),fresh.distance(a,b));
    assert.deepEqual(warm.next(a,b),fresh.next(a,b));
  }
});
