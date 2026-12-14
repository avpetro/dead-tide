// Trader items are separate from the two persistent weapon slots and support charge.
export const supplies={
  med:{name:'Medkit',key:'H',cost:100,max:3,desc:'Recover 60 health. Kept if already healthy.'},
  plate:{name:'Body plate',key:'Auto',cost:180,max:50,desc:'Wear immediately. Absorbs 50 damage before health.'},
  life:{name:'Self-revive',key:'Auto',cost:400,max:1,desc:'Get back up with 60 health after 2 seconds, even solo.'},
  wire:{name:'Board kit',key:'K',cost:80,max:8,desc:'Four planks for an upstairs window. Save 20 CR by buying here.'},
  grenade:{name:'Impact grenade',key:'G',cost:125,max:4,desc:'Throw an explosive that damages groups and breaks walls.'},
  rocket:{name:'Comet launcher',key:'3 / X',cost:375,max:2,desc:'Equip a rocket launcher in slot 3. One charge per purchase.'},
  lure:{name:'Noise lure',key:'Z',cost:80,max:3,desc:'Throw a beacon to divert nearby infected for 9 seconds.'}
};
export const freshBag=()=>({med:0,plate:0,life:0,wire:0,grenade:1,rocket:0,lure:0});
// All sources of Comet charges use the same persistent third slot.
// Ordinary ammo, workbench purchases and saved kits only affect slots 1 & 2.
export function syncComet(p){
  if(!p.loadout[2]){
    p.loadout[2]=p.inventory.rocket={id:'rocket',level:0,mag:0,stock:0,finish:p.finish};
    p.gun='rocket';p.swap=.175;
  }
  if(p.gun==='rocket')p.reload=0;
  p.loadout[2].mag=1;
  p.loadout[2].stock=p.bag.rocket-1;
}
export function stockOrder(p,item){
  if(!Object.hasOwn(supplies,item))return;
  const o=supplies[item],num=p.bag[item];
  if(num>=o.max)return {blocked:'Already full'};
  const cost=item==='plate'?Math.ceil(o.cost*(o.max-num)/o.max):o.cost;
  const count=item==='plate'?o.max:num+1;
  if(item==='rocket')return {count,cost,text:p.loadout[2]?'Comet charged  ·  Slot 3':'Comet equipped  ·  Slot 3'};
  return {count,cost,text:o.name+(o.key==='Auto'?' equipped':' ready  ·  '+o.key)};
}
