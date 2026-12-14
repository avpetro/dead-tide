import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

const hooks=registerHooks({
  resolve(id,ctx,next){
    return id.startsWith('tide/')?{url:new URL('../src/'+id,import.meta.url).href,shortCircuit:true}:next(id,ctx);
  }
});
const {arenaFor,clear,solids,R}=await import('tide/shared.js');
const {keepSites}=await import('tide/keep-sites.js');
hooks.deregister();

test('Blackpine river has four dry crossings, passable water and dry field sites',()=>{
  const arena=arenaFor('fortress'),solid=solids(arena);
  const strips=arena.strips.filter(s=>s.detail!=='grass');
  const at=(x,z)=>strips.filter(b=>x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1).map(b=>b.detail);
  assert.equal(strips.filter(b=>b.detail==='boardwalk').length,4);
  const area=strips.reduce((sum,b)=>sum+b.w*b.d,0);
  assert.ok(Math.abs(area-4*(24.5**2-16.55**2))<1e-6);
  for(const {dx,dz} of arena.bars){
    const side=(d,t)=>({x:d*dx+t*dz,z:d*dz+t*dx,floor:0});
    for(const t of [0,-2,2,-2.2,2.2,-12,12,-16,16]){
      for(const d of [16.56,20,24.49]){
        const {x,z}=side(d,t);
        assert.deepEqual(at(x,z),[Math.abs(t)<2.1?'boardwalk':'water']);
      }
      assert.ok(clear(side(16.55,t),side(24.5,t),R,solid));
    }
  }
  for(const {type,x,z} of keepSites())if(type==='field')assert.deepEqual(at(x,z),[]);
});
