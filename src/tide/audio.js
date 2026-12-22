// Short recorded cues share the harbor reflections with the procedural ambience
// and UI. Recording credits are embedded in the page's licenses section.
import {hordeVoices} from 'tide/horde-voices.js';
import {wretchVoices} from 'tide/wretch-voices.js';
import {spatialVoice} from 'tide/chorus.js';
import {recordings} from 'tide/field-audio.js';
let airFilter, ambienceMap, ambienceZone, roomSend, roomReturn;
let ctx, master, mix, foreground, reflections, atmosphere, noise, voice, horn;
let playing=false, volume=1, harborTimer, breeze=[], lastGrowl=-1, lastStep=-1, feedbackVolume=1;
const lastCue=new Map();
const random=(a,b)=>a+(b-a)*Math.random();
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const counts={spark:2,ripper:2,breaker:1,volt:1,ranger:2,tempest:2,ember:2,frost:1,sentry:1,explosion:1,
  klaxon:1,airRaid:1,flyover:1,radioOpen:1,radioClose:1,
  gateHit:3,gateStress:2,gateBreach:1,rubble:1,hit:1,land:3,vault:3,head:3,load:2,blast:2,boss:2,plank:4,collapse:3,mend:2,release:3,seat:3,lock:3,kill:2,step:4,gasp:6,growl:14};
// The recordings already include a short natural decay. Avoid routing them
// back through the game's repeating harbor echo, especially on rapid bursts.
const reports={
  spark:1.26,ripper:1.16,ranger:1.38,tempest:1.17,breaker:1.15,volt:1.32,ember:1.28,frost:1.18,
  pulse:1.04,echo:1.11,nova:1.08,halo:1.13
};
// Use alternate takes of the recorded sounds without electronic overlays.
const voices={
  pulse:['ripper',1.08],echo:['breaker',.91],nova:['ranger',1.07],halo:['volt',.94]
};
const samples=Object.create(null), active=new Set();
let preparation;

// Use a throwaway decoder so the lobby can preload without opening speakers or
// requiring a user gesture. One missing file mustn't disable the rest of the set.
async function decodeBank() {
  const Decoder=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  const decoder=Decoder?new Decoder(1,1,44100):ctx;
  if(!decoder)return;
  const queue=[];
  // Decode the embedded MP3s first. Sharing take pools prevents back-to-back
  // repetitions and keeps the hosted and single-file versions identical.
  for(const [id,encoded] of Object.entries({...wretchVoices,...hordeVoices})){
    const name=id.replace(/\d+$/,'');
    samples[name]??={takes:[],last:-1};
    queue.push([name,null,encoded]);
  }
  for(const [name,count] of Object.entries(counts)) {
    samples[name]={takes:[],last:-1};
    for(let i=0;i<count;i++)queue.push([name,name+i+'.mp3']);
  }
  async function worker() {
    while(queue.length) {
      const [name,filename,encoded]=queue.shift();
      try {
        let bytes;
        if(encoded)bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)).buffer;
        else{
          const response=await fetch(window.sfx?.[filename]||'assets/sfx/'+filename+'?v=5.1');
          if(!response.ok)continue;
          bytes=await response.arrayBuffer();
        }
        const buffer=await decoder.decodeAudioData(bytes);
        // Include the dry crack's recorded lead-in as well as MP3 padding.
        // Keep a sliver of audio ahead of the first transient.
        const data=buffer.getChannelData(0);
        const scan=Math.min(data.length,buffer.sampleRate*(name==='hit'?.2:.065));
        let start=0;
        while(start<scan&&Math.abs(data[start])<.012)start++;
        const offset=Math.max(0,start/buffer.sampleRate-.0018);
        if(name==='sentry')prepareLoop(buffer);
        samples[name].takes.push({buffer,offset});
      } catch { /* Fall back to synthesized cues if a codec or file is missing. */ }
    }
  }
  await Promise.all(Array.from({length:4},worker));
}
export function prepareAudio() {
  return preparation??=decodeBank().catch(()=>{});
}

// Keep the dispatch line separate from the combat voice limit. A quick sign-off
// fades the previous cue without losing the new recording's initial click.
let radio;
function stopRadio(){
  if(!radio)return;
  const now=ctx.currentTime;
  radio.bus.gain.setTargetAtTime(0,now,.005);
  radio.source.stop(now+.03);
  radio=null;
}
function dispatch(type,bus){
  stopRadio();
  const take=samples[type]?.takes[0];
  if(!take)return false;
  const source=ctx.createBufferSource();
  source.buffer=take.buffer;
  source.connect(bus);
  radio={source,bus};
  source.onended=()=>{if(radio?.source===source)radio=null};
  source.start();
  return true;
}

// A short equal-power crossfade at the decoded sample rate keeps M1 seamless.
// The opening transient is heard only once per burst, before the loop.
const loopIn=.45,loopOut=3.85;
function prepareLoop(buffer){
  const data=buffer.getChannelData(0),hz=buffer.sampleRate;
  const start=Math.round(loopIn*hz),end=Math.round(loopOut*hz),n=Math.round(.045*hz);
  if(end>data.length)return;
  for(let i=0;i<n;i++){
    const angle=(i+.5)/n*Math.PI/2;
    data[end-n+i]=data[end-n+i]*Math.cos(angle)+data[start-n+i]*Math.sin(angle);
  }
}

// A device reports at 14-tick intervals (350 ms). Renew its voice instead
// of stacking the same recording. Every event schedules its own release
// on the audio clock, even when tab timers are throttled or packets stop.
const sentries=new Map();
function sentryBurst(id,level,stereo){
  const take=samples.sentry?.takes[0];
  if(!take)return false;
  const now=ctx.currentTime;
  let v=sentries.get(id);
  if(!v||now>=v.until){
    const side=pan(mix,stereo),amp=gain(side,0),eq=filter(amp,'lowpass',14000,.63);
    const source=ctx.createBufferSource();
    source.buffer=take.buffer;source.loop=true;
    source.loopStart=loopIn;source.loopEnd=loopOut;
    source.connect(eq);
    v={source,amp,side,eq};
    sentries.set(id,v);
    source.onended=()=>{if(sentries.get(id)===v)sentries.delete(id)};
    source.start(now,take.offset);
  }
  const g=v.amp.gain;
  g.cancelScheduledValues(now);
  g.setTargetAtTime(clamp(level)*.91,now,.006);
  v.side.pan.setTargetAtTime(clamp(stereo,-1,1),now,.02);
  v.eq.frequency.setTargetAtTime(1550+12600*clamp(level/.67)**2,now,.025);
  const end=now+(id==='preview'?1.65:String(id).startsWith('post')?.115:.366);
  g.setTargetAtTime(0,end,.029);
  v.until=end+.144;
  v.source.stop(v.until);
  return v;
}
function stopSentries(){
  const now=ctx.currentTime;
  for(const {amp,source} of sentries.values()){
    amp.gain.cancelScheduledValues(now);
    amp.gain.setTargetAtTime(0,now,.005);
    source.stop(now+.03);
  }
  sentries.clear();
}

// The entire supply run is one recording. Seek by the shared flight clock on
// late join, unmute or a large correction. Normal frames only move the sound.
let flyover;
function stopFlyover(){
  if(!flyover)return;
  const now=ctx.currentTime;
  flyover.amp.gain.cancelScheduledValues(now);
  flyover.amp.gain.setTargetAtTime(0,now,.021);
  flyover.source.stop(now+.13);
  flyover=null;
}
export function updateFlyover(elapsed,point,listener){
  if(!playing||!volume||!point||!listener||!Number.isFinite(elapsed)||elapsed<0||elapsed>=17)
    return stopFlyover();
  const buffer=samples.flyover?.takes[0]?.buffer;
  if(!buffer||elapsed>=buffer.duration)return stopFlyover();
  const now=ctx.currentTime;
  if(flyover&&Math.abs(now-flyover.start-elapsed)>.6)stopFlyover();
  if(!flyover){
    const side=pan(mix,0),amp=gain(side,0),eq=filter(amp,'lowpass',3200,.65);
    const source=ctx.createBufferSource();
    source.buffer=buffer;
    source.connect(eq);
    source.start(now,elapsed);
    flyover={source,amp,side,eq,start:now-elapsed};
  }
  const x=point.x-listener.x,z=point.z-listener.z;
  const y=point.y-(listener.floor||0)-(listener.y||0)-1.5;
  const distance=Math.max(1,Math.hypot(x,y,z)),yaw=listener.yaw||0;
  const across=(x*Math.cos(yaw)-z*Math.sin(yaw))/distance;
  const near=1/(1+(distance/38)**2);
  const covered=ambienceZone==='indoors'||ambienceZone==='under';
  flyover.side.pan.setTargetAtTime(.86*across,now,.042);
  flyover.eq.frequency.setTargetAtTime(covered?1150:1350+9200*near,now,.12);
  flyover.amp.gain.setTargetAtTime((covered?.27:.48)*near,now,.065);
}

