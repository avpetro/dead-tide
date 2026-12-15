// The same Monday gives everyone the same expedition, including archived weeks.
const week=604800000,epoch=Date.UTC(2025,0,6);
const rotation=[
  ['ashfield','Porch lights','Keep the cul-de-sac alive.'],
  ['pier','Last ferry','Open the customs corridor.'],
  ['town','Night market','Carry medicine through the alleys.'],
  ['blackwater','Low visibility','Cut through the mist at the sluices.'],
  ['vesper','Room service','Bring the hotel back online.']
];
export function weekly(offset=0){
  const k=Math.floor((Date.now()-epoch)/week)+offset;
  const id=new Date(epoch+k*week).toISOString().slice(0,10);
  const [map,title,description]=rotation[(k%5+5)%5];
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
  const difficulty=['siege','nightmare'].includes(m.difficulty)?m.difficulty:'survival';
  const options={difficulty,weekly:'',seed:seed??Math.floor(Math.random()*4294967295),endless:map==='fortress'||!hunt&&m.endless===true};
  if(map==='fortress')options.protectGenerator=m.protectGenerator!==false;
  return options;
}
