import {MAX_HORDE} from 'tide/frames.js';
import {swarmTotal} from 'tide/schedule.js';

// Campaign tuning lives beside the simulation so a private room, a weekly
// contract and an offline run all interpret a given seed in the same way.
const rules={
  easy:{rank:-1,damage:.7,tempo:1.2,health:1,pursuit:.85},
  survival:{rank:0,damage:1,tempo:1,health:1,pursuit:1},
  siege:{rank:1,damage:1.15,tempo:.945,health:1,pursuit:1},
  nightmare:{rank:2,damage:1.3,tempo:.885,health:1,pursuit:1},
  impossible:{rank:3,damage:2,tempo:.76,health:2,pursuit:1.30}
};
export function difficultyFor(game){
  return rules[game.options?.difficulty]||rules.survival;
}

// Respites are real gaps in the schedule. Each card specifies the overall
// tempo, file size, runner share and frequency of interior breaches.
const cards=[
  {name:'First contact',hint:'Keep your distance from swollen Blisters',beat:2.02,file:2,runner:0,grate:5},
  {name:'Cut off',hint:'Dodge sideways when a Skitter crouches',beat:1.88,file:3,runner:.33,grate:3},
  {name:'Hard knocks',hint:'Jump the Breaker’s slam. Watch for a second hit',beat:1.78,file:3,runner:.24,grate:5,boss:true},
  {name:'Redline',hint:'Sprinters tire between bursts',beat:1.68,file:4,runner:.51,grate:4},
  {name:'The summons',hint:'The Broodmother hatches fast infected',beat:1.62,file:4,runner:.31,grate:4,boss:true},
  {name:'Undertow',hint:'Interior hatches open in waves',beat:1.50,file:4,runner:.44,grate:2},
  {name:'Four winds',hint:'Flanks rotate around the squad',beat:1.36,file:5,runner:.49,grate:3},
  {name:'Last crossing',hint:'Use cover to break the Maw’s pull',beat:1.26,file:5,runner:.52,grate:4,boss:true}
];
const after=[
  {...cards[2],name:'Iron tide',beat:1.24,file:5,runner:.46},
  {...cards[3],name:'Chasing daylight',beat:1.22,file:5,runner:.58},
  {...cards[5],name:'Rising water',beat:1.20,file:5,runner:.55},
  {...cards[7],name:'The reckoning',beat:1.18,file:5,runner:.53}
];
const hunt={...cards[4],name:'Boss Hunt',hint:'Jump the shockwave and watch for the echo',beat:1.65,file:3,runner:.24};
const twists=[
  {name:'Brittle timber',hint:'Barricades take double damage'},
  {name:'Fever',hint:'Health recovery starts 4s later'},
  {name:'Undercurrent',hint:'Hatches open twice as often'},
  {name:'Second wind',hint:'Wounded walkers briefly sprint'},
  {name:'Whiteout',hint:'Snow closes in on the streets'}
];
const threat={walker:1,runner:1,sprinter:2,brute:3,quill:2,canker:2,warden:6,skitter:2,reel:3,wretch:3,blister:2};
// Reserve counts are scalars. Even a very long run allocates actors only
// when the director has space for them, never an entire future wave.
const stationWaves=[38,58,82,112,146,182,222,266];
const districtWaves=[34,48,64,84,104,126,150,180];
export function waveSize(number,squad,station=false,hordeSize=1){
  const list=station?stationWaves:districtWaves;
  const extra=Math.max(0,number-list.length);
  const size=list[number-1]??list.at(-1)+Math.min(16,extra)*(station?36:14)+
    Math.min(28,Math.max(0,extra-16))*(station?12:4)+Math.max(0,extra-44)*(station?2:1);
  const normal=Math.ceil(size*(1+.55*(Math.max(1,squad)-1)));
  return Math.ceil(normal*hordeSize);
}
export function waveBudget(game,n,size=game.players.size){
  if(game.hunt)return 6+size*3;
  if(game.options?.swarm)return swarmTotal(n,game.options.swarm);
  return waveSize(n,size,game.keep,game.options?.hordeSize);
}

