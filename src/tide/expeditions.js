// Shared by the picker, atlas, simulation and renderer. Each mission has
// its own playable limits, approach roads, starting point and end condition.
export const expeditions={
  county:{name:'Blackpine County',region:'Open world',art:'town',summary:'Save Lantern Row or run Lifeline deliveries across four districts to call the last ferry.',run:'Open patrol',bounds:[1,639,1,639]},
  rail:{name:'Last Train',region:'Ironworks',art:'pier',summary:'Throw both switches, defend the signal and board the rescue train before it leaves.',run:'Rail evacuation',bounds:[37,316,17,122],spawn:[134,91,.57]},
  spans:{name:'Highwater',region:'Millbrook',art:'ashfield',summary:'Lead three households to safety across the skybridges. Keep the rooftop beacon lit until the rescue arrives.',run:'Rooftop rescue',bounds:[77,290,127,281],spawn:[166,203,-.66]}
};
export const levels=[.7,1,1.15,1.3,2];
export const trainZ=70;
export const homes=[[130,168],[184,168],[238,168],[238,228],[184,228],[130,228]];
// Each link meets the roof flush. The north-south span is offset from the stairs.
export const spans=[[157,168,34,3.4],[211,168,34,3.4],[245,198,3.4,44],[211,228,34,3.4],[157,228,34,3.4],[123,198,3.4,44]];
export const stops={
  rail:[[88,86,0,'Yard switch'],[219,51,0,'Signal box'],[155,82,0,'Call the train'],[155,74,0,'Board the train']],
  spans:[[130,168,8,'Birch family'],[238,168,8,'Alder family'],[238,228,8,'Cedar family'],[130,228,8,'Rescue beacon']]
};
export function points(mode){
  return (stops[mode]||[]).map(([x,z,y,name],id)=>({x,z,y,name,id,goal:true}));
}
export function tasks(g){
  const m=g.mission;
  if(!m||g.victory)return [];
  const a=points(g.mode),count=g.mode==='rail'?2:3;
  if(m.mask!==(1<<count)-1)return a.slice(0,count).filter(p=>!(m.mask&1<<p.id));
  if(g.mode==='rail'&&m.arrived)return [a[3]];
  return [a[count]];
}
export function objective(g,p){
  const choices=tasks(g);
  return choices.sort((a,b)=>(a.x-p.x)**2+(a.z-p.z)**2-(b.x-p.x)**2-(b.z-p.z)**2)[0];
}
export function trainX(g){
  const m=g.mission;
  if(!m?.started||g.mode!=='rail')return -160;
  const t=Math.max(0,Math.min(1,(m.held-12)/13));
  return 178-298*(1-t)**2+Math.min(380,(m.departed||0)**2*2.6);
}
