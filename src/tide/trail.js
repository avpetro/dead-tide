import {dist,clear,sameLevel,arenaFor} from 'tide/shared.js';

// The simulation sends four bits and the next lead. The artwork, coordinates
// and story live in the client, so a packet never supplies a journal entry.
const records={
  aquarium:{title:'Tag 41',notes:[
    ['Intake lab','Salt and a scrap of orange plastic from the filter. The number on it matches a tag we fitted seven summers ago.'],
    ['Bakery','Three late coffees. On the back, the divers have drawn a route under the tunnel.'],
    ['Dry room','“Tag 41 has come home. All the rays are keeping clear of it.”'],
    ['Reef Nursery','The tag is moving up the stairs. I can hear the wet steps between pings.']
  ]},
  mesa:{title:'Tomorrow’s watch',notes:[
    ['Clock room','The clocks agree. The incoming signal is twenty-four hours early.'],
    ['Breaker room','The fuse is cold. Even with the whole array unplugged, the speaker keeps reading names.'],
    ['Night office','The night crew ticked off each name as they heard it. Mine is at the bottom.'],
    ['Radio Lab','I know the voice on tomorrow’s recording. It’s mine, telling today’s crew to run.']
  ]},
  abbey:{title:'The ninth toll',notes:[
    ['Vestry','Eight holes punched in a prayer card. One bell for each boat lost on the rocks below.'],
    ['Herb room','The boy we pulled out of the surf woke at the sound of the bell. He asked for his father by name.'],
    ['Bindery','The same boy and his father appear on the list of the drowned. The paper is a century old.'],
    ['Scriptorium','A ninth name in wet ink. The boy says his father can hear the bells down there.']
  ]},
  evergreen:{title:'Last chair',notes:[
    ['Boot room','A lift pass stamped 17 times today. The mountain closed at noon.'],
    ['First aid','Patrol brought down a man with no boots. By the time they opened the sled, all they found was snow.'],
    ['Wax shed','Two left boots, both tagged Room 9. The soles match the tracks under the cable.'],
    ['Summit Lodge','The key turns. Behind the door, someone is stamping the snow off their feet.']
  ]},
  eden:{title:'Under glass',notes:[
    ['Seed bank','The envelope is moving. Inside I find a single folded wing.'],
    ['Potting room','Someone crossed out the column for sunlight and wrote “pulse”.'],
    ['Hatching room','Every cocoon split at once, the minute the sprinklers came on.'],
    ['Butterfly House','The pattern on the wings is a fingerprint. I put my thumb beside it. A perfect match.']
  ]},

  ashfield:{title:'The empty bus',notes:[
    ['Pump access','The school pass is still dry. The name beneath the plastic is mine.'],
    ['East culvert','Route 6 went down Juniper at 08:10. It came back eight minutes later with every window painted black.'],
    ['Overflow pipe','A driver counts the passengers aloud. At thirty-two, someone under the floor whispers thirty-three.'],
    ['The Foster Place','The class is lined up in front of the school. A second row of faces looks up through the storm drain.']
  ]},
  vesper:{title:'The late checkout',notes:[
    ['Linen chute','Room 214. The night porter has changed the sheets five times since midnight. Nobody has come downstairs.'],
    ['Service lift','Stamped at 02:17. The lift operator circled a floor below the boilers.'],
    ['Cold room','One breakfast. Thirty settings. There is a long black hair stitched through the signature.'],
    ['East Suites','The brass key is warm. Behind the wall, the service bell rings once for every person in the room.']
  ]},
  town:{title:'The thirteenth bell',notes:[
    ['West cellar','The tag reads “wine”. Every cask on the rack is full of salt.'],
    ['North transept','There are teeth marks around the rim. Inside, someone scratched the date of tomorrow’s service.'],
    ['South burial gallery','The chapel seal is still intact. Whatever rang the thirteenth bell was already inside.'],
    ['Grand Hotel','Room 13 is missing from the guest register. From the landing, I can hear someone asking for a wake-up call.']
  ]},
  pier:{title:'The last ferry',notes:[
    ['East service spur','The water dropped six feet in a minute. The tide marks on the pilings are handprints.'],
    ['West vault','“There are forty people on my manifest. I counted forty-one shadows on deck.”'],
    ['South cut','The watch stopped at 02:17. It was still strapped around the outside of a diving suit. The suit was empty.'],
    ['Signal House','A voice repeats the ferry’s call sign. In the background the ship’s horn is answering from under the pier.']
  ]},
  blackwater:{title:'Station zero',notes:[
    ['Northwest feed','A cable leaves the grid here. The red pencil line ends at a room missing from the plans.'],
    ['Southeast loop','It hums even when the power is off. The rhythm matches a resting heartbeat.'],
    ['North return','Every shift this week was signed in by the same engineer. Her badge went into the water in February.'],
    ['Boiler House','The last pressure reading is in a shaking hand. “No leak. Something is breathing in the intake.”']
  ]}
};
const entriesByArena=new WeakMap();
export function entries(a){
  if(a.id==='fortress')return [];
  if(entriesByArena.has(a))return entriesByArena.get(a);
  const list=[...a.under.finds,...a.streetFinds,a.surfaceFind].map((q,i)=>({...q,index:i,place:q.building||records[a.id].notes[i][0],note:records[a.id].notes[i][1]}));
  entriesByArena.set(a,list);return list;
}
export function countFound(mask){return (mask&1)+(mask>>1&1)+(mask>>2&1)+(mask>>3&1)}
export function nextLead(mask,random=Math.random){
  const pool=[0,1,2,3].filter(i=>!(mask&(1<<i)));
  return pool.length?pool[Math.floor(random()*pool.length)]:-1
}
export function inspectable(p,list,found,solid){
  if(p.hp<=0||p.vault||p.y>.95)return;
  return list.find(q=>!(found&(1<<q.index))&&sameLevel(q,p)&&dist(q,p)<=2.15&&clear(p,q,0,solid));
}
const book={};
function read(id){
  if(book[id]===undefined){
    try{book[id]=(+localStorage.getItem('tide-journal-'+id))&15}catch{book[id]=0}
  }
  return book[id];
}
export function archive(id,mask){
  const combined=read(id)|(mask&15);
  if(book[id]===combined)return;
  book[id]=combined;
  try{localStorage.setItem('tide-journal-'+id,String(combined))}catch{}
}
export const journalTotal=Object.keys(records).length*4;
export function journalCount(){return Object.keys(records).reduce((total,id)=>total+countFound(read(id)),0)}
export function journalHTML(active){
  if(!Object.hasOwn(records,active))active='ashfield';
  let result='<h3>Field journal</h3><p>In Survival, search for the green cases. Hold M for a lead, then use E to recover a clue for the whole squad. Each find pays $100 per player. The fourth pays $500.</p>';
  for(const id of [active,...Object.keys(records).filter(k=>k!==active)]){
    const a=arenaFor(id),mask=read(id);
    result+='<details '+(id===active?'open':'')+'><summary>'+a.name+' &nbsp; · &nbsp; '+countFound(mask)+'/4</summary><h4>'+records[id].title+'</h4>';
    for(const q of entries(a)){
      const unlocked=mask&(1<<q.index);
      result+='<div class="journalEntry"><b>'+(unlocked?q.name:'Undiscovered')+'</b><small>'+(q.floor<0?'B1':q.floor?'2F':'1F')+' · '+q.place+'</small>'+(unlocked?'<p>'+q.note+'</p>':'')+'</div>'
    }
    result+='</details>'
  }
  return result;
}