// Counter-based draws avoid changing future spawns when someone takes an
// extra shot, changes equipment or reconnects halfway through the match.
function roll(seed,salt,index){
  let h=(seed^Math.imul(0x9e3779b9,salt)^Math.imul(index+1,0x85ebca6b))>>>0;
  h=Math.imul(h^h>>>16,0x7feb352d);
  h=Math.imul(h^h>>>15,0x846ca68b);
  return ((h^h>>>16)>>>0)/4294967296;
}
export function campaign(game){
  const seed=game.options?.seed>>>0;
  const run={seed,twists:{},bossSpawned:false};
  if(!game.hunt){
    const available=twists.filter(q=>(q.name!=='Whiteout'||game.arena.id!=='vesper')&&
      (game.arena.id!=='fortress'||q.name!=='Undercurrent'));
    for(const wave of [3,6]){
      const n=wave+Math.floor(roll(seed,1,wave)*2);
      // The ordinary sixth wave already prioritizes hatch approaches.
      const pool=available.filter(q=>n!==6||q.name!=='Undercurrent');
      const twist=pool[Math.floor(roll(seed,2,wave)*pool.length)];
      run.twists[n]=twist;
      available.splice(available.indexOf(twist),1);
    }
  }
  return run;
}
export function draw(game,salt,index=game.spawned,wave=game.wave){
  return roll(game.run?.seed||0,salt+wave*13,index||0);
}
export function waveCard(game,n){
  if(game.hunt)return hunt;
  if(game.arena?.id==='fortress'){
    if(n===1)return {...cards[0],name:'Out of the pines',hint:game.options?.protectGenerator===false?
      'Stay alive. Watch all four approaches':'Protect the generator on 1F. Watch all four approaches'};
    if(n===6)return {...cards[5],name:'Under siege',hint:'Watch the roof and repair damaged defenses'};
  }
  if(n<=8)return cards[Math.max(0,n-1)];
  const extra=after[(n-9)%4];
  const boss=(n-8)%3===0;
  const hint=boss?cards[[2,4,7][(2+Math.floor((n-8)/3))%3]].hint:'Keep moving. Watch for flanks and climbers';
  return {...extra,hint,boss};
}
export function twistAt(game,n=game.wave){
  return game.run?.twists[n]?.name||'';
}
const strains=['breaker','brood','maw'];
export function bossType(game,n){
  if(game.hunt)return strains[game.huntIndex??0];
  return strains[n<5?0:n<8?1:(2+Math.floor((n-8)/3))%3];
}
export function opening(game,n,size){
  const card=waveCard(game,n);
  // Each boss enters halfway through its wave. Split the
  // previous file there so its named approach has its own warning.
  return card.boss&&!game.hunt?Math.ceil(waveBudget(game,n,size)/2):0;
}
export function bossDue(game,n,spawned){
  if(game.extracting||!waveCard(game,n).boss)return false;
  if(n===game.wave&&game.run.bossSpawned)return false;
  return spawned>=(n===game.wave?game.run.bossAt:opening(game,n));
}

// Preserve the fraction of the queue already released across joins/leaves.
// Recomputing from earned progress avoids repeatedly rounding away enemies.
// No active creature is removed, and a mid-wave boss never spawns twice.
export function scaleQueue(game,size,resize=false){
  const run=game.run;
  // An exact swarm count is for the whole lobby, independent of roster size.
  if(game.options?.swarm)return;
  const rosterChanged=size!==run.size;
  if(!game.left||!size||(!rosterChanged&&!resize))return;
  run.size=size;
  run.base=waveBudget(game,game.wave,size);
  const pending=Math.max(1,Math.ceil((1-run.progress)*run.base-1e-7));
  game.total+=pending-game.left;
  game.left=pending;
  if(run.half>game.spawned){
    run.half=game.spawned+Math.max(1,Math.ceil((.5-run.progress)*run.base-1e-7));
    if(run.bossAt>0)run.bossAt=run.half;
  }
  if(rosterChanged){
    game.director=null;
    game.next=Math.max(1.4,game.next);
  }else if(game.director?.count){
    // Keep the announced entrance and clock. Changing the slider cannot
    // hold off a pack indefinitely or release it past the new boss cue.
    const remaining=run.half>game.spawned?run.half-game.spawned:game.left;
    game.director.count=Math.min(game.director.count,remaining);
  }
}

