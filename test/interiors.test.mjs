import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';

const modules=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const hook=registerHooks({
  resolve(id,ctx,next){return Object.hasOwn(modules,id)?{url:'room:'+id,shortCircuit:true}:next(id,ctx)},
  load(url,ctx,next){return url.startsWith('room:')?{shortCircuit:true,format:'module',source:modules[url.slice(5)]}:next(url,ctx)}
});
const {arenas,toBox}=await import('tide/shared.js');
const {interior}=await import('tide/interiors.js');
hook.deregister();

const fixtures=h=>h.pieces.filter(p=>p.kind==='furniture');
const distance=(a,b)=>Math.hypot(Math.max(0,b.x0-a.x1,a.x0-b.x1),Math.max(0,b.z0-a.z1,a.z0-b.z1));

test('bed heads and fitted furniture face into rooms, including mirrored lots',()=>{
  // Observe the actual first transform before any trim or nested props.
  let angle;
  const room=interior({shade(){},at(x,y,z,yaw){angle=yaw}},null,false);
  for(const a of Object.values(arenas))for(const h of a.houses)for(const b of fixtures(h)){
    if(['bed','desk','sofa','wardrobe','piano','kitchen'].includes(b.detail))assert.ok(b.fitted);
    if(!b.fitted)continue;
    const label=h.name+' '+b.detail;
    if(a.id==='ashfield'||a.id==='vesper'||a.id==='evergreen'||['eden','aquarium','mesa','abbey'].includes(a.id)){
      angle=undefined;
      room.furniture(b);
    }else angle=((b.w<b.d?1:0)+b.dir)*Math.PI/2;
    const dx=Math.round(Math.sin(angle)),dz=Math.round(Math.cos(angle));
    const axis=(Math.abs(dx)*b.w+Math.abs(dz)*b.d)*.5;
    const rear={x:b.x-dx*axis,z:b.z-dz*axis};
    const wall=h.pieces.find(p=>p.bottom===b.bottom&&['wall','partition','stairwall'].includes(p.kind)&&
      toBox(rear,p)<.24&&(p.x-rear.x)*dx+(p.z-rear.z)*dz<0);
    assert.ok(wall,label+' needs a wall behind it');
    const width=dx?b.d:b.w;
    for(const i of [-1,1]){
      const corner={x:rear.x+i*dz*width*.49,z:rear.z+i*dx*width*.49};
      assert.ok(toBox(corner,wall)<.24,label+' overhang');
    }
  }
});

test('room props leave clear approaches to stairs, windows, doorways and supplies',()=>{
  for(const a of Object.values(arenas))for(const h of a.houses)for(const b of fixtures(h)){
    const label=h.name+' '+b.detail;
    const landing=b.bottom?h.stair.high:h.stair.low;
    assert.ok(distance(b,h.stair)>.25&&toBox(landing,b)>1,label+' stairwell');
    for(const q of [...a.stations,a.surfaceFind]){
      if(q?.floor===b.bottom)assert.ok(toBox(q,b)>.85,label+' blocks '+(q.id||q.name));
    }
    for(const q of [...h.doors,...h.windows,...h.passages]){
      if(q.floor!==b.bottom)continue;
      assert.ok(toBox(q,b)>1,label+' doorway');
      if(!h.windows.includes(q))continue;
      for(const sidestep of [-1,0,1]){
        const p={x:q.x-q.dx*.84+q.dz*sidestep,z:q.z-q.dz*.84+q.dx*sidestep};
        assert.ok(toBox(p,b)>.38,label+' window landing');
      }
    }
    for(const other of fixtures(h)){
      if(b===other||b.bottom!==other.bottom)continue;
      assert.ok(distance(b,other)>.88,label+' blocked by '+other.detail);
    }
  }
});
