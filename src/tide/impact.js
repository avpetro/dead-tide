// One center mark and one receipt, even when a single tick clears a crowd.
// Receipts display the actual awards from the match. A streak never invents
// extra cash and remote players or predicted shots cannot award a kill.
import {sound} from 'tide/audio.js';

const white='#fffcf2',red='#ff563b',gold='#ffc052',mint='#9ff6dc';
const names={quill:'Quill',canker:'Canker',wretch:'Wretch',skitter:'Skitter',reel:'Reel',blister:'Blister',brute:'Brute',
  breaker:'Breaker',brood:'Broodmother',maw:'Maw',warden:'Boss'};
const causes={drone:'Drone',wire:'Wire',sentry:'Sentry',burst:'Burst',collapse:'Collapse',melee:'Melee',storm:'Storm'};
const css=`
#hud.dt-watching #dt-impact {display:none}
#dt-impact {position:absolute;top:50%;left:50%;width:0;height:0;pointer-events:none}
#dt-impact .mark {position:absolute;inset:-24px;width:48px;height:48px;opacity:0;filter:drop-shadow(0 1px 1px #000) drop-shadow(0 0 3px #100b)}
#dt-impact .mark .flare {display:none}
#dt-impact .mark.kill .flare {display:block}
#dt-impact .hit-number {
  position:absolute;left:clamp(31px,4.3vh,49px);top:5px;opacity:0;white-space:nowrap;
  font:clamp(15px,2.1vh,22px)/1 Cond,sans-serif;letter-spacing:.6px;
  text-shadow:0 1px 2px #000,0 0 6px #000,0 0 12px #000
}
#dt-impact .receipt {
  position:absolute;left:clamp(31px,4.3vh,49px);bottom:9px;opacity:0;white-space:nowrap;
  display:grid;grid-template-columns:auto 1fr;column-gap:6px;align-items:center;
  font:400 clamp(16px,2.05vh,22px)/1 Cond,sans-serif;letter-spacing:.75px;text-transform:uppercase;
  color:#fff8e8;text-shadow:0 1px 2px #000,0 0 6px #000,0 0 12px #000;
  transform-origin:left bottom;text-align:left;padding:3px 12px 4px 4px;
  background:linear-gradient(90deg,#0b0c0d47,transparent)
}
#dt-impact .skull {grid-row:span 2;height:1.28em;width:1.28em;color:var(--accent);filter:drop-shadow(0 1px 2px #000)}
#dt-impact .receipt.assist .skull {display:none}
#dt-impact .receipt.assist {grid-template-columns:auto}
#dt-impact .label {font-size:.86em;letter-spacing:1px}
#dt-impact .payout {color:${mint};font-family:Mono,monospace;font-size:.94em;letter-spacing:-.25px;margin-top:2px}
#dt-impact .count:not(:empty) {margin-left:7px;letter-spacing:.2px;color:var(--accent);font:400 .94em/1 Anton,sans-serif}
@media(max-width:650px) { #dt-impact .receipt {font-size:13px;bottom:7px;letter-spacing:.2px} }
`;
let ui,markAnimation,receiptAnimation,damageAnimation;
function install(){
  const hud=globalThis.document?.getElementById('hud');
  if(!hud||!document.createElement)return;
  const root=document.createElement('div');
  root.id='dt-impact';
  root.innerHTML=`<style>${css}</style>
    <svg class="mark" viewBox="-24 -24 48 48" aria-hidden="true">
      ${[0,90,180,270].map(deg=>`<g transform="rotate(${deg})">
        <path d="M4 5.6 5.6 4 14 11.1 11.1 14Z" fill="currentColor"/>
        <path class="flare" d="M12.4 15.1 15.1 12.4 18 18Z" fill="white"/>
      </g>`).join('')}
    </svg>
    <span class="hit-number"></span>
    <div class="receipt">
      <svg class="skull" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="currentColor" fill-rule="evenodd" d="M2 6 7 2H17L22 6V15L17 17V22H14.5V19H13V22H11V19H9.5V22H7V17L2 15Z
          M5 9V13L9 14 11 11Z M19 9 13 11 15 14 19 13Z M12 14 10 17H14Z"/>
      </svg>
      <span><span class="label"></span><span class="count"></span></span>
      <span class="payout"></span>
    </div>`;
  hud.append(root);
  const get=name=>root.querySelector('.'+name);
  return {mark:get('mark'),number:get('hit-number'),receipt:get('receipt'),label:get('label'),count:get('count'),payout:get('payout'),
    reduced:globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')};
}

function flash(kill,color,delay=0){
  if(!ui)return;
  const {mark,reduced}=ui;
  mark.classList.toggle('kill',kill);
  mark.style.color=color;
  markAnimation?.cancel();
  const scale=value=>'scale('+(reduced?.matches?1:value)+')';
  markAnimation=mark.animate([
    {opacity:1,transform:scale(kill?1.54:1.15)},
    {opacity:1,transform:scale(kill?.95:.73),offset:.19},
    {opacity:1,transform:scale(kill?1.08:.82),offset:.58},
    {opacity:0,transform:scale(kill?1.2:.97)}
  ],{duration:kill?265:145,delay});
}

function receipt(label,count,award,color,delay=0){
  if(!ui)return;
  const {receipt,label:caption,count:chain,payout,reduced}=ui;
  receipt.classList.toggle('assist',!count);
  receipt.style.setProperty('--accent',color);
  caption.textContent=label;
  chain.textContent=count>1?'×'+count:'';
  payout.textContent='+$'+award;
  receiptAnimation?.cancel();
  const move=key=>reduced?.matches?'none':key;
  receiptAnimation=receipt.animate([
    {opacity:1,transform:move('translate(-3px,3px) scale(1.13)')},
    {opacity:1,transform:'none',offset:.12},
    {opacity:1,transform:'none',offset:.72},
    {opacity:0,transform:move('translateY(-9px)')}
  ],{duration:count>1?1200:920,delay});
}

let lastKill=-Infinity,markLock=-Infinity,chain=0,cash=0;
export function impactFeedback(e,p,s,me=p){
  if(e.type==='start'||e.type==='wave'||(e.type==='down'&&e.id===me.id)){
    markAnimation?.cancel();receiptAnimation?.cancel();damageAnimation?.cancel();
    lastKill=markLock=-Infinity;chain=cash=0;
    return;
  }
  if(e.id!==p.id||p.id!==me.id)return;
  const melee=e.type==='melee';
  if(melee&&!e.alreadyPlayed)sound('melee');
  if(e.preview)return;
  const kill=e.type==='kill',help=e.type==='helped';
  if(!kill&&!help&&!(e.type==='shot'||melee||e.type==='postPulse'||e.type==='storm'||e.type==='detonate'))return;
  if(!kill&&!help&&!e.hit&&!e.count)return;
  ui??=install();
  // Line up the blade contact with its visible sweep and dry impact.
  const now=performance.now(),delay=melee||e.cause==='melee'?105:0;
  if(kill){
    if(now-lastKill>1350){cash=0;chain=0}
    lastKill=now;
    cash+=e.bonus;chain++;
    const special=e.bloom?'Bloom Canker':Object.hasOwn(names,e.strain)?names[e.strain]:Object.hasOwn(names,e.kind)?names[e.kind]:'';
    const detail=Object.hasOwn(causes,e.cause)?causes[e.cause]:e.assisted?'Sentry':e.head?'Headshot':'';
    const color=e.assisted?mint:e.head?gold:red;
    receipt([special,detail].filter(Boolean).join(' · ')||'Kill',chain,cash,color,delay);
    // Autonomous defenses score separately from the sight picture.
    if(!e.assisted){
      flash(true,color,delay);
      markLock=now+128+delay;
    }
    sound('kill',e.assisted?.48:1,0,chain,e.cause);
  }else if(help){
    if(now-lastKill>900)receipt('Assist',0,e.bonus,mint);
  }else{
    // A single, fixed readout replaces its predecessor on rapid hits.
    // Only the host knows which pellets, criticals and bonuses connected.
    if(ui&&e.type==='shot'&&Number.isFinite(e.damage)&&e.damage>0){
      const {number}=ui;
      number.textContent=e.damage+' DMG';
      number.style.color=e.critical?gold:s.buffs?.surge>0?'#ffa96c':white;
      damageAnimation?.cancel();
      damageAnimation=number.animate([{opacity:1},{opacity:1,offset:.6},{opacity:0}],{duration:510});
    }
    // The kill can arrive before its corresponding impact in the same tick.
    if(!e.kills&&now>=markLock)flash(false,e.critical?gold:white,delay);
    if(melee)sound('slashHit');
    else if(e.type==='shot'||e.type==='detonate')sound(e.critical?'head':'hit');
  }
}
