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

// The server rounds positions and animation to thousandths. On the ordered
// socket, encode changes in those units relative to the last *sent* frame.
// Keep uncommon rows (spawns, effects, mutations) in the JSON tail. A skip
// advances over a despawn without having to resend the remaining actor IDs.
const utf8=new TextEncoder(),text=new TextDecoder();
const skip=254,literal=255;
export function compactPacket(msg,base,world){
  if(msg.type!=='delta')return JSON.stringify(msg);
  const before=base.enemies,after=world.enemies;
  const bytes=new Uint8Array(4+before.length+after.length*25),extra=[];
  let cursor=4,j=0;
  for(const a of after){
    while(j<before.length&&before[j][0]<a[0]){bytes[cursor++]=skip;j++}
    const old=before[j];
    if(!old||old[0]!==a[0]||a.length!==11||old.length!==11||old[1]!==a[1]||old[10]!==a[10]){
      bytes[cursor++]=literal;extra.push(a);continue;
    }
    const start=cursor++;
    let mask=0;
    for(let k=2;k<=9;k++){
      if(a[k]===old[k])continue;
      const diff=Math.round((a[k]-old[k])*1000);
      if(!Number.isFinite(diff)||Math.abs(diff)>1048575||a[k]==null||old[k]==null||
        Math.round(old[k]*1000+diff)/1000!==a[k]){mask=literal;break}
      mask|=1<<(k-2);
      let v=(diff<<1)^(diff>>31);
      while(v>=128){bytes[cursor++]=(v&127)|128;v>>>=7}
      bytes[cursor++]=v;
    }
    if(mask>=skip){
      bytes[start]=literal;cursor=start+1;extra.push(a);continue;
    }
    bytes[start]=mask;j++;
  }
  const json=utf8.encode(JSON.stringify(packFrame({...msg,rows:extra})));
  const out=new Uint8Array(cursor+json.length);
  out.set(bytes.subarray(0,cursor));out.set(json,cursor);
  new DataView(out.buffer).setUint32(0,cursor,true);
  return out.buffer;
}

export function readPacket(data,base){
  if(typeof data==='string')return unpackFrame(JSON.parse(data));
  const bytes=new Uint8Array(data),end=new DataView(data).getUint32(0,true);
  if(!base||end<4||end>=bytes.length)throw Error('Invalid motion packet');
  const msg=unpackFrame(JSON.parse(text.decode(bytes.subarray(end))));
  if(msg.base!==base.frame)return msg; // restoreFrame requests a keyframe.
  const rows=[],old=base.enemies;
  let j=0,l=0,i=4;
  while(i<end){
    const mask=bytes[i++];
    if(mask===skip){if(++j>old.length)throw Error('Invalid actor skip');continue}
    if(mask===literal){
      if(!Array.isArray(msg.rows[l]))throw Error('Missing actor');
      rows.push(msg.rows[l++]);continue;
    }
    const a=old[j++]?.slice();
    if(!a||a.length!==11)throw Error('Invalid motion baseline');
    for(let k=2;k<=9;k++)if(mask&(1<<(k-2))){
      let value=0,bits=0,v;
      do{
        if(i>=end||bits>=21)throw Error('Truncated motion');
        v=bytes[i++];value|=(v&127)<<bits;bits+=7;
      }while(v&128);
      const diff=(value>>>1)^-(value&1);
      a[k]=Math.round(a[k]*1000+diff)/1000;
    }
    rows.push(a);
  }
  if(l!==msg.rows.length)throw Error('Extra actors');
  msg.rows=rows;
  return msg;
}
