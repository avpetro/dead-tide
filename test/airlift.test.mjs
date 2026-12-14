import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
const modules=JSON.parse(readFileSync(new URL('../public/index.html',import.meta.url),'utf8').match(/const modules=(.+);/)[1]);
const hook=registerHooks({
 resolve(id,ctx,next){return Object.hasOwn(modules,id)?{url:'game:'+id,shortCircuit:true}:next(id,ctx)},
 load(url,ctx,next){return url.startsWith('game:')?{shortCircuit:true,format:'module',source:modules[url.slice(5)]}:next(url,ctx)}
});
const {arenaFor}=await import('tide/shared.js');
const {makeKeepFX}=await import('tide/keep-fx.js');
const {keepSites}=await import('tide/keep-sites.js');
const {Scene,Vector3,PerspectiveCamera}=await import('three');
const {airliftPose}=await import('tide/airlift-path.js');
const {buildVendor}=await import('tide/vendor.js');
hook.deregister();
test('Blackpine radio, no walk-up trader, one landing plate, flight, cargo and shared supplies',()=>{
 const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
 globalThis.document={createElement:()=>({getContext:()=>ctx})};
 const scene=new Scene(),a=arenaFor('fortress');
 assert.equal(scene.children.length,0);
 buildVendor(scene,a)(0,{x:0,z:0});
 assert.equal(scene.children.length,0);
 const draw=makeKeepFX(scene),p={x:3,y:0,z:0,floor:0,hp:100},cam=new PerspectiveCamera();
 const k={units:{},drop:false,deliveries:[],drones:[]},s={age:0,map:'fortress',keep:k};
 const aircraft=scene.getObjectByName('Supply helicopter'),cargo=scene.getObjectByName('Supply crate');
 assert.ok(aircraft&&cargo&&scene.getObjectByName('Supply radio'));
 assert.equal(scene.getObjectsByProperty('name','Supply crate').length,1);
 assert.equal(keepSites().filter(q=>q.type==='drop').length,1);
 assert.equal(keepSites().filter(q=>q.type==='delivery').length,0);
 const testFrame=(age,steady=false)=>{
  s.age=age; s.paused=true;
  draw(age,s,p,{steady},()=>{},a.fixed,cam); scene.updateMatrixWorld();
  const pose=airliftPose(age,k.flight);
  assert.equal(aircraft.visible,!!pose);
  if(pose){
   const pos=aircraft.getWorldPosition(new Vector3());
   assert.ok(pos.distanceTo(new Vector3(pose.x,pose.y,pose.z))<1e-5);
  }
  scene.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
 };
 testFrame(0);assert.equal(cargo.visible,false);
 k.flight={at:12};let lastY=999;
 for(const t of [0,1,4,6,7,7.5,8,9,10,11,11.45,11.69,11.89,11.99]){
  testFrame(t);assert.equal(cargo.visible,true);
  assert.ok(cargo.position.y<=lastY);lastY=cargo.position.y;
 }
 k.drop=true;testFrame(12);assert.ok(cargo.position.y<=lastY&&cargo.visible);
 assert.equal(cargo.position.y,.079);
 k.drop=false;testFrame(12.5);assert.equal(cargo.visible,false);
 k.deliveries=[{id:'x',eta:0}];testFrame(13);assert.equal(cargo.visible,true);
 testFrame(14.3,true);testFrame(16.99);testFrame(17);testFrame(18);delete k.flight;testFrame(25);assert.ok(cargo.visible);
 k.flight={at:37};testFrame(26);testFrame(33);testFrame(37);
 for(const g of [scene.getObjectByName('Supply radio'),aircraft]){
 let draws=0,tris=0;
 g.traverse(o=>{if(!o.isMesh)return; draws++;tris+=o.geometry.index.count/3;
 for(const v of Object.values(o.geometry.attributes))assert.ok(v.array.every(Number.isFinite));});
 assert.ok(draws<=5&&tris>0);
 }
});
test('transport path clears Blackpine tower, mast, cables and west parapet',()=>{
 let mast=Infinity,cable=Infinity,deck=Infinity;
 const f={at:42};
 for(let i=0;i<1700;i++){
  const p=airliftPose(30+i*.01,f),{x,y,z,elapsed}=p;
  mast=Math.min(mast,Math.hypot(x+12,z+12)-6.55-1.65);
  if(elapsed<7){
   for(let j=0;j<=100;j++){
    const u=j/100,cx=-12+1.79*u,cz=-12+22.21*u,cy=21.2-6.5*u-3.48*Math.sin(Math.PI*u);
    const over=Math.max(0,y-4.32-cy);
    cable=Math.min(cable,Math.hypot(x-cx,z-cz,over)-1.2);
   }
   if(Math.abs(x+13)<2)deck=Math.min(deck,y-4.32-10);
  }
 }
 assert.ok(mast>0&&cable>0&&deck>0);
});
