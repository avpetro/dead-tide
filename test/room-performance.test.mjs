import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {encodeHorde,directFrame,restoreFrame} from '../server/simulation.mjs';
import {roomSnapshot,packFrame,unpackFrame} from '../src/tide/wire.js';

const hooks=registerHooks({
  resolve(id,ctx,next){
    if(id==='relay')return {url:new URL('../server/simulation.mjs',import.meta.url).href,shortCircuit:true};
    if(id.startsWith('tide/'))return {url:new URL('../src/'+id,import.meta.url).href,shortCircuit:true};
    return next(id,ctx);
  }
});
const {serverLink}=await import('tide/connection.js');
hooks.deregister();

test('a downed spectator acknowledges skipped snapshots without waiting for the next heartbeat',t=>{
  const sent=[];
  let socket;
  const nativeSocket=globalThis.WebSocket;
  globalThis.window=new EventTarget();
  globalThis.location={href:'https://example.test/'};
  globalThis.WebSocket=class {
    constructor(){socket=this;this.readyState=1}
    send(raw){sent.push(JSON.parse(raw))}
    close(){}
  };
  const link=serverLink();
  t.after(()=>{
    link.close();globalThis.WebSocket=nativeSocket;
    delete globalThis.window;delete globalThis.location;
  });
  link.sendPacket({type:'enter',mode:'join',code:'ABC234'});
  socket.onopen();
  const receive=msg=>socket.onmessage({data:JSON.stringify(msg)});
  receive({type:'welcome',id:'a',wire:2});
  const frame=(frame,hp=0)=>receive({type:'state',frame,round:1,players:[{id:'a',hp}],enemies:[]});
  // Congestion reduces sends to every eighth frame. Each of these
  // snapshots would miss an acknowledgment tied to frame % 6.
  frame(17);frame(25);frame(33);
  for(let n=34;n<=40;n++)frame(n);
  frame(48,100);
  assert.deepEqual(sent.filter(m=>m.type==='seen').map(m=>m.seen),[17,25,33,39]);
});

test('room baselines isolate the simulation and restore mixed hordes across keyframes and deltas',()=>{
  const travel=m=>JSON.parse(JSON.stringify(m));
  const kinds=['warden','reel','skitter','blister','walker','wretch'];
  const enemies=Array.from({length:64},(_,i)=>({
    id:i+1,x:i*.2,z:9,kind:kinds[i%kinds.length],hp:99,max:100,charge:0,
    floor:0,yaw:0,hurt:0,attack:0,speed:2
  }));
  const state={type:'state',phase:'wave',frame:1,round:1,events:[],players:[{id:'a'}],buffs:{freeze:0},enemies};
  let base,client;
  for(const n of [1,2,10,11,12,20]){
    state.frame=n;state.buffs.freeze=n;
    const first=enemies[0];
    first.x=n;first.climb=n%2?undefined:.5;
    first.chilled=n%2===0;
    if(n===11)enemies.reverse();
    const rows=encodeHorde(enemies),world=roomSnapshot(state,rows);
    assert.equal(world.enemies,rows);
    if(base)assert.notEqual(base.buffs.freeze,n);
    const packet=travel(packFrame(directFrame(base,world,10)));
    client=restoreFrame(client,unpackFrame(packet));
    assert.deepEqual(client,travel({...state,enemies:rows}));
    base=world;
  }
});