function sample(name,bus,amount,rate,distance=0,delay=0) {
  const pool=samples[name];
  if(!pool?.takes.length)return false;
  const n=pool.takes.length;
  let i=Math.floor(Math.random()*n);
  if(i===pool.last&&n>1)i=(i+1+Math.floor(Math.random()*(n-1)))%n;
  pool.last=i;
  const {buffer,offset}=pool.takes[i];
  const now=ctx.currentTime;
  if(active.size>=32) {
    // Prefer retiring a distant tail to interrupting a nearby impact.
    let oldest;
    for(const v of active) {
      if(v.priority)continue;
      if(!oldest)oldest=v;
      if(v.distant){oldest=v;break;}
    }
    if(!oldest)return false;
    oldest.amp.gain.setTargetAtTime(0,now,.004);
    oldest.source.stop(now+.022);
    active.delete(oldest);
  }
  const dest=distance>.04?filter(bus,'lowpass',1700+13600*(1-distance)**2,.65):bus;
  const warning=name==='airRaid'||name==='klaxon';
  const amp=gain(dest,warning||name==='hit'?amount:amount*random(.962,1.02));
  const source=ctx.createBufferSource();
  const v={source,amp,distant:distance>.48,warning,priority:warning||name==='shriek'};
  source.buffer=buffer;
  source.playbackRate.value=rate;
  source.connect(amp);
  active.add(v);
  source.onended=()=>active.delete(v);
  // The crack lasts 32 ms. Release its voice before the trailing silence.
  if(name==='hit')source.start(now+delay,offset,.075);
  else source.start(now+delay,warning?0:offset);
  return v;
}

function gain(to,amount=1) {
  const n=ctx.createGain();
  n.gain.value=amount;
  n.connect(to);
  return n;
}
function filter(to,kind,hz,q) {
  const f=ctx.createBiquadFilter();
  f.type=kind; f.frequency.value=hz; f.Q.value=q; f.connect(to);
  return f;
}
function pan(to,amount) {
  const p=ctx.createStereoPanner();
  p.pan.value=clamp(amount,-1,1);p.connect(to);
  return p;
}
function periodic(harmonics) {
  return ctx.createPeriodicWave(new Float32Array(harmonics.length),Float32Array.from(harmonics));
}
// One stereo decay for the entire cast. Leave the direct path dry so the
// first consonant locates the attacker. The tail grows with distance.
function buildRoom(){
  if(!ctx.createConvolver)return;
  const rate=ctx.sampleRate,frames=Math.ceil(rate*1.22);
  const ir=ctx.createBuffer(2,frames,rate);
  let seed=677;
  for(let side=0;side<2;side++){
    const data=ir.getChannelData(side);
    let air=0;
    for(let j=0;j<frames;j++){
      const t=j/rate-.024-side*.004;
      if(t<=0)continue;
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      air+=.42*(seed/2147483648-1-air);
      data[j]=air*Math.min(1,t/.022)*Math.exp(-6.1*t);
    }
    for(const [t,a] of [[.031,.93],[.048,-.59],[.071,.42]])
      data[Math.round(rate*t*(side?1.16:1))]+=a;
  }
  roomSend=ctx.createConvolver();roomSend.buffer=ir;
  roomReturn=gain(mix,.39);
  roomSend.connect(filter(roomReturn,'lowpass',5500,.62));
}
function boot() {
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio) return false;
  try { ctx=new Audio({latencyHint:'interactive'}); }
  catch {return false;}
  master=gain(ctx.destination,0);
  const limiter=ctx.createDynamicsCompressor();
  limiter.threshold.value=-12;limiter.ratio.value=5;limiter.knee.value=7;
  limiter.attack.value=.003;limiter.release.value=.095;
  // The compressor handles sustained fire. Round only the tallest coincident
  // peaks when multiple players fire together and a blast lands in one tick.
  const guard=ctx.createWaveShaper();
  guard.curve=Float32Array.from({length:2049},(_,i)=>{
    const x=i/512-2,a=Math.abs(x);
    return a<.66?x:Math.sign(x)*(.66+.31*Math.tanh((a-.66)/.31));
  });
  guard.connect(master);
  limiter.connect(gain(guard,.5));
  foreground=filter(limiter,'highpass',27,.58);
  mix=gain(foreground);
  buildRoom();
  airFilter=filter(mix,'lowpass',11200,.52);
  atmosphere=gain(airFilter,0);
  // Three diffuse reflections from the cranes, stacked freight and sea wall.
  reflections=filter(mix,'lowpass',4900,.55);
  for(const [delay,amount,dir,feedback] of [[.075,.16,-.52,.12],[.127,.115,.77,.19],[.229,.085,-.24,.23]]) {
    const echo=ctx.createDelay(.35);
    echo.delayTime.value=delay;
    echo.connect(pan(mix,dir));
    echo.connect(gain(echo,feedback));
    reflections.connect(gain(echo,amount));
  }
  // Reflection send only. Its dry path is already carried by each source.
  reflections.disconnect(mix);
  noise=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate);
  const data=noise.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  voice=periodic([0,1,.89,.68,.57,.32,.38,.37,.29,.18,.08,.071,.14,.16,.11,.095,.09,.08,.07,.036,.024,.025]);
  horn=periodic([0,1,.6,.38,.12,.09,.07,.03,.01]);
  return true;
}

function envelope(to,t,duration,level,attack=.002,hold=.002) {
  const n=gain(to,0);
  const a=n.gain;
  a.setValueAtTime(0,t);
  a.linearRampToValueAtTime(level,t+attack);
  a.setValueAtTime(level,t+attack+hold);
  a.exponentialRampToValueAtTime(.00001,t+duration);
  return n;
}

function play(to,send,volume,stereo) {
  const bus=gain(pan(to,stereo),volume);
  if(send>0) bus.connect(gain(reflections,send));
  const now=ctx.currentTime;
  // A small vocabulary of swept tones, filtered impacts and ringing metal.
  function tone(at,len,amplitude,from,end,wave='sine',rise=.002,hold=.001) {
    const t=now+at, source=ctx.createOscillator();
    if(typeof wave==='string') source.type=wave;
    else source.setPeriodicWave(wave);
    source.frequency.setValueAtTime(from,t);
    source.frequency.exponentialRampToValueAtTime(end,t+len*.71);
    source.connect(envelope(bus,t,len,amplitude,rise,hold));
    source.start(t);source.stop(t+len+.002);
    return source;
  }
  function air(at,len,amplitude,hz,final=hz,q=.8,rise=.002,kind='bandpass',hold=.001) {
    const t=now+at, source=ctx.createBufferSource();
    source.buffer=noise;source.loop=true;
    const f=filter(envelope(bus,t,len,amplitude,rise,hold),kind,hz,q);
    f.frequency.setValueAtTime(hz,t);
    f.frequency.exponentialRampToValueAtTime(final,t+len*.62);
    source.connect(f);source.start(t,Math.random()*3.5);source.stop(t+len+.002);
  }
  function latch(at,level,rate) {
    air(at,.087,.34*level,3600*rate,840*rate,1.2);
    tone(at,.075,.105*level,1450*rate,720*rate,'triangle');
    air(at+.013,.082,.42*level,1140*rate,419*rate,.8);
    tone(at+.01,.13,.052*level,3140*rate,2870*rate);
  }
  function bell(at,level,note,length) {
    tone(at,length,.13*level,note,note,'sine',.012);
    tone(at,length*.74,.06*level,note*2.003,note*1.997,'sine',.008);
    tone(at,length*.63,.025*level,note*4.21,note*4.19,'sine',.006);
  }
  function boom(at,rate,amount) {
    tone(at,.41/rate,.57*amount,164*rate,35*rate,'triangle',.003);
    tone(at+.007,.65/rate,.24*amount,88*rate,36*rate,'sine',.013);
    air(at,.47/rate,.97*amount,1385*rate,180*rate,.72);
    air(at+.029,.91/rate,.7*amount,560*rate,90*rate,.58,.018);
  }
  function foghorn(at,level,rate,length) {
    for(const [pitch,weight] of [[73.42,1],[109.91,.52],[147.44,.44],[194.6,.29]]) {
      tone(at,length,.12*weight*level,pitch*rate,pitch*rate*.989,horn,.19,length*.38);
    }
    air(at,length,.12*level,444,254,2.4,.17,'bandpass',length*.36);
  }
  return {bus,now,tone,air,latch,bell,boom,foghorn};
}

