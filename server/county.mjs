import {tuneCounty,county,join,drop,tick,prepareCountyFrame,countyPacket,cleanInput,idle} from './simulation.mjs';

export const countyIndex=env=>env.ROOMS.get(env.ROOMS.idFromName('directory/county-v3'));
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
    room.county=county({mode:url.searchParams.get('field'),density:get('density'),total:get('total'),difficulty:get('difficulty')});
    room.created=Date.now();
    room.county.capacity=get('capacity')===4?4:5;
    room.county.spawn=[0,1,2,3,4,5].includes(get('spawn'))&&url.searchParams.has('spawn')?get('spawn'):5;
    room.county.lobby=get('lobby')===1;room.county.ready=[];
  }
  const g=room.county,links=room.links;
  if(g.players.length>=g.capacity||g.mission&&g.victory)return reject('This run is full or complete.');
  const player=join(g,(url.searchParams.get('name')||'').replace(/[^a-z0-9 ._-]/ig,'').trim().slice(0,16)||'Survivor',false,g.spawn);
  g.host??=player.id;
  function customize(msg){
    if(['rescue','repair','flare','battery'].includes(msg.kit))player.kit=msg.kit;
    if(['field','tide','ember','frost','royal','ion','signal'].includes(msg.finish))player.finish=msg.finish;
    if([0,1,2,3,4].includes(msg.character))player.character=msg.character;
  }
  customize({...Object.fromEntries(url.searchParams),character:Number(url.searchParams.get('character')??-1)});
  if(create)for(let i=0;i<Math.min(g.capacity-2,Math.floor(Number(url.searchParams.get('bots'))));i++)
    join(g,['Mara','Ellis','Jay'][i],true,g.spawn);
  const link={player,lowData:url.searchParams.get('lowData')==='1',time:Date.now(),queue:[],last:{...idle,yaw:player.yaw,pitch:player.pitch},credits:50,at:Date.now()};
  links.set(server,link);
  function list(){
    const data=links.size&&g.players.length<g.capacity&&!(g.mission&&g.victory)?{code,field:g.mode,capacity:g.capacity,
      bots:g.players.filter(a=>a.bot).length,swarm:{density:g.density},difficulty:['easy','survival','siege','nightmare','impossible'][[.7,1,1.15,1.3,2].indexOf(g.difficulty)],
      phase:g.lobby?'lobby':'wave',names:g.players.map(p=>p.name),created:room.created,claimed:g.sites.filter(s=>s.level).length}:null;
    room.ctx.waitUntil(countyIndex(room.env).advertise(code,data).catch(()=>{}));
  }
  function leave(){
    if(!links.delete(server))return;
    drop(g,player);g.ready=g.ready.filter(i=>i!==player.id);
    if(g.host===player.id)g.host=g.players.find(a=>!a.bot)?.id;
    list();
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
      const msg=JSON.parse(e.data);
      if(msg.type==='ping'&&Number.isSafeInteger(msg.nonce)){
        send(server,{type:'pong',nonce:msg.nonce});return;
      }
      if(msg.type==='bandwidth'){link.lowData=msg.lowData===true;return}
      if(msg.type==='tune'&&player.id===g.host){tuneCounty(g,msg);list();return}
      if(g.lobby){
        if(msg.type==='start'&&g.host===player.id){g.lobby=false;list()}
        if(msg.type==='customize')customize(msg);
        if(msg.type==='standby')g.ready=msg.ready?[...new Set([...g.ready,player.id])]:g.ready.filter(i=>i!==player.id);
        return;
      }
      const i=cleanInput(msg);
      if(link.queue.length>=5)link.queue.shift();
      link.queue.push(i);link.time=now;
    }catch{leave()}
  });
  send(server,{id:player.id});list();
  if(!room.timer){
    let frame=0,events=[],previous=[];
    room.timer=setInterval(()=>{
      const inputs={};
      for(const c of links.values()){
        if(!g.lobby&&Date.now()-c.time>30000){c.leave();continue}
        const i=c.queue.shift();
        if(i)c.last={...i,tap:false,kit:false,use:false,role:false,heal:false,recruit:false,service:false,reload:false,seq:0};
        inputs[c.player.id]=i||(Date.now()-c.time>280?{...idle,yaw:c.player.yaw,pitch:c.player.pitch}:c.last);
      }
      if(!links.size)return;
      if(g.lobby){for(const c of links.values())c.time=Date.now()}
      else if(!(g.mission&&g.victory)){
        tick(g,inputs);
        events.push(...g.events);
      }
      if(++frame%2)return;
      g.events=events;events=[];
      // The normal feed is 10 Hz. At 5 Hz include both batches of
      // effects so opting in never loses a hit or explosion.
      let regular,compact;
      for(const [ws,c] of links){
        if(ws.bufferedAmount>160000||(c.lowData&&frame%4))continue;
        const data=c.lowData
          ?compact??=prepareCountyFrame({...g,events:previous.concat(g.events)})
          :regular??=prepareCountyFrame(g);
        try{ws.send(countyPacket(g,c.player,data))}catch{c.leave()}
      }
      previous=frame%4?g.events:[];
      if(frame%300===0)list();
    },50);
  }
  return response();
}
