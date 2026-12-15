// One ceiling for the host, direct guests and both relay snapshot formats.
// A full 1,500 member burst may overlap the last 15% of the previous one.
export const MAX_HORDE=1725;

// Both guest paths receive the same named enemy fields, whether directly
// from a PeerJS host or expanded from a compact horde tuple.
const kinds=new Set(['walker','runner','sprinter','brute','warden','wretch','blister','skitter','reel','quill','canker']);
const bossStrains=new Set(['breaker','brood','maw']);
const actions={quill:['charge'],canker:['spit'],wretch:['sleep','roam','rage'],blister:['prime'],skitter:['crouch','leap','pin','rest'],reel:['cast','pull','rest']};
export function validInfected(e){
  if(!e||!kinds.has(e.kind)||![e.id,e.x,e.z,e.floor,e.yaw,e.speed,e.hurt,e.attack].every(Number.isFinite))return false;
  if(e.bloom!=null&&(e.kind!=='canker'||typeof e.bloom!=='boolean'))return false;
  if(e.kind==='warden'&&![e.hp,e.max,e.charge].every(Number.isFinite))return false;
  if(e.duck!=null&&(e.kind!=='warden'||!Number.isInteger(e.duck)||e.duck<0||e.duck>15))return false;
  if(e.strain!=null&&(e.kind!=='warden'||!bossStrains.has(e.strain)))return false;
  if(e.act!=null&&e.act!==''&&!actions[e.kind]?.includes(e.act))return false;
  if(e.wind!=null&&(!Number.isFinite(e.wind)||e.wind<0||e.wind>1))return false;
  if(e.aimRange!=null&&(!Number.isFinite(e.aimRange)||e.aimRange<0))return false;
  if(e.prey!=null&&!(Number.isSafeInteger(e.prey)||typeof e.prey==='string'&&e.prey.length<=64))return false;
  return true;
}

// The direct channel is reliable and ordered. Differences always refer to
// the last frame actually queued for this peer, never to the HTTP snapshot.
// Both sides retain plain JSON. Mutable simulation objects never live here.
// Hot nested fields (cooldowns, kit, loadouts) change much less often
// than positions. Avoid encoding two strings just to compare them.
function same(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;
  if(Array.isArray(a)){
    if(!Array.isArray(b)||a.length!==b.length)return false;
    for(let i=0;i<a.length;i++)if(!same(a[i],b[i]))return false;
    return true;
  }
  if(Array.isArray(b))return false;
  let size=0;
  for(const k in a){if(!Object.hasOwn(b,k)||!same(a[k],b[k]))return false;size++}
  for(const k in b)size--;
  return !size;
}
// Entity collections have their own delta formats. Skip their keys directly
// instead of allocating two partial copies of the world every frame.
const separate=k=>k==='players'||k==='enemies'||k==='events';
function changes(before,after,world=false){
  const patch={};
  for(const k of Object.keys(after)){
    if(world&&separate(k))continue;
    const v=after[k],old=before[k];
    if(same(v,old))continue;
    patch[k]=v;
  }
  // If a field vanished, send a fresh object rather than carrying stale data.
  for(const k of Object.keys(before))if(!Object.hasOwn(after,k)&&!(world&&separate(k)))return null;
  return patch;
}

function indexRows(rows){
  const byId=new Map();
  for(const row of rows)byId.set(row[0],row);
  return byId;
}
export function directFrame(base,world,keyInterval=40,compact=false){
  if(!base||base.round!==world.round||base.phase!==world.phase||
     base.players.length!==world.players.length||world.frame%keyInterval===0||
     world.frame<=base.frame||world.frame-base.frame>8)return world;

  const {players,enemies,events}=world;
  const {players:prev,enemies:foes}=base;
  const update=changes(base,world,true);
  if(!update)return world;
  const squad=[];
  for(let i=0;i<players.length;i++){
    if(players[i].id!==prev[i].id)return world;
    const change=changes(prev[i],players[i]);
    if(!change)return world;
    squad.push(change);
  }
  // Horde rows are compact tuples. Use the ID to handle despawns and
  // reordering. A negative first number describes the changed columns.
  // Binary motion is streamed straight from the two snapshots.
  if(compact)return {type:'delta',base:base.frame,update,squad,events};
  const byId=indexRows(foes);
  const rows=enemies.map(a=>{
    const old=byId.get(a[0]);
    if(!old||old.length!==a.length||a.length>16)return a;
    const row=[0,a[0]];
    for(let i=1;i<a.length;i++)if(a[i]!==old[i]){
      row[0]|=1<<i;row.push(a[i]);
    }
    row[0]=~row[0];
    return row.length<a.length?row:a;
  });
  return {type:'delta',base:base.frame,update,squad,rows,events};
}

