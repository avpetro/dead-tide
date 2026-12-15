import {county,join,drop,tick,countyPacket,cleanInput,idle} from './simulation.mjs';

export const countyIndex=env=>env.ROOMS.get(env.ROOMS.idFromName('directory/county-v2'));
const send=(ws,m)=>ws.send(JSON.stringify(m));

// Public expedition rooms share the existing Durable Object binding. Each
// county lives only while humans are connected, separate from arena saves.
export function countySocket(room,url,code){
  const [client,server]=Object.values(new WebSocketPair());
  const response=()=>new Response(null,{status:101,webSocket:client});
  server.accept();
  const reject=msg=>{send(server,{error:msg});server.close(1000);return response()};
  const create=!url.searchParams.get('code');
  if(!room.county&&!create)return reject('That county has closed.');
  if(room.county&&create)return reject('Try opening another county.');
  if(!room.county){
    const get=k=>Number(url.searchParams.get(k));
    room.county=county({density:get('density'),total:get('total'),difficulty:get('difficulty')});
    room.created=Date.now();
    for(let i=0;i<Math.min(3,Math.floor(get('bots')));i++)join(room.county,['Mara','Ellis','Jay'][i],true);
  }
  const g=room.county,links=room.links;
  if(g.players.length>=5)return reject('That county is full.');
  const player=join(g,(url.searchParams.get('name')||'').replace(/[^a-z0-9 ._-]/ig,'').trim().slice(0,16)||'Survivor');
  const link={player,time:Date.now(),queue:[],last:idle,credits:50,at:Date.now()};
  links.set(server,link);
  function list(){
    const data=links.size&&g.players.length<5?{code,phase:'wave',names:g.players.map(p=>p.name),created:room.created,claimed:g.sites.filter(s=>s.level).length}:null;
    room.ctx.waitUntil(countyIndex(room.env).advertise(code,data).catch(()=>{}));
  }
  function leave(){
    if(!links.delete(server))return;
    drop(g,player);list();
    if(!links.size){clearInterval(room.timer);room.timer=null;room.county=null}
    try{server.close(1000)}catch{}
  }
  link.leave=leave;
  server.addEventListener('close',leave);server.addEventListener('error',leave);
  server.addEventListener('message',e=>{
    const now=Date.now();
    link.credits=Math.min(50,link.credits+(now-link.at)*.04)-1;link.at=now;
    if(typeof e.data!=='string'||e.data.length>560||link.credits<0)return leave();
    try{
      const i=cleanInput(JSON.parse(e.data));
      if(link.queue.length>=5)link.queue.shift();
      link.queue.push(i);link.time=now;
    }catch{leave()}
  });
  send(server,{id:player.id});list();
  if(!room.timer){
    let frame=0,events=[];
    room.timer=setInterval(()=>{
      const inputs={};
      for(const c of links.values()){
        if(Date.now()-c.time>30000){c.leave();continue}
        const i=c.queue.shift();
        if(i)c.last={...i,use:false,role:false,heal:false,recruit:false,service:false,reload:false,seq:0};
        inputs[c.player.id]=i||(Date.now()-c.time>280?idle:c.last);
      }
      if(!links.size)return;
      tick(g,inputs);events.push(...g.events);
      if(++frame%2)return;
      g.events=events;events=[];
      for(const [ws,c] of links){
        try{if(!(ws.bufferedAmount>160000))ws.send(countyPacket(g,c.player))}catch{c.leave()}
      }
      if(frame%300===0)list();
    },50);
  }
  return response();
}
