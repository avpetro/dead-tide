import {restoreFrame} from 'tide/frames.js';
import {packInput,unpackFrame} from 'tide/wire.js';
import {decodeHorde} from 'relay';

// Cloudflare runs the game. Keep its baseline separate from decoded actors.
// The game consumes packets directly; serialized socket adapters remain usable.
export function serverLink(){
  let ws,base,heartbeat,closed=false,seen=0,acknowledged=0,round=0,nonce=0,sentAt=0,wire=1;
  const emit=message=>{
    if(closed)return;
    if(link.onpacket)link.onpacket(message);
    else link.onmessage?.({data:JSON.stringify(message)});
  };
  function send(msg){
    if(ws?.readyState!==1)return;
    const packet={...msg,round,seen};
    ws.send(JSON.stringify(wire===2&&msg.type==='input'?packInput(packet):packet));
    acknowledged=seen;
  }
  function ping(){
    sentAt=performance.now();
    send({type:'ping',nonce:++nonce});
  }
  function close(){
    if(closed)return;
    closed=true;link.readyState=3;
    clearInterval(heartbeat);
    window.removeEventListener('pagehide',close);
    ws?.close();link.onclose?.();
  }
  function fail(){
    emit({type:'error',text:'The game server disconnected. Use Search for game or your invite to rejoin.'});
    close();
  }
  function open(m){
    const url=new URL('/live',location.href);
    url.protocol=location.protocol==='https:'?'wss:':'ws:';
    url.searchParams.set('mode',m.mode);
    if(m.mode==='join')url.searchParams.set('code',m.code);
    ws=new WebSocket(url);
    ws.onopen=()=>{
      send({...m,wire:2});
      heartbeat=setInterval(ping,2500);
    };
    ws.onerror=fail;
    ws.onclose=close;
    ws.onmessage=({data})=>{
      let msg;
      try{msg=unpackFrame(JSON.parse(data))}catch{return fail()}
      if(msg.type==='pong'){
        if(msg.nonce===nonce){
          const rtt=performance.now()-sentAt;
          link.ping=Math.round(link.ping ? .6*link.ping+.4*rtt:rtt);
          link.wait=msg.wait;link.queue=msg.queue;
        }
        return;
      }
      if(msg.type==='welcome'){
        wire=link.wire=msg.wire===2?2:1;
        link.playerId=msg.id;ping();
      }
      if(msg.type==='welcome'||msg.type==='error'){emit(msg);return}
      const next=restoreFrame(base,msg);
      if(!next){send({type:'refresh'});return}
      base=next;
      round=next.round;seen=next.frame;
      emit({...next,enemies:decodeHorde(next.enemies)});
      // Under load the room coalesces frames in steps of eight. Advance
      // from the last acknowledgment even when frame numbers skip.
      if(seen-acknowledged>=6&&!next.players.find(p=>p.id===link.playerId)?.hp)send({type:'seen'});
    };
  }
  const link={readyState:0,transport:'Cloudflare',close,
    send(raw){link.sendPacket(JSON.parse(raw))},
    sendPacket(m){
      if(closed)return;
      if(!ws&&m.type==='enter')open(m);else send(m);
    }
  };
  window.addEventListener('pagehide',close);
  queueMicrotask(()=>{if(!closed){link.readyState=1;link.onopen?.()}});
  return link;
}
