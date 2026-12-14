// Upgrade an existing seat in place. The authenticated room service exchanges
// SDP only between each guest and its host. Never send the room token to peers.
export function directLinks(ticket,signal,receive,opened,enabled=true){
  const hosting=ticket.id===ticket.host, peers=new Map();
  let closed=false;
  const supported=enabled&&typeof RTCPeerConnection==='function';
  const valid=p=>p&&!closed&&!p.stopped&&peers.get(p.id)===p;
  const ready=p=>valid(p)&&p.channel?.readyState==='open';
  function stop(p){
    if(!p||p.stopped)return;
    p.stopped=true;
    clearTimeout(p.deadline);p.finishIce?.();
    if(!hosting&&!closed&&p.offered&&!p.cleared)signal({done:true}).catch(()=>{});
    try{p.channel?.close()}catch{}
    try{p.pc?.close()}catch{}
  }
  function connect(p,channel){
    if(!valid(p)||channel.label!=='tide'||p.channel){channel.close();return}
    p.channel=channel;
    channel.onclose=channel.onerror=()=>stop(p);
    channel.onmessage=({data})=>{
      if(!valid(p)||typeof data!=='string'||data.length>(hosting?49152:196608))return;
      let message;
      try{message=JSON.parse(data)}catch{return}
      if(message&&typeof message==='object')receive(p.id,message);
    };
    let active=false;
    const start=()=>{
      if(!ready(p)||active)return;
      active=true;clearTimeout(p.deadline);
      opened(p.id);
    };
    channel.onopen=start;
    if(channel.readyState==='open')queueMicrotask(start);
  }
  // One offer and answer including the candidates. Don't wait indefinitely
  // for a STUN response on a restricted network.
  async function describe(p,description){
    const pc=p.pc;
    await pc.setLocalDescription(description);
    if(!valid(p))return;
    if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
      const timer=setTimeout(()=>p.finishIce(),2600);
      p.finishIce=()=>{
        clearTimeout(timer);pc.onicegatheringstatechange=null;
        p.finishIce=null;resolve();
      };
      pc.onicegatheringstatechange=()=>{
        if(pc.iceGatheringState==='complete')p.finishIce?.();
      };
      pc.onicegatheringstatechange();
    });
    return pc.localDescription?.sdp;
  }
  async function post(p,body){
    if(!valid(p))return;
    try{await signal(body)}
    catch{if(valid(p))await signal(body)}
  }
  async function start(id,offer){
    if(!supported||closed||peers.has(id))return;
    const p={id};peers.set(id,p);
    try{
      const pc=p.pc=new RTCPeerConnection({
        iceServers:[{urls:'stun:stun.l.google.com:19302'}]
      });
      p.deadline=setTimeout(()=>stop(p),18000);
      pc.onconnectionstatechange=()=>{
        if(pc.connectionState==='failed'||pc.connectionState==='closed')stop(p);
      };
      if(hosting){
        pc.ondatachannel=e=>connect(p,e.channel);
        await pc.setRemoteDescription({type:'offer',sdp:offer});
        const answer=await describe(p,await pc.createAnswer());
        if(answer)await post(p,{guest:id,answer});
      }else{
        connect(p,pc.createDataChannel('tide',{ordered:true}));
        const sdp=await describe(p,await pc.createOffer());
        if(sdp){p.offered=true;await post(p,{offer:sdp})}
      }
    }catch{stop(p)} // A failed upgrade leaves the same relay connection running.
  }
  function sync(result){
    if(closed||!supported)return;
    if(hosting){
      const members=new Set(result.players.map(q=>q.id));
      for(const [id,p] of peers)if(!members.has(id)){stop(p);peers.delete(id)}
      for(const {id,offer} of result.offers||[]){
        if(id!==ticket.id&&members.has(id)&&typeof offer==='string')start(id,offer);
      }
    }else{
      const p=peers.get(ticket.host);
      if(valid(p)&&result.answer&&!p.answered){
        p.answered=true;
        p.pc.setRemoteDescription({type:'answer',sdp:result.answer})
          .then(()=>post(p,{done:true})).then(()=>{p.cleared=true})
          .catch(()=>{if(!ready(p))stop(p)});
      }
    }
  }
  if(!hosting)start(ticket.host);
  // Never queue a long stream of old worlds on a weak uplink. Skip
  // superseded poses, retaining distinct gameplay events in the relay.
  const writable=p=>ready(p)&&!(p.channel.bufferedAmount>(hosting?8192:6144));
  return {
    sync,
    writable:id=>!!writable(peers.get(id)),
    ready:id=>!!ready(peers.get(id)),
    send(id,raw){
      const p=peers.get(id);
      if(!writable(p))return false;
      try{p.channel.send(raw);return true}catch{stop(p);return false}
    },
    close(){
      closed=true;
      for(const p of peers.values())stop(p);
      peers.clear();
    }
  };
}
