// Exercise an assembled district's own tree positions in the shipped bundle.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';

const modules=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const hook=registerHooks({
  resolve(id,ctx,next){return Object.hasOwn(modules,id)?{url:'plant:'+id,shortCircuit:true}:next(id,ctx)},
  load(url,ctx,next){return url.startsWith('plant:')?{shortCircuit:true,format:'module',source:modules[url.slice(6)]}:next(url,ctx)}
});
const {arenas}=await import('tide/shared.js');
const {districtMesh}=await import('tide/sculpt.js');
const {plant,livingSpace,treeLine}=await import('tide/botany.js');
const {leafAtlas}=await import('tide/leaf-atlas.js');
hook.deregister();

test('canopies use the complete branch atlas and lighter horizon geometry',()=>{
  const data=Buffer.from(leafAtlas.split(',')[1],'base64');
  assert.equal(data.toString('ascii',8,12),'WEBP');
  assert.equal(data.readUInt32LE(4)+8,data.length);
  for(const name of ['oak','elm','fir']){
    for(const part of ['wood','leaves']){
      const near=districtMesh('botany-'+name+'-'+part),far=districtMesh('botany-'+name+'-far-'+part);
      assert.ok(far.index.count<near.index.count*.25);
      for(const mesh of [near,far]){
        const {position,normal,uv}=mesh.attributes;
        assert.ok(mesh.index.array.every(i=>i<position.count));
        assert.ok(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite));
        if(part==='leaves')assert.ok(uv.array.every(v=>v>0&&v<1));
        assert.ok(mesh.boundingBox.max.y>5);
      }
    }
  }
  for(const id of ['ashfield','pier','town','blackwater']){
    let trunks=0,crowns=0;
    treeLine({a:arenas[id],k:{flush(){},bulb(){},put(g,x,y,z,w,h,d,tint,finish){
      assert.ok(g&&[x,y,z,w,h,d].every(Number.isFinite));
      if(finish==='bark')trunks++;
      if(finish==='canopy')crowns++;
    }}});
    assert.equal(trunks,crowns);
    assert.ok(trunks>10);
  }
});

test('branches stay outside buildings, including side rooms, in every surveyed planting',()=>{
  for(const a of Object.values(arenas)){
    const lots=a.houses.flatMap(h=>[h,...h.wings]);
    for(const {x,z,h,detail} of a.props){
      if(detail!=='tree')continue;
      const room=livingSpace(x,z,lots);
      const types=a.id==='blackwater'?['snag','cypress']:['oak','elm','fir'];
      for(const name of types){
        const k={put(g,x,y,z,w,height,d,color,m,t){
          const p=g.attributes.position;
          const c=Math.cos(t),s=Math.sin(t);
          for(let i=0;i<p.count;i++){
            const X=x+w*p.getX(i)*c+d*p.getZ(i)*s,Z=z+d*p.getZ(i)*c-w*p.getX(i)*s;
            assert.ok(Number.isFinite(X+Z));
            for(const lot of lots)if(X>lot.x0&&X<lot.x1&&Z>lot.z0&&Z<lot.z1){
              assert.fail([a.id,name,x,z,'enters',lot.name].join(' '));
            }
          }
        }};
        plant(k,name,x,0,z,h*.215,h*.195,2.3,0xffffff,room);
      }
    }
  }
});