// Wind, bell harmonics and the harbor remain procedural. Drop in occasional
// field recordings on a separate bus so they can never evict a gameplay cue.
// Decode only the map being entered. A changed room invalidates async starts.
const fieldBuffers=new Map();
let currentField, fieldVersion=0, nextField=0, fieldTake=0;
function fadeField(){
  fieldVersion++;
  if(!currentField)return;
  const {source,amp}=currentField;
  amp.gain.setTargetAtTime(0,ctx.currentTime,.08);
  source.stop(ctx.currentTime+.45);
  currentField=null;
}
function fieldRecording(){
  const map=ambienceMap;
  if(!playing||!volume||ambienceZone==='under'||!recordings[map]||
     currentField||ctx.currentTime<nextField)return;
  const alt=recordings[map+'B']&&fieldTake++%2;
  const key=alt?map+'B':map;
  const cue=++fieldVersion;
  nextField=ctx.currentTime+random(15,27);
  if(!fieldBuffers.has(key)){
    const bytes=atob(recordings[key]), data=new Uint8Array(bytes.length);
    for(let i=0;i<bytes.length;i++)data[i]=bytes.charCodeAt(i);
    fieldBuffers.set(key,ctx.decodeAudioData(data.buffer).catch(()=>null));
  }
  fieldBuffers.get(key).then(buffer=>{
    if(!buffer||cue!==fieldVersion||!playing||!volume||ambienceZone==='under')return;
    const source=ctx.createBufferSource();
    const level=map==='town'? .15 :map==='blackwater'? .18 :.25;
    const amp=gain(pan(atmosphere,random(-.56,.56)),level);
    source.buffer=buffer;
    source.playbackRate.value=map==='town'?(alt?.39:.5):random(.87,1.02);
    source.connect(amp);
    source.onended=()=>{
      if(currentField?.source===source)currentField=null;
      source.disconnect();amp.disconnect();
    };
    currentField={source,amp};
    source.start(ctx.currentTime+.24);
  });
}

// Keep the wind outside. Move to shorter, darker ambience inside buildings
// and give each underground network its own distant sound sources.
export function setEnvironment(map,below,inside){
  if(!ctx||!playing)return;
  const zone=below?'under':inside?'indoors':'street';
  if(ambienceMap===map&&ambienceZone===zone)return;
  if(ambienceMap!==map){fadeField();nextField=fieldTake=0}
  else if(below)fadeField();
  ambienceMap=map;ambienceZone=zone;
  const t=ctx.currentTime;
  roomReturn?.gain.setTargetAtTime(below?.69:inside?.51:.36,t,.17);
  airFilter.frequency.setTargetAtTime(below?790:inside?2600:11200,t,.22);
  reflections.frequency.setTargetAtTime(below?2700:inside?3700:4900,t,.13);
  fieldRecording();
  clearTimeout(harborTimer);
  harborTimer=setTimeout(harbor,below?700:random(3500,8000));
}
function harbor() {
  if(!playing||!ctx) return;
  if(ctx.state==='running'&&volume>0) {
    const underground=ambienceZone==='under';
    fieldRecording();
    const {tone,air,foghorn,bell}=play(atmosphere,underground?.68:.18,1,random(-.76,.76));
    if(underground){
      const rate=random(.84,1.15);
      if(ambienceMap==='ashfield'){
        // Echoes of water pouring through a culvert, then a loose cover.
        air(0,3.8,.144,761,2040,1.25,.37,'bandpass',1.14);
        for(let i=0;i<7;i++){
          const t=.23+i*.37+random(0,.15),f=random(418,1172);
          tone(t,.14,.032,f,f*1.81);air(t+.006,.089,.077,3012,1203,.77);
        }
        bell(2.38,.19,167*rate,2.41);
      }else if(ambienceMap==='vesper'){
        // A row of pipes knocks in sequence before pressure bleeds off.
        for(const t of [0,.25,.48,1.66]){
          tone(t,.346,.081,75*rate,34);
          bell(t,.176,193*rate,.946);air(t,.171,.167,486,174,.75);
        }
        air(1.91,2.84,.137,470,2701,1.04,.51,'bandpass',.73);
      }else if(ambienceMap==='town'){
        // Water collecting in the crypt.
        for(const t of [0,.28,1.37]){
          tone(t,.21,.053,730*rate,1280*rate);
          air(t,.097,.089,1460,750,1.4);
        }
        bell(1.79,.12,232*rate,3);
      }else if(ambienceMap==='blackwater'){
        for(const n of [54,108.7,216])tone(0,5.3,.027,n*rate,n*rate*1.12,'sine',.64,1.54);
        air(.34,3.6,.095,230,550,.6,.46)
      }else{
        for(const t of [0,.82,1.56]){bell(t,.24,182*rate,1.76);air(t,.54,.12,320,81,1.15)}
        air(.38,3.21,.079,1800,540,1.7,.94)
      }
    }else if(ambienceMap==='vesper'){
      // Rain past a loose pane. Sometimes the abandoned piano sounds.
      air(0,5.88,.139,2201,1127,1.42,1.21,'bandpass',1.49);
      if(Math.random()<.55){
        for(const [t,n] of [[.43,220],[1.21,233.08],[3.04,110]]){
          bell(t,.34,n,3.8);tone(t,3.17,.032,n*.997,n*.996);
          air(t,.14,.08,370,92);
        }
      }else{
        tone(1,1.037,.031,288,201,'triangle',.19,.27);
        air(1.98,.31,.38,461,121);
        tone(1.991,.726,.129,104,39);bell(2.054,.126,319,2.91);
      }
    }else if(ambienceMap==='aquarium'){
      // The intake throbs beneath the glass. A distant tag answers it.
      air(0,6.2,.38,242,125,.71,1.1,'bandpass',1.6);
      tone(.43,5.2,.034,62,59,'sine',.86,1.4);
      for(const t of [1.13,3.26])tone(t,.49,.018,913,864,'sine',.056);
    }else if(ambienceMap==='mesa'){
      air(.1,4.9,.14,830,362,.66,.9,'bandpass',.75);
      tone(.64,3.74,.019,134,175,'triangle',.74,.82);
      for(const t of [1.25,1.44,1.89])tone(t,.21,.011,641,632);
    }else if(ambienceMap==='abbey'){
      air(0,5.08,.18,742,215,.74,1.06,'bandpass',1.1);
      for(const f of [98,146.83,232.94])tone(.39,5.94,.012,f,f*.998,'sine',1.42,.75);
    }else if(ambienceMap==='evergreen'){
      air(0,6.4,.18,437,1020,1.2,1.6,'bandpass',1.4);
      for(const t of [1.2,1.41,3.9,4.11])bell(t,.094,174,1.23);
    }else if(ambienceMap==='eden'){
      air(0,4.8,.1,3100,1750,1.29,1.3,'bandpass',1.2);
      for(const t of [.34,.6,.79,2.4,2.56])tone(t,.16,.025,1750,random(2000,3100),'sine',.036);
    }else if(ambienceMap==='ashfield'){
      if(ambienceZone==='indoors'){
        for(const t of [0,.717,2.26]){
          air(t,.28,.227,379,160,.95);
          tone(t,.61,.046,144,59);
          tone(t+.14,.81,.013,540,331,'triangle',.13);
        }
      }else if(Math.random()<.53){
        for(let i=0;i<3;i++){
          const k=i*.61;
          air(k,.341,.134,1565,653,2.53,.054);
          tone(k,.32,.026,671,467,'triangle',.046,.089);
        }
        air(.08,3.8,.089,3200,1790,1.04,.59,'bandpass',.63);
      }else{
        // A receding emergency vehicle several blocks away.
        for(let i=0;i<2;i++){
          const v=.031-i*.014;
          tone(i*2.94,2.02,v,319,687,'sine',.49,1.27);
          tone(i*2.94+1.47,1.41,v,688,320,'sine',.12,.61);
        }
      }
    }else if(ambienceMap==='town'){
      bell(0,.26,221,4.3);bell(1.94,.17,220.3,3.9);
    }else if(ambienceMap==='blackwater'){
      air(0,3.2,.11,322,1400,3,.76);
      tone(.35,2.3,.026,119,81,'triangle',.41);
    }else if(ambienceMap==='fortress'){
      // Let gusts through the trees announce the open ground. Inside, leave
      // enough space between generator cycles to hear the next climber.
      if(ambienceZone==='indoors'){
        const rate=random(.93,1.04);
        for(const f of [54,108,162])tone(0,4.3,.039*54/f,f*rate,f*rate*.989,'triangle',.53,.96);
        air(.08,3.98,.13,225,105,.72,.21,'bandpass',1.38);
        for(const t of [1.2,1.38,2.4])air(t,.156,.18,690,214,.71);
      }else{
        air(0,5.66,.19,1690,473,.59,.79,'bandpass',1.88);
        air(.77,3.8,.085,4180,1512,1.12,.58,'bandpass',1.4);
        for(const t of [1.16,1.38,1.55,2.7]){
          air(t,.16,.146,706,188,.98);tone(t,.21,.052,182,63,'triangle');
        }
      }
    }else if(Math.random()<.48) {
      foghorn(0,.21,random(.94,1.01),random(3.8,5.1));
    } else {
      // Distant container lashing creaks under the wind.
      const rate=random(.83,1.18);
      for(const [pitch,amplitude] of [[371,.009],[555,.005],[922,.0034],[1192,.0018]]) {
        tone(0,2.4,amplitude,pitch*rate,pitch*rate*.94,horn,.61);
      }
      air(.02,2.7,.029,1950,560,3,.65);
      air(1.33,.98,.045,450,170,.7);
    }
  }
  harborTimer=setTimeout(harbor,ambienceZone==='under'?random(4400,9200):random(12500,24000));
}

