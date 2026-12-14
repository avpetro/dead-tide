import {fieldKits,windfalls,waveFor,gifts,manifest,recallCost,recallTarget} from 'tide/field-kits.js';
import {supplies} from 'tide/stock.js';

const symbols={
  repair:'M6 28l13-13a8 8 0 0 0 10-10l-5 6-4-4 4-5a8 8 0 0 0-10 10L2 24z',
  flare:'M16 2v5M4 6l4 4m16 0 4-4M2 18h6m16 0h6M8 25l-4 4m20-4 4 4M16 11l4 6-4 5-4-5ZM16 22v8',
  rescue:'M12 4h8v8h8v8h-8v8h-8v-8H4v-8h8Z',
  battery:'M3 9h24v15H3zM27 14h3v5h-3M17 5l-7 13h6l-1 9 7-13h-6z',
  recall:'M5 8v8h8M5 16a11 11 0 1 1 4 9M14 16h8M18 12v8',
  box:'M4 10h24v17H4ZM3 6h26v4H3ZM12 10v5l4-2 4 2v-5M8 23h7',
  star:'M16 2l4 9 10 1-8 7 3 10-9-5-9 5 3-10-8-7 10-1z'
};
const esc=n=>String(n).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function card(code,key,title,desc,tag,price,active,blocked){
  return '<button type="button" class="dt-row dt-option '+(active?'is-on':'')+'" data-field="'+code+'" '+
    (active||blocked?'disabled':'')+'><svg viewBox="0 0 32 32" aria-hidden="true"><path d="'+symbols[key]+'"/></svg>'+
    '<span class="dt-copy"><span class="dt-name">'+title+'</span><span class="dt-info">'+desc+'</span></span>'+
    '<span class="dt-price"><span class="dt-state">'+tag+'</span>'+price+'</span></button>';
}
export function squadShop(s,p,busy){
  const wave=waveFor(s),prep=s.phase==='break',deals=manifest(wave),cost=deals[2];
  const options=Object.entries(fieldKits).map(([id,k])=>{
    const on=p.kit===id;
    return card('field:'+id,id,k.name,k.desc,on?'Selected':prep?'Switch':'Locked',on?'T':prep?'Free':'Live',on,busy||!prep);
  });
  const pair=gifts(wave),choice=prep&&!s.hunt&&pair.length;
  const offers=deals.slice(0,2).map(({goods,name},i)=>{
    const claimed=p.dealWave===wave,stock=Object.entries(goods);
    const short=p.points<cost,full=stock.some(([id,count])=>id==='plate'?p.bag.plate===50:p.bag[id]+count>supplies[id].max);
    const detail=stock.map(([id,count])=>id==='plate'?'Full plate':supplies[id].name+(count>1?' ×'+count:'')).join(' + ');
    const tag=claimed?'Closed':full?'Bag full':short?'Need '+(cost-p.points):'Buy';
    return card('deal:'+wave+':'+i,'box',name,detail,tag,claimed?'Sold':'$'+cost,false,busy||full||short||claimed);
  });
  if(choice){
    for(const [i,id] of pair.entries()){
      const b=windfalls[id],taken=p.giftWave===wave,active=taken&&p.gift===id;
      offers.push(card('gift:'+i,'star',b.name,b.desc,active?'Selected':taken?'Closed':'Pick one','Wave '+wave,active,taken||busy));
    }
  }else if(!s.solo){
    const q=recallTarget(s.players,p),spent=p.recallWave===wave;
    const hint=prep?'Return an ally to the '+(s.keep?'radio':'trader')+' during a wave.':q?'Bring '+esc(q.name)+' here with 50 HP and 3s of protection.':'Available when a teammate is down.';
    offers.push(card('recall:'+wave+':'+q?.slot,'recall','Emergency recall',hint,spent?'Used':q?'Return':'Standby','$'+recallCost,false,
      busy||!q||prep||spent||p.points<recallCost));
  }
  const col=(title,subtitle,cards)=>'<section class="dt-category" style="--rows:'+cards.length+'"><header><h3>'+title+'</h3>'+
    '<span class="dt-label">'+subtitle+'</span></header>'+cards.join('')+'</section>';
  return col('Field kit',prep?'Free swap · T in combat':'Swap during a break',options)+
    col('Wave '+wave+' offers',choice?'One bundle + one free boon':'Choose one bundle',offers);
}
export function fieldReceipt(code,s,p){
  const wave=waveFor(s);
  if(code.startsWith('field:')){
    const id=code.slice(6);
    return [q=>q.kit===id,fieldKits[id].name+' ready. Press T during combat.'];
  }
  if(code.startsWith('gift:')){
    const id=gifts(wave)[Number(code.slice(-1))];
    return [q=>q.giftWave===wave&&q.gift===id,windfalls[id].name+' active for wave '+wave+'.'];
  }
  if(code.startsWith('deal:')){
    return [q=>q.dealWave===wave,manifest(wave)[Number(code.slice(-1))].name+' collected. New offers next wave.'];
  }
  if(code.startsWith('recall:'))return [q=>q.recallWave===wave,'Your teammate returned to the '+(s.keep?'radio':'supply post')+'.'];
}
