import {dist,layer,clear,sameLevel,toBox,solids,stats} from 'tide/shared.js';
import {fieldKits,windfalls,gifts,waveFor,kitLeft,manifest,recallCost,recallTarget} from 'tide/field-kits.js';
import {supplies,syncComet} from 'tide/stock.js';
import {useItem,saveWallet} from 'tide/actions.js';
import {patchWindows} from 'tide/climbers.js';

function notify(g,p,text){g.emit('notice',{id:p.id,text})}
export function initKit(p){
  if(!Object.hasOwn(fieldKits,p.kit))p.kit='rescue';
  Object.assign(p,{assists:0,repairs:0,rescues:0,buys:0,kitSpent:0,kitWave:-1,
    gift:'',giftWave:-1,giftProgress:0,dealWave:-1,recallWave:-1,rescuePaid:0,repairPaid:0});
}
export function fieldState(p){
  const {assists,repairs,rescues,buys,kit,kitSpent,kitWave,gift,giftWave,dealWave,recallWave}=p;
  return {assists,repairs,rescues,buys,kit,kitSpent,kitWave,gift,giftWave,dealWave,recallWave};
}
export function refreshKit(p,wave){
  p.rescuePaid=p.repairPaid=p.giftProgress=0;
  p.kitWave=wave;p.kitSpent=0;
  if(p.giftWave!==wave)p.gift='';
}
export function restoreAlly(g,p,q,health,reason='manual'){
  if(q.hp>0)return;
  q.hp=health;q.grace=reason==='drone'?2:3;q.since=0;q.revive=q.recover=0;
  let bonus=0;
  if(p&&p.id!==q.id){
    p.rescues++;
    if(reason!=='recall'&&q.rescuePaid<2){
      bonus=reason==='manual'?115:65;p.points+=bonus;q.rescuePaid++;
    }
  }
  g.emit('revived',{id:q.id,name:q.name,helper:p?.id,reason,bonus,saved:saveWallet(q)});
}
export function finishRepair(g,p,j){
  const prior=g.bars[j],bonus=p.repairPaid>=4?0:prior===0?55:prior<=70?25:0;
  if(bonus)p.repairPaid++;
  p.points+=bonus;p.repairs++;
  g.repair[j]=0;g.bars[j]=100;g.solid=solids(g.arena,g.bars,g.wires);
  g.emit('mended',{id:p.id,bar:j,bonus,rebuilt:!prior});
}
export function activateKit(g,p){
  if(!p.hp||p.vault||p.itemDelay>g.age)return;
  if(g.phase!=='wave')return notify(g,p,'Field kits activate during a wave');
  if(kitLeft(p,g.wave)<=0)return notify(g,p,'Kit recharges next wave');
  const near=(q,r)=>sameLevel(p,q)&&dist(p,q)<=r&&clear(p,q,0,g.solid);
  let text='';
  if(p.kit==='repair'){
    let n=patchWindows(g,p);
    for(const [j,b] of g.arena.bars.entries()){
      if(b.openInitially&&(!g.bars[j]||g.drawbridges[j].breach!=null))continue;
      if(b.gate!=null&&(g.op?.gates&(1<<b.gate)))continue;
      if(b.disabled||b.glass||g.bars[j]>=100||!sameLevel(p,b)||toBox(p,b)>7||
         !clear(p,b,0,layer(p,g.solid).filter(q=>q!==b)))continue;
      if(!g.bars[j]&&[...g.players.values(),...g.foes].some(q=>sameLevel(q,b)&&toBox(q,b)<.47))continue;
      finishRepair(g,p,j);n++;
    }
    const plate=Math.min(50-p.bag.plate,20);
    if(!plate&&!n)return notify(g,p,'Stand within 7 m of a damaged barricade');
    p.bag.plate+=plate;
    text=[n&&('Boards repaired ×'+n),plate&&('Plate +'+plate)].filter(Boolean).join(' · ');
  }else if(p.kit==='flare'){
    // The flare uses the existing throw, sweep, tracer and beacon path.
    useItem(g,p,'lure',true);
    text='Flare away · 14s diversion';
  }else if(p.kit==='rescue'){
    let victim,healed=0;
    for(const q of g.players.values()){
      if(!near(q,5))continue;
      if(q.hp>0){
        const boost=Math.min(35,100-q.hp);
        q.hp+=boost;healed+=boost;
      }else if(!q.vault&&q.y<.1&&(!victim||dist(p,q)<dist(p,victim)))victim=q;
    }
    if(!victim&&!healed)return notify(g,p,'Reach a wounded ally within 5 m');
    if(victim)restoreAlly(g,p,victim,55,'rescue');
    text=victim?victim.name+' rescued · +55 HP':'Rescue pulse · +'+Math.ceil(healed)+' HP shared';
  }else if(p.kit==='battery'){
    let charged=0,replenished=0;
    for(const support of g.supports){
      if(!near(support,6)||support.extended)continue;
      support.life+=9;support.extended=true;charged++;
      if(support.kind==='sentry'){support.boost=5;support.pulse=0;support.primed=true}
    }
    for(const q of g.players.values()){
      if(!q.hp||!near(q,6))continue;
      for(const clip of q.loadout.slice(0,2)){
        const spec=stats(clip),gain=Math.min(spec.stock-clip.stock,spec.mag);
        clip.stock+=gain;replenished+=gain;
      }
    }
    if(!charged&&!replenished)return notify(g,p,'Reserves full · Find active support within 6 m');
    text=[charged&&('Support +9s ×'+charged),replenished&&('Reserves +'+replenished)].filter(Boolean).join(' · ');
  }else return;
  if(p.kitWave!==g.wave)p.kitSpent=0;
  p.kitWave=g.wave;p.kitSpent++;p.itemDelay=g.age+.5;
  notify(g,p,text);
}