function wind(on) {
  if(on===playing) return;
  playing=on;
  const t=ctx.currentTime;
  atmosphere.gain.cancelScheduledValues(t);
  atmosphere.gain.setTargetAtTime(on?.51:0,t,on?.45:.09);
  if(on)previewSound();
  if(on)previewInfected();
  if(!on) {
    clearTimeout(harborTimer);
    fadeField();ambienceMap=ambienceZone=undefined;
    for(const s of breeze) s.stop(t+.62);
    breeze=[];
    return;
  }
  // Offset loop positions and slow, unrelated pressure cycles hide repetition.
  for(const [freq,amount,stereo,rate] of [[101,.31,-.3,.087],[325,.091,.42,.061],[760,.027,-.58,.129],[2010,.013,.19,.173]]) {
    const f=filter(pan(atmosphere,stereo),'bandpass',freq,1.35);
    const level=gain(f,amount);
    const src=ctx.createBufferSource();
    src.buffer=noise;src.loop=true;src.playbackRate.value=random(.77,1.21);
    src.connect(level);src.start(t,random(0,3.9));
    const swell=ctx.createOscillator();
    swell.frequency.value=rate;swell.connect(gain(level.gain,amount*.51));swell.start();
    breeze.push(src,swell);
  }
  for(const [freq,amount] of [[54.94,.012],[55.17,.009],[82.42,.006],[116.55,.0022]]) {
    const motor=ctx.createOscillator();
    motor.frequency.value=freq;motor.connect(gain(atmosphere,amount));motor.start();breeze.push(motor);
  }
  harborTimer=setTimeout(harbor,random(6500,12300));
}

export function setAudio(value=1,on=false) {
  volume=Number.isFinite(value)?clamp(value):1;
  if(!ctx&&!boot()) return;
  prepareAudio();
  if(ctx.state==='suspended'||ctx.state==='interrupted') ctx.resume().catch(()=>{});
  master.gain.setTargetAtTime(volume*.87,ctx.currentTime,.023);
  if(!on||!volume){stopSentries();stopFlyover()}
  if(!volume)stopRadio();
  wind(Boolean(on)&&volume>0);
}

// Compare the exact in-game mix without stacking previous previews.
let preview;
export function previewSound(type){
  if(preview){
    const now=ctx.currentTime;
    preview.amp.gain.cancelScheduledValues(now);
    preview.amp.gain.setTargetAtTime(0,now,.005);
    preview.source.stop(now+.03);
    sentries.delete('preview');
    preview=null;
  }
  if(!type)return;
  if(!Object.hasOwn(reports,type)&&type!=='assist'&&type!=='blast'&&type!=='launch')return false;
  const voice=sound(type,type==='assist'?.67:1,0,1,'preview');
  if(!voice)return false;
  preview=voice;
  const cleanup=voice.source.onended;
  voice.source.onended=()=>{cleanup?.();if(preview===voice)preview=null};
  return true;
}

// Reuse the material resolved for the visible chips. Across all four players
// there is at most one nearby contact accent per 95 ms. No extra scene query.
let lastSurface=-1;
export function playSurface(material,point,listener){
  if(!ctx||!listener||!point||!volume||ctx.state==='closed'||ctx.currentTime-lastSurface<.095)return false;
  const x=point.x-listener.x,z=point.z-listener.z,y=point.y-(listener.floor||0)-(listener.y||0)-1.5;
  const d=Math.hypot(x,y,z);
  if(!Number.isFinite(d)||d>=22||!Number.isFinite(listener.yaw))return false;
  lastSurface=ctx.currentTime;
  const pan=(x*Math.cos(listener.yaw)-z*Math.sin(listener.yaw))/Math.max(1,d);
  const {tone,air}=play(mix,.14,.63*(1-d/22),pan);
  const rate=random(.88,1.12);
  if(material==='metal'){
    tone(.029,.196,.123,1881*rate,1410*rate);
    tone(.032,.124,.077,3570*rate,3240*rate);
    air(.026,.065,.17,4340,1270,.78);
  }else if(material==='wood'){
    tone(.024,.126,.157,319*rate,111*rate,'triangle');
    air(.026,.115,.25,1890,420,.61);
  }else{
    air(.029,.061,.265,4810,1041,.84);
    air(.065,.092,.158,1560,398,.94);
  }
  return true;
}

