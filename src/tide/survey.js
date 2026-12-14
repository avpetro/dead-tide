// Pre-match scouting is local to each player. It never changes the host map,
// sends pings or reveals a journal item, relay location or active wave.
import {drawPlan,zone,planBus,planSpot} from 'tide/atlas.js';
import {storeFor} from 'tide/stores.js';
import {starts} from 'tide/shared.js';
import {keepSites} from 'tide/keep-sites.js';

const advice={
  fortress:{
    '1F':['Generator hall','Hold E at a wheel to raise a drawbridge. Press K to reinforce it. Call a free drop in the Signal room.'],
    '2F':['Gallery','Restock in the southeast corner. Press K to board, repair or brace a window. Take the northeast hatch to the roof.'],
    'Roof':['Observation deck','Use E to build or upgrade on the eight circles. Launch drones from H. Collect team supplies to the east and paid orders to the west.']
  },
  ashfield:{
    '1F':['Porch patrol','Climb the sunroom roof to reach an upstairs window. The garage and car roofs offer another way across the cul-de-sac.'],
    '2F':['Upper windows','Watch both forks from upstairs. Use a ladder to reach the roof or vault through an open window.'],
  },
  vesper:{
    '1F':['Lobby level','Note the lift and the doors to the Winter Garden. You’ll need a clear path through the lobby on your way out.'],
    '2F':['Ballroom galleries','Cross between wings above the lobby. If a wing gives way, its bridge goes with it.'],
    B1:['Service level','Find the Boiler Gallery and plan a second way to reach the ballroom. The blue signs point upstairs.']
  },
  town:{
    '1F':['Fountain square','Trace a route from Fish Market through Bell Court. Use the side streets to bypass a crowded square.'],
    '2F':['Shopfronts','Stairwells lead to quieter rooms above the market. Watch the alleys from the windows and vault out if cornered.'],
    B1:['Cellars','The cellars connect distant stairwells. Mark the stairs closest to the Transit Depot before heading below.']
  },
  blackwater:{
    '1F':['Marsh crossings','Follow the plank paths from one sluice to the other. Use the silhouettes of the works to orient yourself in fog.'],
    '2F':['Lookout posts','Scout the next crossing from upstairs before heading into the marsh. Ladders lead to the roof.'],
    B1:['Pump chambers','These passages run below the marsh. Note the vent marks and keep an eye on your return route.']
  },
  pier:{
    '1F':['Container quays','Trace the three gates from Customs to the ferry. Leave a route around the containers to reach the Fish Auction.'],
    '2F':['Dock offices','Find the upper windows overlooking the cargo lanes. Watch the stairwell when your squad splits up.'],
  }
};
const levels=['1F','2F','B1','Roof'];