export function lanes(game,n){
  if(game.arena?.id==='fortress')return 4;
  const rank=difficultyFor(game).rank,size=game.players.size;
  return Math.min(4,1+(size>1?1:0)+(size>3?1:0)+(n>=2?1:0)+(n>=7||rank>=2?1:0));
}

// Raise the pressure gradually once defenders can afford their first upgrades.
// A downed teammate reduces new arrivals without removing live enemies.
function reinforcement(wave){
  return Math.max(0,Math.min(16,wave-5));
}
export function stationLimit(wave,standing){
  return Math.min(MAX_HORDE,32+2*reinforcement(wave),48+6*(Math.max(1,standing)-1));
}
function budget(game,wave){
  const rank=difficultyFor(game).rank;
  let standing=0;
  for(const p of game.players.values())if(p.hp>0)standing++;
  const size=Math.max(1,standing);
  const extra=game.keep?2*reinforcement(wave)+Math.min(8,2*Math.max(0,wave-1)):0;
  const cap=Math.min(44,10+Math.min(17,wave*2)+4*(size-1)+rank*3)+extra;
  const limit=game.keep?stationLimit(wave,size):40;
  const emergencies=Math.min(6,1+Math.floor(size/2)+(wave>=2||game.hunt?1:0)+(wave>=5?1:0)+(rank>=2?1:0));
  let used=0,special=0,boss,urgent=false;
  for(const e of game.foes){
    if(e.hp<=0)continue;
    const weight=threat[e.kind]||1;
    used+=weight;
    if(weight>1)special++;
    if(e.kind==='warden'){boss=e;urgent=!!(urgent||e.charge>0||e.echo)}
    if(e.act==='pin'||e.act==='pull'||e.act==='prime')urgent=true;
  }
  return {used,cap,limit,free:cap-used,boss,special,emergencies,
    respite:!!urgent||game.run?.quietUntil>game.age||standing<game.players.size||game.ruins?.some(v=>v?.fall&&!v.down)};
}

// Only new enemies change the threat tally during one simultaneous release.
// Keep boss and special slots intact without scanning the whole group per spawn.
export function swarmRoles(game){
  const a=budget(game,game.wave);
  return ()=>{
    const kind=roleAt(game,game.wave,game.spawned,a);
    const weight=threat[kind]||1;
    a.free-=weight;
    if(weight>1)a.special++;
    return kind;
  };
}

export function hordeLimit(game){
  if(game.options?.swarm&&!game.extracting)return MAX_HORDE;
  const a=budget(game,game.wave);
  // Reserve space for the entire boss before announcing its approach.
  if(bossDue(game,game.wave,game.spawned)&&(a.free<6||a.special>=a.emergencies))return game.foes.length;
  return Math.min(a.limit,game.foes.length+Math.max(0,a.free));
}

export function mutationSlot(game,n,spawned){
  const start=game.hunt?1:n===1?5:2;
  const period=game.hunt?2:n===1?10:Math.max(5,9-Math.floor(n/3)-difficultyFor(game).rank);
  return Math.floor((spawned-start)/period);
}

