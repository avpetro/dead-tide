// Compact positional schema negotiated once at join. Older clients continue
// to use the original named messages. No client clock is trusted for gameplay.
const flags=['fire','tap','load','aim','sprint','crouch','jump','use','buy','deploy','switch'];
export function packInput(m){
  let mask=0;
  for(let k=0;k<flags.length;k++)if(m[flags[k]])mask|=1<<k;
  const out=[2,m.round,m.seen,m.seq,mask,m.f||0,m.r||0,m.yaw||0,m.pitch||0];
  if(m.slot||m.item)out.push(m.slot||0);
  if(m.item)out.push(m.item);
  return out;
}
export function unpackInput(a){
  if(!Array.isArray(a)||a.length<9||a.length>11||a[0]!==2)return null;
  const [,round,seen,seq,bits,f,r,yaw,pitch,slot,item]=a;
  if(![round,seen,seq,bits].every(Number.isSafeInteger)||bits<0||bits>=1<<flags.length||
      ![f,r,yaw,pitch].every(Number.isFinite))return null;
  const m={type:'input',round,seen,seq,f,r,yaw,pitch,slot,item};
  for(let k=0;k<flags.length;k++)m[flags[k]]=!!(bits&(1<<k));
  return m;
}

// A room retains one baseline per socket until that peer can receive
// another frame. Detach mutable simulation state, but skip serializing
// the horde twice. encodeHorde already returned fresh, scalar-only rows.
export function roomSnapshot(state,rows){
  const world=JSON.parse(JSON.stringify({...state,enemies:null}));
  world.enemies=rows;
  return world;
}

// Hot columns are packed in a single word. Rare keys stay named so inventory,
// mission and future event data travel unchanged across versions.
const playerKeys=['x','z','y','vx','vz','vy','yaw','pitch','speed','ack','hp','aim','floor','crouch','swap','reload','cooldown','ledge','revive','vault','loadout','reloadSeq','gun','points','kitReady','queuedJump'];
const gameKeys=['frame','age','timer','left','alarm','pressure','operation','breach','buffs','items','flying','supports','lures','signals','repair'];
const dictionary=keys=>new Map(keys.map((v,n)=>[v,n]));
const players=dictionary(playerKeys),world=dictionary(gameKeys);
function tuple(change,keys){
  const a=[0];let rare;
  for(const key in change){
    const n=keys.get(key);
    if(n!==undefined)a[0]|=1<<n;
    else (rare??={})[key]=change[key];
  }
  let mask=a[0];
  while(mask){
    const low=mask&-mask;
    a.push(change[(keys===players?playerKeys:gameKeys)[31-Math.clz32(low)]]);
    mask^=low;
  }
  if(rare)a.push(rare);
  return a;
}
function fields(a,keys){
  let mask=a[0],i=1;
  const patch={};
  while(mask){
    const low=mask&-mask;
    patch[keys[31-Math.clz32(low)]]=a[i++];
    mask^=low;
  }
  return i===a.length?patch:Object.assign(patch,a[i]);
}
export function packFrame(msg){
  if(msg.type!=='delta')return msg;
  const a=[2,msg.base,tuple(msg.update,world),msg.squad.map(q=>tuple(q,players)),msg.rows];
  if(msg.events.length)a.push(msg.events);
  return a;
}
export function unpackFrame(msg){
  if(!Array.isArray(msg))return msg;
  if(msg[0]!==2||msg.length<5||msg.length>6)throw Error('Unexpected game update');
  return {type:'delta',base:msg[1],update:fields(msg[2],gameKeys),squad:msg[3].map(q=>fields(q,playerKeys)),
    rows:msg[4],events:msg[5]||[]};
}
