// Easiest to hardest. The same choices are used before launch and during play.
export const difficultyInfo={
  easy:['Easy','30% less damage taken · Slower pursuit'],
  survival:['Survival','Standard damage'],
  siege:['Siege','+15% damage taken'],
  nightmare:['Nightmare','+30% damage taken'],
  impossible:['Impossible','2× health and damage · 30% faster pursuit']
};
export const difficulties=Object.keys(difficultyInfo);
export const hordeSizes=[0.5,1,1.5,2,3];

// Legacy rooms, including persisted v1.6 games, retain their original director.
// New rooms opt in with both settings. Zero total means progressive waves.
export const swarmDefaults={amount:0,density:600};
export const maxAmount=2000,maxDensity=1500;
export function validSwarm(s){
  return !!s&&Number.isInteger(s.amount)&&s.amount>=0&&s.amount<=maxAmount&&s.amount%50===0&&
    Number.isInteger(s.density)&&s.density>=25&&s.density<=maxDensity&&s.density%25===0;
}
export function swarmTotal(wave,s){
  return s.amount||Math.max(50,(wave-1)*100);
}

// The menu and all hosts read the same time budget. The Station includes
// an extra trip from the radio desk to the roof after calling in a drop.
export function resupplySeconds(map,difficulty){
  const seconds=difficulty==='nightmare'||difficulty==='impossible'?45:difficulty==='siege'?60:difficulty==='easy'?90:75;
  return seconds+(map==='fortress'?15:0);
}
export function breakClock(seconds){
  const n=Math.max(0,Math.ceil(seconds));
  return [Math.floor(n/60),n%60].map(v=>String(v).padStart(2,'0')).join(':');
}

// The same Monday gives everyone the same expedition, including archived weeks.
const week=604800000,epoch=Date.UTC(2025,0,6);
const rotation=[
  ['ashfield','Porch lights','Keep the cul-de-sac alive.'],
  ['pier','Last ferry','Open the customs corridor.'],
  ['town','Night market','Carry medicine through the alleys.'],
  ['blackwater','Low visibility','Cut through the mist at the sluices.'],
  ['vesper','Room service','Bring the hotel back online.'],
  ['evergreen','Mountain rescue','Link the patrol radios.'],
  ['eden','New growth','Restore the irrigation system.']
];
export function weekly(offset=0){
  const k=Math.floor((Date.now()-epoch)/week)+offset;
  const id=new Date(epoch+k*week).toISOString().slice(0,10);
  // Keep archived challenges on the district assigned at the time.
  const launch=Date.UTC(2026,11,28);
  const slot=epoch+k*week<launch?(k%5+5)%5:(k-(launch-epoch)/week+5)%rotation.length;
  const [map,title,description]=rotation[slot];
  const difficulty=['siege','survival','siege','nightmare'][((k%4)+4)%4];
  let seed=2166136261;
  for(const c of id)seed=Math.imul(seed^c.charCodeAt(0),16777619);
  return {id,map,title,description,difficulty,seed:seed>>>0};
}
export function roomOptions(m,map,hunt,seed){
  if(!hunt&&typeof m.weekly==='string'){
    for(let i=0;i>-4;i--){
      const event=weekly(i);
      if(m.weekly===event.id&&map===event.map)
        return {difficulty:event.difficulty,weekly:event.id,seed:event.seed,endless:false};
    }
  }
  const difficulty=difficulties.includes(m.difficulty)?m.difficulty:'survival';
  const hordeSize=!hunt&&hordeSizes.includes(m.hordeSize)?m.hordeSize:1;
  const options={difficulty,hordeSize,weekly:'',seed:seed??Math.floor(Math.random()*4294967295),endless:map==='fortress'||!hunt&&m.endless===true};
  if(!hunt&&validSwarm(m.swarm)){
    options.swarm={amount:m.swarm.amount,density:m.swarm.density};
    options.hordeSize=1;
  }
  if(map==='fortress')options.protectGenerator=m.protectGenerator!==false;
  return options;
}