export function restoreFrame(base,msg){
  if(msg.type==='state')return Array.isArray(msg.enemies)&&msg.enemies.length<=MAX_HORDE?msg:null;
  if(msg.type!=='delta'||!base||msg.base!==base.frame||!msg.update||
    !Number.isSafeInteger(msg.update.frame)||msg.update.frame<=base.frame||
    !Array.isArray(msg.squad)||msg.squad.length!==base.players.length||
    !Array.isArray(msg.rows)||msg.rows.length>MAX_HORDE)return null;
  let byId;
  const enemies=[];
  for(const row of msg.rows){
    if(!Array.isArray(row)||row.length>16)return null;
    if(row[0]>=0){enemies.push(row);continue}
    const old=(byId??=indexRows(base.enemies)).get(row[1]);
    if(!old)return null;
    const a=old.slice(),mask=~row[0];
    let n=2;
    for(let i=1;i<a.length;i++)if(mask&(1<<i))a[i]=row[n++];
    if(n!==row.length)return null;
    enemies.push(a);
  }
  return {...base,...msg.update,events:msg.events,enemies,
    players:base.players.map((p,i)=>({...p,...msg.squad[i]}))};
}

// Keys otherwise repeat once per zombie in every update. Tuple order only
// applies in transit. The simulation and renderer continue to use named fields.
export function encodeHorde(enemies){
  return enemies.map(encodeEnemy);
}
export function encodeEnemy(e){
  const a=[e.id,e.kind,e.x,e.z,e.floor,e.yaw,e.speed,e.hurt,e.attack,e.gait,e.climb];
  let flags=(e.burning?1:0)|(e.chilled?2:0);
  if(e.kind==='canker'&&e.bloom)flags|=4;
  if(e.kind==='warden'){
    a.push(e.hp,e.max,e.charge,e.rest);
    // Preserve the two effect bits and the old 16-column delta ceiling.
    flags|=Math.max(0,strains.indexOf(e.strain))<<2;
    flags|=(e.duck||0)<<4;
  }
  // Keep action columns stable through wind-up, contact and recovery.
  // A delta can clear the target without resending a whole actor.
  if(specialKinds.has(e.kind))a.push(flags,e.act,e.wind,e.prey,e.aimRange);
  else if(flags)a.push(flags);
  return a;
}
const strains=[undefined,'breaker','brood','maw'];
const specialKinds=new Set(['blister','wretch','reel','skitter','quill','canker']);
export function decodeHorde(rows){
  if(!Array.isArray(rows)||rows.length>MAX_HORDE)return null;
  return rows.map(a=>{
    if(!Array.isArray(a))return a;
    if(a.length>16)return null;
    const [id,kind,x,z,floor,yaw,speed,hurt,attack,gait,climb,hp,max,charge,rest]=a;
    if(![id,x,z,floor,yaw,speed,hurt,attack].every(Number.isFinite))return null;
    const e={id,kind,x,z,floor,yaw,speed,hurt,attack,gait:gait??undefined,climb:climb??undefined};
    const boss=kind==='warden',flags=a[boss?15:11]??0;
    if(!Number.isInteger(flags)||flags<0||flags>(boss?255:kind==='canker'?7:3))return null;
    if(boss){
      Object.assign(e,{hp,max,charge,rest:rest??undefined});
      if(flags>>4&&!(flags&12))return null;
      if(flags&12)e.strain=strains[(flags>>2)&3];
      if(flags>>4)e.duck=flags>>4;
    }else if(specialKinds.has(kind)){
      if(a[12]!=null)e.act=a[12];
      if(a[13]!=null)e.wind=a[13];
      if(a[14]!=null)e.prey=a[14];
      if(a[15]!=null)e.aimRange=a[15];
    }
    if(kind==='canker'&&(flags&4))e.bloom=true;
    if(flags&1)e.burning=true;
    if(flags&2)e.chilled=true;
    return e;
  });
}