export function setFeedbackVolume(value) {
  feedbackVolume=Number.isFinite(value)?clamp(value,0,1.5):1;
}
// Key the countdown and wave event to one playback. A skip may jump
// directly to the wave event without sending a final countdown frame.
let warnedWave=0;
export function warnWave(wave){
  if(!ctx||!volume||!(wave>warnedWave))return;
  warnedWave=wave;
  sound('airRaid');
}
export function resetWarnings(){
  warnedWave=0;
  lastCue.delete('klaxon');
  // Only leaving or finishing a match retires a warning mid-playback.
  for(const v of active)if(v.warning){
    const now=ctx.currentTime;
    v.amp.gain.cancelScheduledValues(now);
    v.amp.gain.setTargetAtTime(0,now,.025);
    v.source.stop(now+.15);
    active.delete(v);
  }
}
const spacing={swim:.38,klaxon:5,plank:.065,collapse:.1,kill:.065,melee:.11,slashHit:.11};
const urgent=new Set(['klaxon','airRaid','down','hurt','windup','shock','boss']);
const handling={load:.49,release:.68,seat:.81,lock:.65};
export function sound(type,level=1,stereo=0,character=1,device=0) {
  if(!ctx||volume<=0||level<=0||ctx.state==='closed') return;
  const now=ctx.currentTime;
  // Clear a little space for urgent team cues, gently restoring the
  // environment afterwards. Never turn up a paused or muted environment.
  if(playing&&urgent.has(type)){
    const bed=atmosphere.gain;
    bed.cancelScheduledValues(now);
    bed.setTargetAtTime(.24,now,.036);
    bed.setTargetAtTime(.51,now+.43,.26);
  }
  if(type==='assist'){
    const voice=sentryBurst(device,level,stereo);
    if(voice)return voice;
  }
  // Several impacts can arrive together in a single co-op snapshot.
  if(Object.hasOwn(spacing,type)){
    if(now-(lastCue.get(type)??-Infinity)<spacing[type])return;
    lastCue.set(type,now);
  }
  if(type==='hit'||type==='head'||type==='kill'||type==='slashHit'){
    if(feedbackVolume<=0)return;
    level*=feedbackVolume;
  }
  if(type==='growl') {
    if(now-lastGrowl<.37) return;
    lastGrowl=now;
  }
  if(type==='step'||type==='wade') {
    if(now-lastStep<.125) return;
    lastStep=now;
  }
  const rate=random(.961,1.046);
  const send=reports[type]?0:({klaxon:0,airRaid:0,radioOpen:0,radioClose:0,blast:.15,telephone:.43,ignition:.18,step:.08,wade:.34,swim:.26,land:.17,vault:.1,hit:0,kill:.035,head:0,melee:.08,slashHit:.045,click:0,down:.49,load:.05,release:.08,seat:.09,lock:.08,hurt:.19,pickup:.56,growl:.45,plank:.28,collapse:.38,gateHit:.11,gateStress:.12,gateBreach:.21,mend:.18})[type]??.78;
  const trim=({growl:.61,down:.72,wave:.86,clear:.74})[type]??1;
  const {bus,tone,air,latch,bell,boom,foghorn}=play(mix,send,clamp(level,0,1.65)*trim,stereo);
  // The caller computes attenuation and pan from world positions. Dull the
  // upper frequencies too, so distant reports sit behind the player's mix.
  const distance=clamp(1-level);
  if(reports[type]){
    const voice=voices[type];
    const report=sample(voice?voice[0]:type,bus,reports[type],voice?voice[1]:1,distance);
    if(report)return report;
    // Fallback for a missing clip or unavailable codec.
    const heavy=type==='breaker'||type==='volt'||type==='tempest';
    air(0,.071,.92,4600,820,.61,.001);
    air(0,heavy?.32:.19,2.1,heavy?310:470,138,.65,.002,'lowpass',.012);
    return;
  }
  switch(type) {
    case 'site-wash':case 'site-backwash':{
      const back=type==='site-backwash';
      latch(0,.68,.49);tone(.058,.55,.17,91,39,'triangle');
      air(.12,3.74,back?.95:.71,1250,295,.53,.32,'bandpass',1.63);
      air(.23,3.54,.29,4480,1790,.6,.72,'highpass',1.16);
      air(.31,3.82,1.3,185,92,.82,.46,'lowpass',1.88);
      for(let j=0;j<9;j++)air(.45+j*.33,.37,.23,random(550,1710),336,.8,.038);
      break;
    }
    case 'site-prime':case 'site-link':case 'site-triangle':{
      const n=type==='site-prime'?1:type==='site-link'?2:3;
      latch(0,.83,.69);
      tone(.03,.82,.091,106,447,'sawtooth',.12);
      for(let i=0;i<n;i++){
        bell(.12+i*.14,.38,[311,466,622][i],1.19);
        air(.14+i*.15,.36,.5,4200,738,.83,.004);
      }
      if(n>1){
        tone(.26,4,.065,62,61.74,'triangle',.03,.9);
        for(const t of [.28,.49,.54,1.83,2.63])air(t,.083,.32,5610,1760,.53);
      }
      break;
    }
    case 'site-ember':case 'site-deposit':
      air(0,.76,.28,371,1480,1.31,.1);bell(.08,.39,type==='site-ember'?294:440,1.48);
      break;
    case 'site-peal':
      // Inharmonic bronze partials. Each strike follows the swinging clapper.
      for(let i=0;i<5;i++){
        const t=.32+i*.84,strength=1-i*.165;
        air(t,.047,.63*strength,2380,770,1.55);
        for(const [hz,amp] of [[73.4,.18],[146.8,.16],[176.3,.086],[218.7,.07],[293.6,.09],[404,.045],[628,.021],[1082,.019]]){
          tone(t,5.9-3*hz/1082,amp*strength,hz*1.003,hz,'sine',.009);
        }
      }
      break;
    case 'radioOpen':
      if(dispatch(type,bus))break;
      // A relay click into a short burst of narrow-band receiver hiss.
      latch(0,.83,.72);
      air(.011,.183,.58,2600,1370,1.14,.006,'bandpass',.059);
      air(.019,.142,.27,980,1970,2.6,.012,'bandpass',.026);
      tone(.015,.105,.049,840,591,'triangle',.005,.019);
      break;
    case 'radioClose':
      if(dispatch(type,bus))break;
      // Brief courtesy chirp, then the squelch snaps shut.
      tone(0,.094,.121,1235,1226,'sine',.006,.047);
      tone(.063,.105,.11,936,926,'sine',.004,.051);
      air(.123,.104,.53,2090,3070,1.22,.003,'bandpass',.034);
      latch(.17,.63,.61);
      break;
    case 'airRaid':
      if(sample('airRaid',bus,.83,1))break;
      // Keep the full sweep even on a cold start without MP3 decoding.
      foghorn(.08,1.2,.98,9.6);
      for(const [pitch,weight] of [[1,.13],[1.006,.055]]){
        const motor=tone(0,9.8,weight,146*pitch,432*pitch,voice,1.5,3.8);
        motor.frequency.cancelScheduledValues(now+.01);
        motor.frequency.exponentialRampToValueAtTime(432*pitch,now+2.3);
        motor.frequency.setValueAtTime(432*pitch,now+3.1);
        motor.frequency.exponentialRampToValueAtTime(91*pitch,now+9.65);
      }
      break;
    case 'winch':
      air(0,.32,.22,420,172,1.8,.04);
      tone(.02,.3,.056,143,212,'triangle',.032);
      for(const t of [0,.13,.24])latch(t,.48,.68);
      break;
    case 'bridgeLock':
      latch(0,.82,.58);
      tone(.012,.33,.42,119,47,'triangle');
      air(.01,.36,.69,480,130,.92);
      bell(.055,.3,358,.54);
      break;
    case 'tapeSignal':
      air(0,.21,.18,2700,930,1.38);
      tone(.04,.19,.11,740,718,'triangle');
      tone(.24,.27,.12,552,529,'triangle');
      break;
    case 'tape': {
      // Worn capstan, a little wow, then the missing answer to roll call.
      // Keep the whole cue on the existing in-game mix and reverb bus.
      latch(0,.77,.69);
      air(.072,1.32,.15,2800,1100,1.18,.04,'bandpass',.65);
      tone(.036,.87,.052,82,107,'triangle',.12,.42);
      const motif=[[392,294,246],[294,246,392],[246,392,294]][character]||[];
      motif.forEach((f,j)=>{
        const t=.2+j*.245;
        tone(t,.36,.126,f*1.024,f*.982,'triangle',.024,.068);
        tone(t+.019,.43,.069,f*.5,f*.486,'sine',.046,.056);
      });
      if(device){
        bell(.99,.56,493,1.1);bell(1.17,.73,587,1.25);
        tone(1.22,1.21,.14,141,74,'sine',.12,.38);
      }
      latch(1.27,.46,.8);
      break;
    }
    case 'telephone':
      // Two slightly detuned bells, the spring striker rubbing before it catches.
      for(const t of [0,1.77]){
        air(t,.39,.094,3490,1270,1.8,.043);
        for(let j=0;j<8;j++){
          const k=t+j*.077;
          bell(k,.43,j%2?1113:931,.263);
          tone(k,.073,.017,288,227,'triangle');
        }
      }
      latch(2.58,.36,.62);break;
    case 'ignition':
      latch(0,.83,.74);latch(.222,.68,.616);
      for(let j=0;j<8;j++){
        const k=.228+.117*j;
        tone(k,.181,.129,124+6*j,38,'triangle');
        air(k,.136,.29,573,95,1.4,.016);
      }
      tone(.238,1.12,.077,43,94,'triangle',.09,.47);
      air(1.25,.97,.46,2307,161,.75,.024);
      latch(1.38,1,.53);latch(2.86,.8,.76);
      tone(2.86,.77,.104,87,27,'sine');break;
    case 'rubble':
      sample('rubble',bus,.91,random(.83,.97),distance);
      sample('blast',bus,.42,.63,distance,.12);
      air(.03,2.6,1.8,248,47,.62,.10,'lowpass');
      break;
    case 'crumble':
      sample('collapse',bus,.69,.71,distance);
      sample('plank',bus,.54,.68,distance,.96);
      sample('collapse',bus,.8,.81,distance,1.7);
      tone(0,2.85,.33,53,35,'triangle',.81,.55);
      break;
    case 'breachWall':
      sample('rubble',bus,.44,random(1.29,1.58),distance);
      break;
    case 'fence':
      latch(.013,.57,1.4);latch(.13,.53,1.6);bell(.13,.032,1185,.3);
      break;
    case 'scramble':
      sample('vault',bus,.63,.84,distance);sample('growl',bus,.25,.95,distance,.28);
      break;
    case 'toss':
      air(.01,.29,.42,480,1640,1,.071);latch(.01,.18,1.1);break;
    case 'launch':
    {
      const clip=sample('blast',bus,.52,1.41,distance);
      air(.012,.79,.86,2380,143,.72,.02);
      return clip?{source:clip.source,amp:bus}:false;
    }
    case 'beacon':
      for(let i=0;i<3;i++)bell(i*.14,.092,i===1?924:1232,.22);
      break;
    case 'lift':
      bell(0,.79,712,1.51);bell(.285,.668,535,1.66);
      air(.253,.9,.471,320,967,.82,.12,'bandpass',.19);
      latch(.21,.318,.534);latch(.98,.514,.612);
      break;
    case 'thunder':
      for(const [t,vol] of [[0,.326],[.32,.251],[1.27,.194]]){
        air(t,3.73,vol,257,61,.61,.085);
        tone(t,2.18,vol*.229,84,31,'sine',.076,.14);
      }
      break;
    case 'register':
      for(let i=0;i<character;i++)bell(.76+i*.59,.625,1115,1.703);
      break;
    case 'brakes':
      air(0,.95,.43,490,1250,1.11,.28);
      for(const j of [-2,2])tone(.054,.78,.071,334+j,321+j,horn,.041,.274);
      latch(.86,.63,.481);
      break;
    case 'breach':
      air(0,.68,.49,430,75,.86,.016);latch(.015,.54,.54);latch(.157,.35,.66);
      bell(.16,.085,168,.81);air(.19,.42,.31,3300,440,1.8,.021);
      break;
    case 'assist':
      latch(0,.36,1.2);air(0,.132,.71,2010,167);tone(.004,.16,.33,182,49,'triangle');
      break;
    case 'deployed':
      latch(0,.66,.76);latch(.14,.42,1.26);bell(.23,.094,794,.15);bell(.30,.088,1150,.23);
      break;
    case 'land':
      if(!sample(type,bus,.46,rate,distance))air(0,.33,1.14,540,91,.65);
      break;
    case 'vault':
      if(!sample(type,bus,.53,rate,distance))air(0,.54,.31,530,1510,.82,.093);
      break;
    case 'load':
    case 'release':
    case 'seat':
    case 'lock':
      if(!sample(type,bus,handling[type],character*random(.98,1.02),distance))latch(0,.77,character);
      break;
    case 'melee':
      // The cloth whisper precedes the sweep. Only a confirmed contact
      // triggers the second, heavier sound on the hit feedback channel.
      air(0,.16,.37,1280,346,.69,.017);
      air(.024,.29,1.46,231,1460,.86,.084);
      air(.088,.18,.89,2680,310,.83,.029);
      tone(.058,.23,.12,269,72,'sine',.054);
      break;
    case 'slashHit':
      if(!sample('hit',bus,.84,.78,0,.124))air(.124,.085,1.21,3020,730,.71);
      tone(.12,.246,.44,179,44,'triangle');
      air(.126,.18,1.2,791,210,.72);
      air(.148,.097,.38,2180,445,1.1);
      break;
    case 'hit':
      // Keep the short dry crack clear of the initial report, even in bursts.
      if(!sample(type,bus,.65,rate,0,.039))air(.039,.041,.92,4200,1750,.78,.001);
      tone(.038,.084,.14,279,91,'triangle');
      break;
    case 'head':
      if(!sample(type,bus,.63,random(.99,1.01),0,.033))bell(.033,1.15,2349,.18);
      tone(.034,.132,.21,222,69,'triangle');
      break;
    case 'kill': {
      // Six short ascending intervals. The note is capped, so sustained
      // streaks stay in the same register and never turn into a high whine.
      const pitch=[1,1.0595,1.1225,1.1892,1.2599,1.3348][clamp((character|0)-1,0,5)];
      const at=device==='melee'?.172:.076;
      tone(at,.19,.27,166,56,'triangle');
      air(at,.098,.34,1251,388,.72);
      if(!sample('kill',bus,.74,pitch,0,at+.014)){
        bell(at+.014,.93,659*pitch,.22);bell(at+.077,.97,988*pitch,.24);
      }
      break;
    }
    case 'hurt':
      sample('gasp',bus,.4,random(.96,1.09));
      air(0,.4,.76,1324,126,.58);
      tone(0,.42,.36,143,42,'triangle');
      tone(.027,.36,.13,106*rate,64,voice,.048);
      air(.073,.44,.32,2500,950,1.73,.023);
      break;
    case 'down':
      boom(0,.72,.62);
      tone(.01,2.63,.078,1470,983,'sine',.081);
      for(const t of [.11,.84,1.62]){
        tone(t,.29,.43,83,44);tone(t+.18,.32,.27,76,43);
      }
      break;
    case 'pickup':
      latch(0,.44,1.44);
      bell(.009,.85,493.88,.32);bell(.068,.86,739.99,.49);bell(.137,.78,987.77,.57);
      break;
    case 'chapel':
      // Bell modes, including two closely spaced partials for a beating ring.
      for(const [hz,amount,duration] of [[146,.106,1.59],[291,.116,1.54],[293,.054,1.41],[348,.068,1.24],[440,.048,1.16],[584,.087,1.08],[879,.043,.84],[1221,.046,.58],[1623,.024,.42]]){
        const s=ctx.createOscillator(),ring=gain(bus,0),g=ring.gain;
        s.frequency.value=hz;
        g.setValueAtTime(0,now);
        g.linearRampToValueAtTime(amount,now+.008);
        g.exponentialRampToValueAtTime(amount*.013,now+duration-.07);
        g.linearRampToValueAtTime(0,now+duration);
        s.connect(ring);
        s.start(now);s.stop(now+duration);
      }
      air(0,.18,.34,2000,700,.65,.001);
      break;
    case 'siren':
      // A paired blast from an industrial warning klaxon.
      for(const t of [0,.72]){
        tone(t,.77,.135,227,249,voice,.075,.32);
        tone(t,.74,.102,271,297,voice,.069,.33);
        air(t,.73,.063,1500,1940,.83,.07,'bandpass',.34);
      }
      break;
    case 'horn':
      foghorn(0,1.7,.94,1.54);
      break;
    case 'wave':
      boom(0,.55,.72);
      foghorn(.012,.71,1,2.55);
      tone(.001,1.87,.115,365,441,'triangle',.44,.14);
      tone(.48,1.97,.046,446,438,'sine',.29,.13);
      air(.011,1.99,.19,350,1220,1.54,.43);
      break;
    case 'clear':
      for(const [i,note] of [220,329.63,440,554.37,659.26].entries()) bell(.12*i,.73,note,1.7);
      tone(0,2.1,.13,110,109.84,'triangle',.16,.42);
      break;
    case 'boss':
      if(sample('boss',bus,.7,rate)) {
        tone(.02,1.8,.16,96,36,'sine',.024,.32);
        break;
      }
      boom(.02,.64,.93);
      for(const f of [57,84,116])tone(.03,2.4,.11,f*1.4,f*.61,voice,.16,.64);
      air(.07,1.6,.34,2400,200,.5,.088);
      break;
    case 'windup':
      for(const i of [0,1,2,3])bell(i*.38,.36,185+i*81,.58);
      tone(0,1.58,.17,54,432,'triangle',.76,.2);
      air(.25,1.31,.24,204,3290,1.3,.86);
      break;
    case 'klaxon':{
      // Play the evacuation recording dry and at fixed pitch, squad-wide.
      if(sample('klaxon',bus,1.29,1))break;
      // A codec failure must still leave the team an audible warning.
      for(const at of [0,.89]){
        for(const [hz,weight] of [[178,.225],[181,.105],[356,.109],[534,.055],[712,.024]]){
          const voice=tone(at,.87,weight,hz*.76,hz,'sine',.084,.37);
          voice.frequency.cancelScheduledValues(now+at+.001);
          voice.frequency.exponentialRampToValueAtTime(hz,now+at+.15);
          voice.frequency.linearRampToValueAtTime(hz*1.015,now+at+.48);
          voice.frequency.exponentialRampToValueAtTime(hz*.7,now+at+.86);
        }
        air(at,.56,.066,620,1190,1.4,.07);
      }
      break;
    }
    case 'blast':{
      // E1 has its own low-end rumble. Preserve the original pitch and decay.
      const explosion=sample('explosion',bus,.69,1,distance);
      if(explosion)return explosion;
    }
      // Fall through to the old effect only while the clip is unavailable.
    case 'shock':
      if(sample('blast',bus,.84,rate*(type==='shock'?1.13:.87),distance)) {
        if(type==='shock')bell(.14,.32,172,.9);
        else tone(.1,1.32,.11,73,28,'sine',.05,.11);
        break;
      }
      boom(0,.92,.92);boom(.083,.65,.83);
      air(0,.5,.89,3100,241,.53);
      tone(.05,.76,.19,182,33,'triangle');
      bell(.14,.18,172,.9);break;
    case 'forge':
      latch(0,.6,.7);air(.01,.54,.43,430,3400,1.35,.27);
      for(const [i,f] of [330,440,554,660,880].entries())bell(.21+i*.058,.54,f,.79);
      break;
    case 'gateHit':
    case 'gateStress':
    case 'gateBreach':{
      const broken=type==='gateBreach';
      // The original recording already includes a stone room tail.
      // Never schedule later impacts during a lull or after a repair.
      if(sample(type,bus,broken?1.1:.88,random(.932,1.047),distance))break;
      if(sample(broken?'collapse':'plank',bus,.87,.81,distance))break;
      tone(0,.31,.46,132,43,'triangle');
      air(.022,.245,.33,1170,216,.74,.007);
      break;
    }

    case 'glass':
      air(0,.57,.52,5620,1400,1.3);
      for(let i=0;i<13;i++){
        const f=random(1400,5900);
        tone(random(.01,.46),.17,.046,f,f*.82);
      }
      break;
    case 'plank':
    case 'collapse':
    case 'mend':
      if(sample(type,bus,type==='collapse'?1:.79,random(.89,1.07),distance))break;
      for(const t of [0,.041,.083])air(t,.12,.44,2400*rate,360,.6);
      tone(0,.21,.32,145,54,'triangle');latch(.03,.35,.63);break;
    case 'growl': {
      if(sample(type,bus,.89,random(.84,1.12),distance))break;
      // Irregular vocal folds through two moving vowel formants.
      const t=now,duration=random(.74,1.42),f=random(62,104);
      const throat=filter(bus,'bandpass',478,3.8),nasal=filter(gain(bus,.63),'bandpass',1280,4.9);
      throat.frequency.setValueAtTime(random(342,582),t);
      throat.frequency.linearRampToValueAtTime(random(568,786),t+duration*.4);
      throat.frequency.exponentialRampToValueAtTime(319,t+duration);
      const fold=envelope(throat,t,duration,.58,.075,duration*.22);
      fold.connect(nasal);
      const flutter=ctx.createOscillator();flutter.frequency.value=random(17,34);
      const detune=gain(fold.gain,.095);
      // Limit the modulation to the middle of the phrase.
      detune.gain.setValueAtTime(0,t);detune.gain.linearRampToValueAtTime(.095,t+.095);
      detune.gain.exponentialRampToValueAtTime(.0002,t+duration*.8);
      flutter.connect(detune);flutter.start(t);flutter.stop(t+duration);
      for(const r of [1,.997,.51]){
        const vocal=ctx.createOscillator();vocal.setPeriodicWave(voice);
        vocal.frequency.setValueAtTime(f*r,t);
        vocal.frequency.exponentialRampToValueAtTime(f*r*1.46,t+.126);
        vocal.frequency.exponentialRampToValueAtTime(f*r*.73,t+duration*.91);
        flutter.connect(gain(vocal.frequency,random(2.7,6.3)));
        vocal.connect(fold);vocal.start(t);vocal.stop(t+duration+.003);
      }
      air(0,duration,.38,860,348,1,.088,'bandpass',duration*.17);
      air(.06,duration*.77,.13,3100,866,1.25,.06,'bandpass',duration*.13);
      break;
    }
    case 'swim': {
      const plunge=random(.86,1.13);
      air(0,.17,.29,1160*plunge,260,.72,.006);
      air(.053,.35,.16,3250*plunge,610,.73,.027);
      air(.23,.22,.09,1850,380,.62,.038);
      for(let i=0;i<5;i++){
        const f=random(205,860);
        tone(.058+i*.037,.063,.033,f,f*1.72);
      }
      break;
    }
    case 'wade':
      sample('step',bus,.13,random(.83,1));
      air(0,.19,.33,1080,270,.77,.008);
      air(.032,.23,.19,4710,1660,.81,.013);
      for(let i=0;i<4;i++){
        const f=random(400,1330);
        tone(.042+i*.029,.054,.031,f,f*1.88);
      }
      break;
    case 'step': {
      // The same four low-latency recordings supply the weight of a stride.
      // Surface details sit above them, with a quieter sole on carpet or turf.
      const soft=character==='snow'||character==='carpet'||character==='grass';
      const sole=soft?filter(bus,'lowpass',character==='grass'?2150:1050,.69):bus;
      const played=sample(type,sole,soft?.178:.235,random(.88,1.08));
      if(character==='wood'){
        tone(0,.132,.136,194*rate,105*rate,'triangle');
        tone(.017,.078,.043,359*rate,306*rate);
      }else if(character==='metal'){
        tone(.006,.172,.082,405*rate,319*rate);
        tone(.014,.152,.05,1039*rate,978*rate);
      }else if(character==='tile'){
        air(0,.065,.182,3140,1176,1.1);
        tone(.044,.083,.043,460*rate,288*rate,'triangle');
      }else if(character==='grass'||character==='carpet'){
        air(0,.188,.25,944,270,.75,.006);
        if(character==='grass')air(.028,.16,.128,3370,905,.63,.019);
      }else if(character==='snow'){
        air(0,.26,.26,1240,290,.8,.016);
        for(const at of [.012,.055,.097])air(at,.094,.098,random(2160,3280),1120,.88);
      }else if(character==='gravel'){
        for(const at of [0,.019,.051,.084])air(at,.063,.169,random(2260,4930),1210,.87);
      }
      if(played)break;
      tone(0,.15,.109,117*rate,51,'triangle');
      air(0,.169,.26,618*rate,130,.65);
      air(.013,.161,.086,2800*rate,920,1.05);
      air(.052,.155,.071,1090,520,.89);
      break;
    }
    case 'click':
      tone(0,.065,.105,917,463,'triangle');
      air(0,.036,.17,3560,1750,1.3);
      break;
  }
}

