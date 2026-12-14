import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';

// Exercise the shipped blob modules. Nothing in this test can reach an art CDN.
const page=readFileSync('public/index.html','utf8');
const modules=JSON.parse(page.match(/const modules=(.+);/)[1]);
const hooks=registerHooks({
  resolve(id,context,next){
    return Object.hasOwn(modules,id)?{url:'assets:'+id,shortCircuit:true}:next(id,context);
  },
  load(url,context,next){
    return url.startsWith('assets:')?{shortCircuit:true,format:'module',source:modules[url.slice(7)]}:next(url,context);
  }
});
const T=await import('three');
const {packProp,installPacks,packTexture}=await import('tide/packs.js');
const {models}=await import('tide/pack-data.js');
const {textures}=await import('tide/pack-textures.js');
const {recordings}=await import('tide/field-audio.js');
hooks.deregister();

test('scenery meshes have unit height and batch repeat placements in a single draw',()=>{
  const root=new T.Scene(), keys=Object.keys(models);
  assert.ok(keys.length>=50);
  for(const key of keys){
    for(let i=0;i<4;i++)assert.ok(packProp(root,key,i,1,-2,1+i*.1,.3*i));
  }
  assert.equal(packProp(root,'missing',0,0,0,1),false);
  installPacks(root,{id:'test'});
  installPacks(root,{id:'test'});
  assert.equal(root.children.length,keys.length);
  for(const mesh of root.children){
    assert.ok(mesh.isInstancedMesh);
    assert.equal(mesh.count,4);
    assert.ok(Number.isFinite(mesh.boundingSphere.radius));
    const {attributes,boundingBox}=mesh.geometry;
    assert.equal(attributes.position.count,attributes.color.count);
    assert.ok(attributes.position.array.every(Number.isFinite));
    assert.ok(attributes.normal.array.every(Number.isFinite));
    assert.equal(boundingBox.min.y,0);
    assert.equal(boundingBox.max.y,1);
  }
});

test('color and normal surfaces share decoded images and upload only after loading',async t=>{
  let loads=0;
  t.mock.method(T.TextureLoader.prototype,'load',(uri,done)=>{
    const image=Buffer.from(uri.split(',')[1],'base64');
    assert.equal(image.toString('ascii',0,4),'RIFF');
    assert.equal(image.toString('ascii',8,12),'WEBP');
    assert.equal(image.readUInt32LE(4)+8,image.length);
    const source=new T.Texture();
    loads++;
    queueMicrotask(()=>{source.image={width:1024,height:1024};source.needsUpdate=true;done(source)});
    return source;
  });
  const clones=[];
  for(const material of ['planks','cobble','limestone','warehouse']){
    for(const key of [material,material+'Normal']){
      assert.ok(textures[key]);
      const a=packTexture(key,3,1),b=packTexture(key,1,2);
      assert.equal(a.source,b.source);
      assert.equal(a.repeat.x,3);
      assert.equal(b.repeat.x,1);
      assert.equal(a.version,0);
      assert.equal(b.version,0);
      assert.equal(a.colorSpace,key===material?T.SRGBColorSpace:T.NoColorSpace);
      clones.push(a,b);
    }
  }
  await Promise.resolve();
  assert.equal(loads,8);
  for(const texture of clones){
    assert.ok(texture.version>0);
    assert.equal(texture.image.width,1024);
  }
});

test('all districts include distinct MP3 ambience and alternate surf and bell takes',()=>{
  const tracks=new Set();
  for(const id of ['pier','pierB','town','townB','ashfield','blackwater','vesper']){
    const audio=Buffer.from(recordings[id],'base64');
    assert.ok(audio.length>10000);
    assert.equal(audio.toString('ascii',0,3),'ID3');
    const offset=10+audio.subarray(6,10).reduce((n,x)=>n*128+x,0);
    assert.equal(audio.readUInt16BE(offset)&0xffe0,0xffe0);
    tracks.add(recordings[id]);
  }
  assert.equal(tracks.size,7);
});
