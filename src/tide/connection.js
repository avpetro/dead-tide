import {restoreFrame} from 'tide/frames.js';
import {packInput,readPacket} from 'tide/wire.js';
import {decodeHorde} from 'relay';

// Cloudflare runs the game. Keep its baseline separate from decoded actors.
// The game consumes packets directly; serialized socket adapters remain usable.
const retryWindow=75000;
export function serverLink(lowData=false){
  let ws,base,heartbeat,closed=false,seen=0,acknowledged=0,round=0,nonce=0,sentAt=0,wire=1;
  let token,room,retry,deadline,handshake,lastFrame,attempt=0,expires=0;
  const active=()=>base?.phase==='wave'||base?.phase==='break';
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
  function retire(code){
    clearInterval(heartbeat);clearTimeout(handshake);clearTimeout(retry);
    const old=ws;ws=null;
    if(old&&old.readyState<2)old.close(code);
  }
  function close(){
    if(closed)return;
    closed=true;link.readyState=3;link.reconnecting=false;
    clearTimeout(retry);clearTimeout(deadline);
    window.removeEventListener('pagehide',close);
    window.removeEventListener('online',online);
    if(token)send({type:'leave'});
    token=null;retire(1000);link.onclose?.();
  }
  function fail(text,reason){
    if(reason)link.lastIssue=reason;
    emit({type:'error',text});
    close();
  }
  function reconnect(reason){
    if(closed)return;
    if(!link.reconnecting){
      link.lastIssue=globalThis.navigator?.onLine===false?'offline':reason;
      if(!token||!room||!active())
        return fail('The game server disconnected. Search for the squad to rejoin.');
      link.reconnecting=true;attempt=0;
      expires=Date.now()+retryWindow;
      deadline=setTimeout(()=>fail('Could not reach the room in 75 seconds. Search for the squad to rejoin.'),retryWindow);
    }
    // Retire a half-open connection first. No controls survive a transport change.
    retire(4001);
    const delay=Math.min(2500,250*2**attempt++);
    retry=setTimeout(()=>open({type:'enter',mode:'join',code:room,resume:token}),delay);
    link.onreconnecting?.({attempt,reason:link.lastIssue,seconds:Math.max(0,Math.ceil((expires-Date.now())/1000))});
  }
  function online(){
    // Wi-Fi has returned. Don't wait out the backoff on a dead connection.
    if(closed||!link.reconnecting||ws?.readyState===1)return;
    retire(4001);
    open({type:'enter',mode:'join',code:room,resume:token});
  }
  function open(m){
    if(closed)return;
    const url=new URL('/live',location.href);
    url.protocol=location.protocol==='https:'?'wss:':'ws:';
    url.searchParams.set('mode',m.mode);
    if(m.mode==='join')url.searchParams.set('code',m.code);
    try{ws=new WebSocket(url)}catch{return reconnect('socket error')}
    const channel=ws;channel.binaryType='arraybuffer';
    let admitted=false,resumeSeq,lastPong,probe=0,requested=-Infinity;
    function refresh(){
      if(Date.now()-requested<550)return;
      requested=Date.now();
      send({type:'refresh'});
    }
    // Give a busy room time to wake and return its first complete frame.
    // A live socket with a missing welcome can still be retried quickly.
    if(link.reconnecting)handshake=setTimeout(()=>{
      if(channel===ws)reconnect('timeout');
    },Math.min(15000,6000+attempt*2000));
    channel.onopen=()=>{
      if(channel!==ws)return;
      if(link.reconnecting){
        clearTimeout(handshake);
        handshake=setTimeout(()=>{if(channel===ws)reconnect('timeout')},Math.min(9000,3000+attempt*1000));
      }
      // Friend invitations travel only inside the handshake. Reconnects
      // reclaim a seat with its own rotating credential.
      send({...m,wire:2,recovery:true,canker:true,compact:true,lowData,
        listed:m.mode==='host'&&!m.inviteOnly,publicOnly:m.mode==='join'&&!m.invite});
    };
    channel.onerror=()=>{if(channel===ws)reconnect('socket error')};
    channel.onclose=({code}={})=>{
      if(closed||channel!==ws)return;
      const reason=Number.isInteger(code)?'close '+code:'socket error';
      if((code===1000||code===1001)&&!link.reconnecting&&!active()){link.lastIssue=reason;close()}
      else reconnect(reason);
    };
    channel.onmessage=({data})=>{
      if(channel!==ws)return;
      let msg;
      try{msg=readPacket(data,base)}catch{return fail('Invalid server update. Rejoin the squad.','invalid packet')}
      if(msg?.type==='error'){
        if(link.reconnecting&&['Room busy. Try again shortly.','Connection timed out.'].includes(msg.text))
          return reconnect('timeout');
        const reason=msg.text==='Too many controls.'?'too many controls':
          msg.text==='Connection timed out.'?'timeout':link.reconnecting?'session expired':'server';
        return fail(msg.text,reason);
      }
      if(msg?.type==='pong'){
        lastPong=Date.now();
        if(msg.nonce===nonce){
          const rtt=performance.now()-sentAt;
          link.ping=Math.round(link.ping ? .6*link.ping+.4*rtt:rtt);
          link.wait=msg.wait;link.queue=msg.queue;
        }
        return;
      }
      if(msg?.type==='welcome'&&!admitted){
        // Never put the rotating credential in a URL, game state or saved settings.
        const {resume,...welcome}=msg;
        if(link.reconnecting&&(!msg.resumed||msg.id!==link.playerId||msg.code!==room||!resume))
          return fail('Your seat is no longer available. Rejoin the squad.','session expired');
        token=resume;room=msg.code;admitted=true;
        wire=link.wire=msg.wire===2?2:1;
        link.playerId=msg.id;
        if(link.reconnecting){
          base=null;seen=acknowledged=0;
          resumeSeq=msg.seq;
        }
        // A ping acknowledges receipt of the rotated credential. A socket
        // that missed its welcome must still be able to retry the old one.
        lastPong=Date.now();
        heartbeat=setInterval(()=>{
          const now=Date.now();
          // A long render or a sleeping desktop can delay the JS timer
          // and BOTH listeners. Ask for a fresh baseline before retiring
          // a socket that may already have healthy packets in its queue.
          if(!link.reconnecting&&active()&&(now-lastFrame>=4500||now-lastPong>=7500)){
            if(probe&&now-probe>=2200)return reconnect('timeout');
            if(!probe){probe=now;refresh()}
          }else probe=0;
          ping();
        },2500);
        ping();
        if(!link.reconnecting)emit(welcome);
        return;
      }
      if(!admitted||!msg)return;
      const next=restoreFrame(base,msg);
      if(!next){refresh();return}
      const me=next.players.find(p=>p.id===link.playerId);
      base=next;lastFrame=Date.now();probe=0;
      round=next.round;seen=next.frame;
      if(link.reconnecting){
        if(!me)return fail('Your seat is no longer available. Rejoin the squad.','session expired');
        clearTimeout(handshake);clearTimeout(deadline);
        link.reconnecting=false;
        link.onresumed?.({seq:Math.max(resumeSeq||0,me.ack||0)});
      }
      emit({...next,enemies:decodeHorde(next.enemies)});
      // Under load the room coalesces frames in steps of eight. Advance
      // from the last acknowledgment even when frame numbers skip.
      if(seen-acknowledged>=6&&!me?.hp)send({type:'seen'});
    };
  }
  const link={readyState:0,transport:'Cloudflare',close,reconnecting:false,
    send(raw){link.sendPacket(JSON.parse(raw))},
    sendPacket(m){
      if(m.type==='bandwidth')lowData=!!m.lowData;
      if(closed||link.reconnecting)return;
      if(!ws&&m.type==='enter')open(m);else send(m);
    }
  };
  window.addEventListener('pagehide',close);
  window.addEventListener('online',online);
  queueMicrotask(()=>{if(!closed){link.readyState=1;link.onopen?.()}});
  return link;
}
