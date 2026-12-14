// Snapshot-safe rules used by both the supply post and the simulation.
export const fieldKits={
  repair:{name:'Repair',desc:'Mend boards and barricades within 7 m and restore 20 plate.'},
  flare:{name:'Flare',desc:'Throw a flare that draws the horde for 14 seconds.'},
  rescue:{name:'Rescue',desc:'Revive one ally and heal the squad within 5 m.'},
  battery:{name:'Battery',desc:'Extend nearby support by 9s and replenish reserves.'}
};
export const windfalls={
  heart:{name:'Second pulse',desc:'Each kill restores 4 health while you’re standing.'},
  snap:{name:'Cold front',desc:'Every third kill chills infected near the fallen for 3s.'},
  reserve:{name:'Double shift',desc:'Carry a second charge of your field kit.'},
  shell:{name:'Carapace',desc:'Every fourth kill restores 16 plate, up to 50.'}
};
export const waveFor=s=>s.wave+(s.phase==='break'?1:0);
export function gifts(wave){
  if(wave<3||!(wave%3===0||wave===8))return [];
  const pairs=[['heart','snap'],['shell','reserve'],['snap','reserve'],['heart','shell']];
  return pairs[(wave===8?2:Math.floor(wave/3)-1+(wave>8?1:0))%pairs.length];
}
export const kitLimit=(p,wave)=>p.giftWave===wave&&p.gift==='reserve'?2:1;
export const kitLeft=(p,wave)=>kitLimit(p,wave)-(p.kitWave===wave?p.kitSpent:0);

// The two alternatives always share one price and are mutually exclusive.
// Stock that won't fit isn't destroyed or converted into credit.
const manifests=[
  [{name:'First aid',goods:{med:1,plate:50}},{name:'Diversion',goods:{lure:1,grenade:1}},165],
  [{name:'Night watch',goods:{wire:2,med:1}},{name:'Evac bag',goods:{lure:2,plate:50}},195],
  [{name:'Insurance',goods:{life:1}},{name:'Breach team',goods:{rocket:1,grenade:1}},310],
  [{name:'House call',goods:{med:2,lure:1}},{name:'Last stand',goods:{grenade:2,wire:1}},210]
];
export function manifest(wave){
  return manifests[(Math.max(1,wave)-1)%manifests.length];
}
export const recallCost=650;
export function recallTarget(players,p){
  for(const q of players){
    if(q.id!==p.id&&q.hp<=0&&!q.bag.life&&!q.revive)return q;
  }
}
