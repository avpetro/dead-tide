import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {setTimeout as wait} from 'node:timers/promises';
import {readFileSync} from 'node:fs';
const base='http://127.0.0.1:8787';
const page=readFileSync('public/index.html','utf8');
const modules=JSON.parse(page.match(/const modules=(.+);/)[1]);
const hooks=registerHooks({
  resolve(id,context,next){
    return Object.hasOwn(modules,id)?{url:'game:'+id,shortCircuit:true}:next(id,context);
  },
  load(url,context,next){
    return url.startsWith('game:')?{shortCircuit:true,format:'module',source:modules[url.slice(5)]}:next(url,context);
  }
});
const {serverLink}=await import('tide/connection.js');
hooks.deregister();
const NativeSocket=globalThis.WebSocket;
globalThis.WebSocket=class extends NativeSocket{
  constructor(url){super(url,{headers:{Origin:base}})}
};
globalThis.window=new EventTarget();
globalThis.location=new URL(base);
const until=async (ready,limit=8000)=>{
  const at=Date.now();
  while(!ready()){
    if(Date.now()-at>limit)throw Error('Timed out on '+ready);
    await wait(20);
  }
};

test('the packaged client plays an active wave with four seats and one quiet connection',async t=>{
  const health=await fetch(base+'/health');
  assert.equal((await health.json()).hz,40);
  // Cloudflare splits the portable game's photographs out of the HTML.
  // Verify the response and reconstruct the offline file byte for byte.
  const served=await (await fetch(base+'/')).text();
  assert.equal(served,readFileSync('hosted/index.html','utf8'));
  assert.ok(Buffer.byteLength(served)<25*1024*1024);
  const urls=new Set([...served.matchAll(/"(\.\/textures\/[\w.-]+\.jpg)"/g)].map(m=>m[1]));
  assert.ok(urls.size>0);
  // The county title painting is a PNG, served beside the arena textures.
  assert.ok(served.includes('./county.png'));
  urls.add('./county.png');
  // Verify every streamed scan and the floating-point environment probe.
  const field=JSON.parse(served.match(/window\.fieldArt=(.+);/)[1]);
  for(const [name,url] of Object.entries(field)){
    // Synchronous scene geometry must be ready when the first match starts.
    if(['models.bin','cascades.bin','stem.bin'].includes(name)){
      const source=readFileSync('assets/field/'+name);
      assert.equal(url,'data:application/octet-stream;base64,'+source.toString('base64'));
      continue;
    }
    assert.match(url,/^\.\/field\/[\w.-]+-[a-f0-9]{12}\.(bin|webp)$/);
    urls.add(url);
  }
  const inline=new Map();
  for(const url of urls){
    const response=await fetch(new URL(url,base));
    assert.equal(response.status,200);
    const mime={png:'image/png',jpg:'image/jpeg',webp:'image/webp',bin:'application/octet-stream'}[url.split('.').pop()];
    assert.equal(response.headers.get('content-type').split(';')[0],mime);
    inline.set(url,'data:'+mime+';base64,'+Buffer.from(await response.arrayBuffer()).toString('base64'));
  }
  assert.equal(served.replace(/\.\/(?:textures\/[\w.-]+\.jpg|field\/[\w.-]+\.(?:bin|webp)|county\.png)/g,url=>inline.get(url)),page);
  const sessions=[];
  function connect(name,code){
    const link=serverLink();
    const c={link,send:packet=>link.send(JSON.stringify(packet)),frames:0,events:[]};
    t.after(()=>link.close());
    sessions.push(c);
    link.onopen=()=>c.send({type:'enter',mode:code?'join':'host',code,name,capacity:4,map:'vesper',hunt:true});
    const receive=msg=>{
      if(msg.type==='welcome')c.ticket=msg;
      if(msg.type==='error')c.error=msg.text;
      if(msg.type==='state'){
        c.world=msg;c.frames++;c.events.push(...msg.events);
        c.own=msg.players.find(p=>p.id===c.ticket.id);
      }
    };
    if(name==='Friend 2')link.onmessage=({data})=>receive(JSON.parse(data));
    else {link.onpacket=receive;c.send=packet=>link.sendPacket(packet)}
    return c;
  }
  const first=connect('Leader');
  await until(()=>first.world);
  for(let i=1;i<4;i++)connect('Friend '+i,first.ticket.code);
  await until(()=>sessions.every(c=>c.world?.players.length===4));
  assert.ok(sessions.every(c=>c.link.wire===2));
  await until(()=>sessions.every(c=>c.link.ping>=0));
  first.send({type:'start'});
  await until(()=>sessions.every(c=>c.world.phase==='break'));
  // A client with no input must not block its teammates' frames.
  const began=performance.now();
  for(let seq=1;seq<=410;seq++){
    for(const [i,c] of sessions.entries()){
      if(i===2&&seq>45&&seq<105)continue;
      const fire=seq===10||seq===321;
      c.send({seq,type:'input',r:0,f:seq%40<20?1:-1,yaw:.5*i,fire,tap:fire,load:seq===20});
    }
    await wait(Math.max(0,began+seq*25-performance.now()));
  }
  await until(()=>sessions.every(c=>c.own?.ack===410));
  for(const c of sessions){
    assert.equal(c.error,undefined);
    assert.equal(c.world.dedicated,true);
    assert.equal(c.world.map,'vesper');
    assert.equal(c.world.phase,'wave');
    assert.ok(c.world.enemies.length>0);
    assert.ok(c.world.enemies.every(e=>e.id&&Number.isFinite(e.x)));
    assert.equal(c.events.filter(e=>e.type==='start').length,1);
    assert.equal(c.events.filter(e=>e.type==='shot').length,8);
    assert.equal(c.events.filter(e=>e.type==='load').length,4);
  }
  t.diagnostic('Vesper update counts '+sessions.map(c=>c.frames).join(', '));
});
