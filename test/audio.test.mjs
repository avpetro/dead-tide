import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';

const hooks=registerHooks({
  resolve(id,context,next){
    return id.startsWith('tide/')?{url:new URL('../src/'+id,import.meta.url).href,shortCircuit:true}:next(id,context);
  }
});
globalThis.document={getElementById:()=>({getContext:()=>({}),querySelectorAll:()=>[]})};
const {arenaFor,houseAt}=await import('tide/shared.js');
const {stepMaterial,feedback}=await import('tide/hud.js');
const {setAudio,prepareAudio,sound,playSurface,playFinish,setFeedbackVolume}=await import('tide/audio.js');
const {finishes}=await import('tide/finishes.js');
hooks.deregister();

test('floor audio follows overlapping materials, decks and standing water',()=>{
  const p={x:0,z:0,floor:0};
  const box={x0:-1,x1:1,z0:-1,z1:1};
  const a={id:'blackwater',fixed:{platforms:[]},strips:[]};
  assert.equal(stepMaterial(a,p),'water');
  a.strips.push({...box,detail:'grass'});
  assert.equal(stepMaterial(a,p),'grass');
  a.strips.push({...box,detail:'boardwalk'});
  assert.equal(stepMaterial(a,p),'wood');
  a.id='vesper';a.strips.push({...box,detail:'carpet'});
  assert.equal(stepMaterial(a,p),'carpet');
  assert.equal(stepMaterial(a,{...p,x:8}),'tile');
  assert.equal(stepMaterial(a,{...p,floor:2.7}),'metal');
  a.id='ashfield';
  assert.equal(stepMaterial(a,{...p,floor:-4}),'water');
  assert.equal(stepMaterial(a,{...p,floor:-4,x:23,z:22}),'stone');
});

test('Blackpine footsteps distinguish the hall, drawbridge, crossing, moat and bank',()=>{
  const a=arenaFor('fortress');
  for(const [x,z,material] of [[2,5,'stone'],[0,15,'wood'],[0,-21,'wood'],[19,5,'water'],[-28,7,'grass']]){
    const p={x,z,floor:0};
    assert.equal(stepMaterial(a,p,houseAt(p,a)),material);
  }
});

// Capture the audio clock and note scheduling without decoding files or
// requiring a sound device. Rendering and levels are checked in Chromium.
const notes=[];
const param=()=>({cancelScheduledValues(){},setValueAtTime(v){this.value=v},setTargetAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
const node=()=>({gain:param(),frequency:param(),Q:param(),delayTime:param(),pan:param(),
  threshold:param(),ratio:param(),knee:param(),attack:param(),release:param(),
  connect(){},disconnect(){},start(){},stop(){},setPeriodicWave(){}});
const clock={
  currentTime:0,state:'running',sampleRate:24000,createGain:node,createDynamicsCompressor:node,createWaveShaper:node,
  createBiquadFilter:node,createStereoPanner:node,createDelay:node,createBufferSource:node,createPeriodicWave:()=>({}),
  createBuffer:()=>({getChannelData:()=>new Float32Array(512)}),
  createOscillator:()=>({...node(),start(t){notes.push([this.frequency.value,t-clock.currentTime])}})
};

test('every finish has a distinct signature, accents are local, and hits and volume are bounded',async t=>{
  const fetch=globalThis.fetch;
  t.after(()=>{globalThis.fetch=fetch;delete globalThis.window;delete globalThis.document});
  globalThis.fetch=async()=>({ok:false});
  globalThis.window={AudioContext:class {constructor(){return clock}}};
  setAudio(.75,false);await prepareAudio();
  notes.length=0;
  sound('klaxon');
  assert.equal(notes.length,10,'a fresh audio clock should still sound the first generator warning');
  assert.ok(Math.abs(notes[5][1]-notes[0][1]-.89)<.001);
  sound('klaxon');
  assert.equal(notes.length,10,'duplicate warnings should not stack');
  const bridgeSounds=['winch','bridgeLock'].map(cue=>{
    notes.length=0;
    sound(cue);
    assert.ok(notes.length>0&&notes.every(([hz,t])=>hz>0&&t>=0&&t<.5));
    return JSON.stringify(notes);
  });
  assert.notEqual(...bridgeSounds);
  const signatures=new Set();
  for(const finish of finishes){
    notes.length=0;
    assert.ok(playFinish(finish.id));
    assert.ok(notes.length&&notes.every(([hz,time])=>hz>0&&time>=0&&time<.5));
    signatures.add(JSON.stringify(notes));
  }
  assert.equal(signatures.size,7);
  notes.length=0;
  const p={id:1,gun:'pulse',finish:'tide',loadout:[{id:'pulse',finish:'signal'}],x:0,z:0,yaw:0};
  const lock={id:1,type:'lock',gun:'pulse'};
  feedback({...lock,alreadyPlayed:true},p,{players:[p]});
  assert.equal(notes.length,0);
  feedback(lock,p,{players:[p]});
  assert.ok(notes.some(([hz])=>hz===663),'the held finish overrides the default');
  assert.equal(playFinish('signal','kill'),false);
  assert.equal(playSurface('metal',{x:99,y:1,z:0},p),false);
  assert.equal(playSurface('metal',{x:1,y:1,z:0},p),true);
  assert.equal(playSurface('metal',{x:1,y:1,z:0},p),false);
  clock.currentTime+=3;
  setFeedbackVolume(0);
  assert.equal(playFinish('signal','kill'),false);
  setAudio(0,false);
  assert.equal(playFinish('signal'),false);
});

// A valid MP3 can still contain silence if a fade ran before the trim.
// Inspect the samples of every embedded take, including the rare collapse.
test('Blackpine embeds audible drawbridge, air-raid and delivery recordings',t=>{
  const page=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
  const bank=JSON.parse(page.match(/window\.sfx=(.+);/)[1]);
  const clips=['gateHit0','gateHit1','gateHit2','gateStress0','gateStress1','gateBreach0','airRaid0','flyover0'];
  const encoded=clips.map(name=>{
    const uri=bank[name+'.mp3'];
    assert.match(uri,/^data:audio\/mpeg;base64,/,name);
    return Buffer.from(uri.split(',')[1],'base64');
  });
  for(const [i,input] of encoded.entries()){
    const result=spawnSync('ffmpeg',['-v','error','-i','pipe:0','-ac','1','-ar','16000','-f','s16le','pipe:1'],{input});
    if(result.error?.code==='ENOENT')return t.skip('Install ffmpeg to check decoded sound levels');
    assert.equal(result.status,0,clips[i]+' '+result.stderr);
    let energy=0;
    const pcm=result.stdout;
    for(let j=0;j<pcm.length;j+=2)energy+=(pcm.readInt16LE(j)/32768)**2;
    assert.ok(pcm.length>16000&&Math.sqrt(energy/(pcm.length/2))>.012,clips[i]+' is short or silent');
  }
});