// Keeping this pure lets the minimap name an elite accurately before it
// appears. A warning can downgrade if allies fall before the gate opens.
export function roleAt(game,n,spawned,a=budget(game,n)){
  if(bossDue(game,n,spawned))return 'warden';
  const rank=difficultyFor(game).rank,card=waveCard(game,n);
  if(game.extracting)return spawned%3===1?'walker':'runner';
  const room=!a.respite&&a.special<a.emergencies;
  // Use a regular slot after the opening special. Keep the original
  // mutation rotation intact, including the first Wretch and Reel.
  if(room&&a.free>=2&&n>=2&&!game.hunt&&spawned===3)return 'quill';
  // Space the disabling attacks out. A blocked slot rolls over to the next
  // member of the pack, so neighboring roles don't starve out a mutation.
  const slot=mutationSlot(game,n,spawned);
  if(room&&slot>=0&&a.free>=2&&!(game.run?.specialWave===n&&game.run.lastSlot===slot)){
    // Replace an ordinary special slot, never a boss. Give the team a
    // first encounter early, then space ranged arrivals across the wave.
    if(game.keep&&n>=3&&(slot%5===0||n>=7&&slot%5===3)){
      let active=0;
      for(const e of game.foes)if(e.kind==='canker'&&e.hp>0)active++;
      if(active<(n>=7?2:1))return 'canker';
    }
    const kinds=n===1&&!game.hunt?['blister','wretch']:['skitter','reel','blister','wretch'];
    const offset=n<=2?0:Math.floor(draw(game,19,0,n)*kinds.length);
    const type=kinds[(offset+slot)%kinds.length];
    if(a.free>=threat[type]&&!game.foes.some(e=>e.kind===type&&e.hp>0))return type;
  }
  const heavy=n===3?6:n===7?8:n>=5?12:16;
  if(room&&a.free>=3&&n>=3&&spawned%Math.max(4,heavy-2*rank)===0)return 'brute';
  const sprint=draw(game,3,spawned,n)<Math.min(.69,card.runner+rank*.072);
  if(!sprint&&!(n===2&&spawned%6===0)&&!(game.rush>0&&spawned%2))return 'walker';
  const surge=Math.min(.46,.17+Math.max(0,n-4)*.04+rank*.075);
  if(room&&a.free>=2&&n>=4-rank&&draw(game,4,spawned,n)<surge)return 'sprinter';
  return 'runner';
}

export function pressureState(game){
  const n=game.phase==='break'?game.wave+1:game.wave||1;
  const card=waveCard(game,n),a=budget(game,n);
  const twist=game.extracting?null:game.run.twists[n],future=!game.extracting&&game.run.twists[n+1];
  const warning=future&&game.phase==='wave'&&game.run.warned?future.name:'';
  const d=game.director;
  return {
    incoming:game.phase==='break'&&!game.hunt?waveBudget(game,n):undefined,
    number:n,boss:card.boss?bossType(game,n):undefined,name:game.extracting?'Extraction':card.name,hint:twist?.hint||card.hint,threat:a.used,cap:a.cap,
    lanes:lanes(game,n),twist:twist?.name||'',warning,stage:a.boss?.stage||0,
    echo:!!a.boss?.echo,role:d?.count&&d.wave===n?roleAt(game,n,game.wave===n?game.spawned:0,a):''
  };
}

export function spawnBeat(game,pack,boss){
  const card=waveCard(game,game.wave),size=game.players.size;
  const keep=game.arena?.id==='fortress';
  // Denser files leave a readable warning before each change of direction.
  const density=keep?reinforcement(game.wave)/16:0;
  const buildup=Math.min(1,(game.wave-1)/7);
  const total=card.beat*difficultyFor(game).tempo*(keep?.58-.15*buildup-.19*density:.83)/(1+.55*(size-1));
  const within=Math.max(.18-.105*density,Math.min(.52,total*.42));
  const occupied=game.foes.length,pressed=game.rush>0;
  if(pack.count)return pressed?within*.75:within;
  if(keep)return boss?2.1:Math.max(.78-.28*density,Math.min(2.55,pack.size*total-(pack.size-1)*within));
  const beat=pack.size*total-(pack.size-1)*within;
  // Avoid a dead street if players clear a file immediately. Give a short
  // reprieve after every sixth file to relocate or recover a teammate.
  const interval=pressed?1.2:Math.min(beat,occupied<=size?2.55:5.8);
  return boss?3.3:Math.max(1.3,interval+(pack.index%6===5?1.75:0));
}
