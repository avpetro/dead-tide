// Keep saved and network IDs stable. Material choice has no effect on stats.
export const finishes=[
  {id:'field',name:'Field Issue',base:0x424a43,trim:0x1d2525,accent:0xc7b393,motif:'Original equipment'},
  {id:'tide',name:'Slate',base:0x374450,trim:0x252e33,accent:0x9cabb1,motif:'Blue gray twill'},
  {id:'ember',name:'Walnut',base:0x704832,trim:0x33271f,accent:0xc69d75,motif:'Oiled wood and leather'},
  {id:'frost',name:'Pine',base:0x46523d,trim:0x242c23,accent:0xa9af87,motif:'Weathered olive'},
  {id:'royal',name:'Khaki',base:0x948064,trim:0x514835,accent:0xd6c09a,motif:'Desert tan'},
  {id:'ion',name:'Graphite',base:0x313334,trim:0x17191a,accent:0x969999,motif:'Matte charcoal'},
  {id:'signal',name:'Canvas',base:0xafa388,trim:0x605647,accent:0xd8ccaf,motif:'Washed sand'}
].map(f=>({...f,pattern:f.id}));
export function finishBy(id){
  return finishes.find(f=>f.id===id)||finishes[0];
}