export function landmarks(a,floor){
  const trader=storeFor(a),[x,z]=(a.starts||starts)[0];
  const objectives=(a.mission?.nodes||[]).filter(q=>(q.floor<0?'B1':q.floor>0?'2F':'1F')===floor);
  let sites;
  if(a.id==='fortress'){
    const rooms=a.hall.rooms;
    if(floor==='1F')return [{x,z,name:'Squad start'}, {x:0,z:0,name:'Generator'},
      ...rooms.filter(q=>!q.floor)].map(planSpot);
    if(floor==='2F')return [{...a.hall.hatch,name:'Roof hatch'},
      ...rooms.filter(q=>q.floor)].map(planSpot);
    if(floor==='Roof')return [
      ...keepSites().filter(q=>q.type==='helipad'||q.type==='drop'||q.type==='delivery'),
      ...keepSites().filter(q=>q.type==='roof'&&q.index%2===0)].map(planSpot);
    return [];
  }
  if(floor==='1F')sites=[
    {x,z,name:'Squad start'},
    {...trader,name:trader.name+' · Trader'},
    ...objectives,a.mission?.exit&&{...a.mission.exit,name:a.mission.exit.name+' · Exit'},
    a.alarm,planBus(a),a.hall?.name!==a.mission?.exit?.name&&a.hall
  ];
  else if(floor==='2F')sites=[...objectives,...a.bridges,...a.houses];
  else sites=[...objectives,...a.under.rooms,...a.ramps.map(r=>({...r,name:r.name+' stairs'}))];
  const seen=new Set();
  return sites.filter(q=>q?.name&&!seen.has(q.name)&&seen.add(q.name)).map(planSpot);
}
export function surveyHTML(a){
  return `<div class="survey">
    <canvas aria-label="North-up floor plan of ${a.name}" width="1336" height="1336"></canvas>
    <div class="surveyInfo">
      <div class="surveyPicture" aria-hidden="true"></div>
      <div class="surveyCaption">Floor plans</div>
      <h3>${a.name}</h3>
      <div class="floors" role="group" aria-label="Floor">
      ${levels.filter(l=>l==='Roof'?a.id==='fortress':l!=='B1'||a.ramps.length).map(l=>`<button data-floor="${l}">${l}</button>`).join('')}</div>
      <div class="surveyCopy" aria-live="polite"><h4></h4><p></p></div>
      <div class="surveySpots" role="group" aria-label="Locate on plan"></div>
      <div class="planKey"></div>
      <div class="planFooter">Hold <kbd>M</kbd> in a match for the live map.</div>
      <button class="done">Done</button>
    </div>
  </div>`;
}
export function mountSurvey(dialog,a){
  const pane=dialog.querySelector('.survey'),canvas=pane.querySelector('canvas');
  const buttons=pane.querySelectorAll('[data-floor]'),spots=pane.querySelector('.surveySpots');
  const caption=dialog.querySelector('h4'),tip=dialog.querySelector('p');
  const defaults=['Ground floor','Upstairs','Underground'];
  let points,level,active;
  pane.dataset.place=a.id;
  function focus(i){
    active=i;
    [...spots.children].forEach((el,j)=>el.setAttribute('aria-pressed',String(j===i)));
    drawPlan(canvas,a,level,points[i]);
  }
  function select(floor){
    level=floor;
    const n=levels.indexOf(level);
    pane.dataset.level=level;
    for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.floor===level));
    const descriptions=[
      'Look for the green trader marker. Blue stair signs lead underground and yellow ladders reach the roofs.',
      'Follow the stairs to the upper rooms. Use Space to vault through an open window.',
      'The blue signs lead back to the surface. Watch for infected climbing out of the vents.'
    ];
    caption.textContent=advice[a.id]?.[level]?.[0]||defaults[n];
    tip.textContent=advice[a.id]?.[level]?.[1]||descriptions[n];
    points=landmarks(a,level);
    const entries=[
      ['↑|Stairs up','III|Ammo','B1|Below','×|Breach'],
      ['↓|Stairs down','III|Ammo'],
      ['1F|Exit stairs','III|Ammo','×|Vent']
    ];
    if(a.id==='fortress'){
      entries[0]=['G|Generator','R|Radio','+|Field build','III|Ammo'];
      entries[1]=['↑|Roof hatch','↓|Stairs down','III|Ammo'];
      entries[3]=['D|Team drop','$|Trader drop','+|Roof pad','↓|Hatch'];
    }
    pane.querySelector('.planKey').innerHTML=entries[n].filter(row=>a.ramps.length||!row.startsWith('B1|')).map(row=>{
      const [icon,label]=row.split('|');
      return `<span><i data-symbol="${icon}">${icon}</i>${label}</span>`;
    }).join('');
    canvas.setAttribute('aria-label',a.name+' '+level+' floor plan, north up. '+points.map(q=>q.name+' at '+zone(q)).join('. '));
    spots.innerHTML=points.map(q=>`<button><span>${q.name}</span><b>${zone(q)}</b></button>`).join('');
    [...spots.children].forEach((btn,i)=>btn.onclick=()=>focus(i));
    focus(0);
  }
  for(const b of buttons)b.onclick=()=>select(b.dataset.floor);
  select('1F');
  document.fonts.ready.then(()=>{
    if(pane.isConnected)focus(active);
  });
}