export function buyField(g,p,item){
  const wave=waveFor(g);
  if(item.startsWith('field:')){
    const k=item.slice(6);
    if(g.phase!=='break'||!Object.hasOwn(fieldKits,k))return;
    p.kit=k;notify(g,p,fieldKits[k].name+' ready · T during a wave');
  }else if(item==='gift:0'||item==='gift:1'){
    if(g.hunt||g.phase!=='break'||p.giftWave===wave)return;
    const k=gifts(wave)[Number(item.slice(-1))];
    if(!k)return;
    p.gift=k;p.giftWave=wave;
    notify(g,p,windfalls[k].name+' · Wave '+wave+' only');
  }else if(item==='deal:'+wave+':0'||item==='deal:'+wave+':1'){
    if(p.dealWave===wave)return;
    const offers=manifest(wave),{goods,name}=offers[Number(item.slice(-1))],cost=offers[2];
    if(p.points<cost)return notify(g,p,'Need $'+(cost-p.points)+' more');
    for(const [id,count] of Object.entries(goods)){
      if(id!=='plate'&&p.bag[id]+count>supplies[id].max)return notify(g,p,'Make space for '+supplies[id].name);
      if(id==='plate'&&p.bag.plate===50)return notify(g,p,'Plate already full');
    }
    for(const [id,count] of Object.entries(goods))p.bag[id]=Math.min(supplies[id].max,p.bag[id]+count);
    if(goods.rocket)syncComet(p);
    p.dealWave=wave;p.points-=cost;notify(g,p,name+' collected');
  }else if(item.startsWith('recall:')){
    if(g.phase!=='wave'||p.recallWave===wave)return;
    if(p.points<recallCost)return notify(g,p,'Need $'+(recallCost-p.points)+' more');
    const q=recallTarget(g.players.values(),p);
    if(!q||item!=='recall:'+wave+':'+q.slot)return notify(g,p,'Recovery target changed');
    p.points-=recallCost;p.recallWave=wave;
    Object.assign(q,{x:p.x,z:p.z,y:0,floor:p.floor,vx:0,vy:0,vz:0,speed:0,queuedJump:0,
      vault:null,ledge:0,queue:[],gaps:0,missed:0});
    restoreAlly(g,p,q,50,'recall');
  }
}
export function rewardGift(g,p,e){
  if(!p.gift||p.giftWave!==g.wave||p.hp<=0)return;
  p.giftProgress++;
  if(p.gift==='heart')p.hp=Math.min(100,p.hp+4);
  if(p.gift==='shell'&&p.giftProgress%4===0)p.bag.plate=Math.min(50,p.bag.plate+16);
  if(p.gift==='snap'&&p.giftProgress%3===0){
    for(const q of g.foes)if(q.hp>0&&sameLevel(e,q)&&dist(e,q)<5&&clear(e,q,0,g.solid)){
      q.chillUntil=Math.max(q.chillUntil||0,g.age+3);
    }
  }
}