// The field guide and world share the same performances. Synthetic vocal
// folds are a last resort for an unavailable recording or decoder.
let infectedPreview;
function infectedVoice(kind,act,level,stereo,distance){
  const alarm=kind==='wretch'&&act==='rage';
  const {bus,now,air,tone,boom}=play(alarm?foreground:mix,roomSend?0:.15+.3*distance,level,stereo);
  if(roomSend)bus.connect(gain(roomSend,(alarm?.92:.46)+distance*.71));
  if(alarm){
    // Briefly duck the world under the scream. Both paths share the master
    // volume and limiter. Never change the user's volume or unmute them.
    const f=mix.gain;
    f.cancelScheduledValues(now);
    f.setTargetAtTime(.47,now,.022);
    f.setTargetAtTime(1,now+1.12,.33);
  }
  const pitch=random(.963,1.03);
  const idle=act==='spawn'||act==='sleep'||act==='prowl';
  const tail=1-.64*distance;
  // Two vocal folds detuned by an uneven interval and driven through
  // shifting formants. Ramp every source to silence before stopping it.
  function cry(at,duration,base,peak,end,formant,gainLevel,flutter){
    const t=now+at;
    const throat=filter(bus,'bandpass',formant,2.24);
    const mouth=filter(gain(bus,.48*tail),'bandpass',formant*2.7,3.53);
    throat.frequency.setValueAtTime(formant*.7,t);
    throat.frequency.exponentialRampToValueAtTime(formant*1.3,t+duration*.37);
    throat.frequency.exponentialRampToValueAtTime(formant*.63,t+duration);
    const amp=envelope(throat,t,duration,gainLevel,.043,duration*.42);
    amp.connect(mouth);
    const wobble=ctx.createOscillator();
    wobble.frequency.setValueAtTime(flutter,t);
    wobble.frequency.linearRampToValueAtTime(flutter*.72,t+duration);
    wobble.start(t);wobble.stop(t+duration);
    for(const f of [1,.508]){
      const fold=ctx.createOscillator();fold.setPeriodicWave(voice);
      fold.frequency.setValueAtTime(pitch*f*base,t);
      fold.frequency.exponentialRampToValueAtTime(pitch*f*peak,t+duration*.23);
      fold.frequency.exponentialRampToValueAtTime(pitch*f*end,t+duration*.87);
      wobble.connect(gain(fold.frequency,base*f*.068));
      fold.connect(amp);fold.start(t);fold.stop(t+duration+.006);
    }
    air(at,duration,.29*gainLevel*tail,formant*2.1,formant,.91,.036,'bandpass',duration*.44);
  }
  // Air pockets opening in wet tissue, from a single small pop to
  // the accelerating rattle just before the sacs rupture.
  function gurgle(offset,spacing,n,rate){
    for(let i=0;i<n;i++){
      const at=offset+spacing*i*(1-.41*i/n),hz=random(161,297)*rate;
      tone(at,.106,.129,hz*.68,hz*1.94,'sine',.011);
      air(at,.132,.25*tail,1530,258,.83);
    }
  }
  if(kind==='wretch'){
    const call=idle?'mourn':act==='pursuit'||act==='hush'?act:'shriek';
    if(sample(call,bus,1,call==='shriek'?random(.986,1.008):pitch,distance))return bus;
    if(idle||call!=='shriek'){
      // Two airy, uneven intakes are the only sound before it wakes.
      cry(0,.58,209,258,135,496,.22,6);
      cry(.68,.98,187,242,112,543,.27,5.42);
      air(.38,.5,.17*tail,670,2520,1.35,.26);
    }else{
      cry(.018,1.19,224,761,218,941,.52,17);
      cry(.085,1.36,174,486,123,637,.29,9);
      sample('growl',bus,.29,pitch*1.39,distance);
      air(0,.44,.42*tail,360,2960,.63,.071);
    }
  }else if(kind==='quill'){
    if(idle)sample('growl',bus,.58,pitch*1.48,distance);
    else if(act==='release')air(0,.26,.78*tail,4600,680,.94);
    else cry(.01,1.08,310,920,555,1820,.45,15);
  }else if(kind==='canker'){
    if(idle){
      sample('growl',bus,.68,pitch*.83,distance);
      gurgle(.08,.22,4,.79);
    }else if(act==='impact'){
      sample('hit',bus,.5,pitch*.61,distance);
      air(.01,.8,.59*tail,3440,1390,.72,.019,'bandpass',.42);
      gurgle(.012,.116,5,1.16);
    }else if(act==='release'){
      air(0,.36,.86*tail,895,3130,.84);
      cry(0,.24,239,270,59,622,.41,22);
    }else{
      // A bubbling intake crescendos before the projectile leaves the sac.
      cry(.01,1.22,101,187,265,627,.46,13);
      gurgle(.1,.206,9,1.03);
      air(.19,1.15,.51*tail,585,2870,1.1,.69,'bandpass',.18);
    }
  }else if(kind==='blister'){
    if(act!=='burst'&&sample(idle?'blister':'swell',bus,1,pitch,distance))return bus;
    if(act==='burst'){
      boom(0,.78,.94);
      air(.08,.71,.55*tail,910,89,.66,.015,'lowpass',.055);
      for(let n=0;n<4;n++){
        const at=.16+.113*n;
        air(at,.23,.23*tail,1140+210*n,380,.68);
        tone(at,.086,.07*tail,554-66*n,137,'sine');
      }
      air(.014,.69,.92*tail,3420,275,.64,.018,'bandpass',.121);
      sample('hit',bus,.66,.53*pitch,distance);
      if(!sample('blister',bus,.42,.78,distance))gurgle(.06,.097,7,.94);
    }else{
      cry(0,idle?1.28:.93,56,idle?73:154,idle?37:213,277,.46,22);
      gurgle(.016,idle?.27:.141,idle?4:9,idle?.67:1.02);
      if(!idle)air(.1,.85,.32*tail,442,3170,.89,.48,'bandpass',.17);
    }
  }else if(kind==='skitter'){
    const call=idle?'skitter':act==='preview'?'leap':act;
    if(sample(call,bus,1,pitch,distance)){
      if(act==='pin')sample('hit',bus,.57,.59,distance);
      return bus;
    }
    if(act==='pin'){
      boom(0,1.53,.5);sample('growl',bus,.56,pitch*1.16,distance);
      cry(0,.72,182,152,86,509,.37,31);
    }else if(act==='leap'){
      air(0,.47,.72*tail,831,3225,.94,.06,'bandpass',.064);
      cry(0,.53,118,338,112,968,.44,32);
    }else{
      // Three dry clicks then a tight intake before the jump.
      for(const at of [0,.151,.223]){
        tone(at,.076,.19,988*pitch,112,'triangle');
        air(at,.124,.48*tail,3125,636,1.42);
      }
      cry(.132,idle?.81:.43,86,idle?136:226,77,824,.45,29);
      if(!idle)air(.12,.45,.4*tail,980,3216,.71,.28);
    }
  }else if(kind==='reel'){
    if(sample(idle?'reel':act==='pull'?'pull':'cast',bus,1,pitch,distance)){
      if(act==='pull')sample('hit',bus,.31,.66,distance);
      return bus;
    }
    if(act==='pull'){
      air(0,.28,.66*tail,3228,297,.72);
      tone(.018,.51,.33,371,53,'triangle');
      sample('hit',bus,.46,.72,distance);
      cry(.03,.78,89,79,41,227,.41,24);
    }else{
      // A double glissando, like overstretched tendons twisting together.
      const n=idle?1.18:.82;
      cry(0,n,127,197,idle?119:377,592,.37,11.2);
      for(const f of [1,1.047])tone(.015,n,.108,207*f*pitch,(idle?347:621)*f,'triangle',n*.56,n*.16);
      air(0,n,.26*tail,314,1643,1.95,.34,'bandpass',n*.26);
    }
  }else if(kind==='breaker'){
    if(sample(kind,bus,1,pitch,distance))return bus;
    for(const at of [0,.31,.56]){
      boom(at,1.29,.45);
      air(at,.31,.36*tail,2511,178,.86);
    }
    cry(.012,1.42,56,87,34,236,.52,24);
  }else if(kind==='brood'){
    if(sample(kind,bus,1,pitch,distance))return bus;
    cry(.006,1.26,169,353,178,614,.36,12);
    cry(.14,1.46,126,268,75,481,.29,17);
    gurgle(.16,.174,9,.61);
  }else if(kind==='maw'){
    if(sample(kind,bus,1,pitch,distance))return bus;
    // Deep suction with a rasp that climbs as the ground closes in.
    air(0,1.62,.71*tail,210,1786,1.24,.88,'bandpass',.37);
    tone(0,1.64,.26,48,101,'sine',.51,.52);
    cry(.043,1.67,54,62,193,382,.54,20);
  }else{
    const rate=kind==='brute'?.64:kind==='runner'?1.19:kind==='sprinter'?1.4:1;
    const call=kind==='walker'?(act==='snarl'?'snarl':'moan'):kind;
    if(sample(call,bus,1,pitch,distance))return bus;
    if(!sample('growl',bus,.88,pitch*rate,distance))cry(0,1.07,76*rate,109*rate,52*rate,479,.44,19);
  }
  return bus;
}

export function previewInfected(kind,act='preview'){
  if(infectedPreview){
    infectedPreview.gain.setTargetAtTime(0,ctx.currentTime,.007);infectedPreview=null;
  }
  if(!kind||!ctx||!volume||ctx.state==='closed')return false;
  if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  infectedPreview=infectedVoice(kind,act,.89,0,0);
  return true;
}

export function playInfected(e,p,act=e.act){
  if(!ctx||!volume||!p||ctx.state==='closed')return;
  const spatial=spatialVoice(e,p,act);
  if(!spatial||!playing&&!spatial.alert)return;
  const {level,stereo,distance}=spatial;
  const voice=infectedVoice(e.strain||e.kind,act,level,stereo,distance);
  return ()=>voice.gain.setTargetAtTime(0,ctx.currentTime,.015);
}
