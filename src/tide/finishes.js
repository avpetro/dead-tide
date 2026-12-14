// Shared cosmetic IDs only. No combat attributes depend on finish.
export const finishes=[
  {id:'field',name:'Field Issue',base:0x424a43,trim:0x1d2525,accent:0xc7b393,motif:'Brushed alloy',cue:'Mechanical click'},
  {id:'tide',name:'Deep Tide',base:0x15303f,trim:0x366175,accent:0x40eed7,motif:'Bathymetric lines',cue:'Sonar'},
  {id:'ember',name:'Caldera',base:0x271f21,trim:0x994d32,accent:0xff6329,motif:'Volcanic glass',cue:'Embers'},
  {id:'frost',name:'Glacier',base:0xd6e5ec,trim:0x376692,accent:0x6adfff,motif:'Fractured ice',cue:'Ice crystals'},
  {id:'royal',name:'Gilded Hour',base:0x191b26,trim:0x936332,accent:0xffd477,motif:'Art Deco inlay',cue:'Bell'},
  {id:'ion',name:'Ion Storm',base:0x26184d,trim:0x495bc3,accent:0xd674ff,motif:'Plasma circuit',cue:'Electric arc'},
  {id:'signal',name:'First Response',base:0xe6d7b9,trim:0x34393a,accent:0xff5120,motif:'Rescue stripes',cue:'Radio chirp'}
].map(f=>({...f,pattern:f.id}));
export function finishBy(id){
  return finishes.find(f=>f.id===id)||finishes[0];
}
