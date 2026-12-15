import {bindings,keyLabel,keyHints} from 'tide/bindings.js';
import {storeFor,atStore} from 'tide/stores.js';
import {finishBy} from 'tide/finishes.js';
import {stockOrder,supplies} from 'tide/stock.js';
import {tabs,lockerStyles,locker} from 'tide/locker.js';
import {plan,devices,perks,parseKit} from 'tide/loadouts.js';
import {quote} from 'tide/attachments.js';
import {damageText,boostText,forgedText} from 'tide/power-readout.js';
import {breakClock} from 'tide/schedule.js';
import {workbench} from 'tide/workbench.js';
import {squadShop,fieldReceipt} from 'tide/squad-shop.js';
import {waveFor,gifts} from 'tide/field-kits.js';
// The host confirms purchases. All previews use the same ratings as the match.
import {DT,guns,traits,prices,stats,forgeCosts,armorCosts,armorReduction,speedCosts,speedBoost} from 'tide/shared.js';

const ids=Object.keys(guns).filter(id=>!guns[id].special);
const racks=[ids.slice(0,6),ids.slice(6).sort((a,b)=>prices[a]-prices[b])];
const rackFor=id=>racks[1].includes(id)?1:0;
const shortcuts={KeyU:'forge',KeyI:'armor',KeyG:'speed',KeyT:'ammo'};
const slotKeys={Digit1:0,Numpad1:0,Digit2:1,Numpad2:1};

const sheet=`
#hud.dt-armory-live #help{display:none}
#hud.dt-armory-open{visibility:hidden}
#dt-armory-prompt{position:absolute;left:50%;bottom:5.2vh;transform:translateX(-50%);display:flex;align-items:center;gap:11px;padding:8px 18px 8px 10px;background:#07161bed;border:1px solid #c4d2cb69;border-left:3px solid var(--orange);font:clamp(16px,2.4vh,22px) Cond,sans-serif;white-space:nowrap;letter-spacing:1.3px;text-transform:uppercase}
#dt-armory-prompt kbd{font:16px Mono,monospace;background:var(--orange);color:#160d08;text-shadow:none;border:none;padding:4px 8px}
#dt-armory{--line:#c8d0bc3b;--muted:#b9c1b7;--money:#fed390;--hot:#ff7846;--mint:#95eccf;
 --pad:clamp(14px,2.1vw,36px);--gap:clamp(4px,1.05vh,10px);--margin:clamp(8px,1.85vh,19px);
 --mini:clamp(10px,min(1.5vh,1.05vw),14px);--body:clamp(13px,min(2vh,1.25vw),18px);--name:clamp(18px,min(2.82vh,2vw),28px);
 --rack:clamp(58px,8.2vw,109px) minmax(0,1fr) 12% 8% 19%;
 --inset:clamp(8px,1vw,15px);--spacer:clamp(5px,.65vw,9px);
 position:fixed;inset:0;z-index:20;display:grid;place-items:center;overflow:auto;background:#0408099c;backdrop-filter:blur(6px);color:var(--paper);font:var(--body)/1.17 Barlow,sans-serif;text-shadow:none}
#dt-armory .dt-window{width:min(95vw,1260px);border:1px solid #c1c2a750;background:linear-gradient(115deg,#28302bfb,#111918fc 58%,#1a2321fc);box-shadow:0 22px 80px #040606ae;padding:var(--margin) var(--pad);position:relative}
#dt-armory :is(.dt-top,.dt-metric,.dt-wallet,.dt-heading,.dt-level,.dt-upgrade,.dt-extra,.dt-bottom,.dt-return){display:flex;align-items:center}
#dt-armory :is(.dt-top,.dt-bottom){justify-content:space-between;gap:var(--pad)}
#dt-armory .dt-top{padding-bottom:var(--margin);border-bottom:1px solid var(--line)}
#dt-armory h2{font:clamp(32px,5.9vh,62px)/1.13 Anton,Impact,sans-serif;letter-spacing:1px;margin:0}
#dt-armory h2:before{content:"";display:inline-block;width:.53em;height:.84em;background:repeating-linear-gradient(90deg,var(--hot) 0 19%,transparent 19% 40%);transform:skew(-14deg);margin:0 .3em 0 .1em}
#dt-armory .dt-credits{margin-left:auto;padding-right:var(--pad);border-right:1px solid var(--line)}
#dt-armory .dt-metric{gap:12px;font:clamp(25px,4.4vh,42px)/1 Cond,sans-serif;letter-spacing:1px;text-transform:uppercase}
#dt-armory :is(.dt-metric span,.dt-label,.dt-rack-head,.dt-stat-head,.dt-rank){font:var(--mini)/1.15 Mono,monospace;color:var(--muted);text-transform:uppercase;letter-spacing:.8px}
#dt-armory .dt-wallet{gap:7px;color:var(--money)}
#dt-armory .dt-wallet svg{width:.77em;height:.77em}
#dt-armory .dt-clock [role=timer]{min-width:2.15em;text-align:right}
#dt-armory .dt-urgent .dt-clock{color:var(--hot)}
#dt-armory .dt-cols{display:grid;grid-template-columns:1.1fr 1fr;gap:var(--pad);margin:var(--margin) 0}
#dt-armory .dt-left{display:grid;gap:var(--gap);grid-template-rows:auto auto auto 1fr}
#dt-armory .dt-selector{display:grid;grid-template-columns:repeat(2,1fr);gap:var(--gap)}
#dt-armory .dt-selector button{display:flex;align-items:center;justify-content:center;gap:12px;padding:6px 0;color:var(--muted);font:var(--name)/1 Cond,sans-serif;text-transform:uppercase;letter-spacing:.7px;border:1px solid var(--line);background:#101917}
#dt-armory .dt-selector button:hover{border-color:var(--paper)}
#dt-armory .dt-selector button[aria-pressed=true]{color:var(--mint);border-color:var(--mint);background:#1c342e}
#dt-armory .dt-selector b{font:var(--mini) Mono,monospace}
#dt-armory .dt-left .dt-rack .dt-row[hidden]{display:none}
#dt-armory .dt-slots.dt-bench-slots{grid-template-columns:repeat(2,minmax(0,1fr))}
#dt-armory .dt-bench .dt-option{padding:clamp(4px,.65vh,9px) var(--inset)}
#dt-armory .dt-bench .dt-option .dt-copy{gap:2px}
#dt-armory .dt-bench .dt-option svg{display:block;max-height:4.6vh}
#dt-armory .dt-bench .dt-option .dt-info{font-size:clamp(12px,min(1.9vh,1.18vw),16px)}
#dt-armory .dt-slots{display:grid;grid-template-columns:repeat(3,1fr);gap:var(--gap)}
@media(max-width:1350px){#dt-armory .dt-slot .dt-value{display:none}}
@media(max-width:930px){#dt-armory .dt-slots .dt-slot{gap:5px;padding:5px}#dt-armory .dt-slot .dt-label{font-size:9px;letter-spacing:0}}
#dt-armory .dt-slot{padding:6px var(--inset);display:flex;align-items:center;gap:var(--inset);background:#101918;border:1px solid var(--line);text-align:left}
#dt-armory .dt-slot .dt-label{letter-spacing:1px}
#dt-armory .dt-slot .dt-value{margin-left:auto;color:var(--muted)}
#dt-armory .dt-slot:hover{border-color:var(--paper)}
#dt-armory .dt-slot[aria-pressed=true]{background:#683923;border-color:var(--hot);box-shadow:inset 0 -3px var(--hot)}
#dt-armory .dt-slot[aria-pressed=true] .dt-label{color:#ffb084}
#dt-armory .dt-slot[aria-pressed=true] kbd{color:#170c06;background:var(--hot);border-color:var(--hot)}
#dt-armory .dt-left .dt-rack{display:grid;gap:var(--gap);grid-template-rows:repeat(6,minmax(clamp(44px,6.9vh,72px),1fr))}
#dt-armory :is(.dt-row,.dt-rack-head){display:grid;grid-template-columns:var(--rack);gap:var(--spacer);align-items:center;padding:0 var(--inset);border:1px solid transparent;text-align:center}
#dt-armory .dt-rack-head{letter-spacing:.35px}
#dt-armory .dt-rack-head span:first-child{grid-column:1 / 3;text-align:left;letter-spacing:1.6px;color:var(--paper)}
#dt-armory .dt-rack-head span:last-child{text-align:right}
#dt-armory button:disabled{pointer-events:auto;cursor:default;opacity:1}
#dt-armory button:focus-visible{outline:2px solid var(--paper);outline-offset:1px}
#dt-armory kbd{min-width:1.85em;line-height:1.8;text-align:center;padding:0 .34em;background:#0b110f80;color:var(--paper);font-size:calc(var(--mini) + 2px);border:1px solid #b1c8b859;border-bottom-width:2px}
#dt-armory :is(.dt-row,.dt-extra,.dt-return){background:#424c423d;border:1px solid var(--line)}
#dt-armory :is(.dt-row,.dt-extra,.dt-return):not(:disabled):hover{background:#505e4d70;border-color:#e2e8d3a6}
#dt-armory .dt-row.dt-equipped{background:linear-gradient(90deg,#a64b1f68,#55311f7a);border-color:var(--hot);box-shadow:inset 3px 0 var(--hot)}
#dt-armory svg.dt-drawing{width:100%;height:clamp(25px,5.7vh,60px);stroke:none;fill:#dddcc8}
#dt-armory .dt-copy{display:grid;gap:3px;text-align:left;white-space:nowrap}
#dt-armory .dt-name{font:var(--name)/1 Cond,sans-serif;letter-spacing:.5px;text-transform:uppercase}
#dt-armory .dt-rank{margin-left:.6em;color:var(--mint);letter-spacing:0}
#dt-armory .dt-info{color:var(--muted);font:var(--body)/1.1 Barlow,sans-serif;text-transform:none;letter-spacing:0}
#dt-armory .dt-value{font:calc(var(--mini) + 2px)/1.1 Mono,monospace;white-space:nowrap}
#dt-armory .dt-price{display:grid;gap:3px;align-content:center;text-align:right;white-space:nowrap;color:var(--money);font:calc(var(--name) * .92)/1 Cond,sans-serif;letter-spacing:.45px}
#dt-armory .dt-state{font:var(--mini)/1.1 Mono,monospace;color:var(--paper);letter-spacing:.6px;text-transform:uppercase}
#dt-armory .dt-owned .dt-cost{color:var(--mint)}
#dt-armory .dt-equipped .dt-state{font:calc(var(--name) * .84)/1 Cond,sans-serif;color:#ff9a68}
#dt-armory .dt-poor{background:#0b100e63}
#dt-armory .dt-poor .dt-state{color:#e8ac96;letter-spacing:0}
#dt-armory .dt-poor .dt-cost,#dt-armory .dt-done .dt-state{color:#bec2b8}
#dt-armory .dt-right{display:grid;gap:var(--gap);grid-template-rows:1fr repeat(3,minmax(clamp(42px,8vh,80px),auto))}
#dt-armory .dt-panel{display:grid;grid-template-rows:auto auto 1fr auto;background:#0c1312a6;border:1px solid #c1c3b34d}
#dt-armory .dt-feature{background:#61d7ab12;color:var(--mint);padding:6px var(--inset);font-size:var(--body);line-height:1.1}
#dt-armory-title[data-set]::after{content:attr(data-set);display:block;font:12px/1.2 Mono,monospace;letter-spacing:2px;color:var(--swatch-accent)}
#dt-armory:not([data-finish=field]) svg.dt-drawing{fill:var(--swatch-accent)}
#dt-armory:not([data-finish=field]) .dt-drawing path[fill]{fill:var(--swatch-trim)}
#dt-armory:not([data-finish=field]) .dt-drawing path[fill]:last-child{fill:var(--swatch-base)}
#dt-armory:not([data-finish=field]) .dt-slot[aria-pressed=true]{background:linear-gradient(110deg,#081212 57%,color-mix(in srgb,var(--swatch-trim),#091516 60%));border-color:var(--swatch-accent);box-shadow:inset 0 -2px var(--swatch-accent)}
#dt-armory:not([data-finish=field]) .dt-slot[aria-pressed=true] .dt-label{color:var(--swatch-accent)}
@media(max-height:640px){#dt-armory-title[data-set]::after{display:none}}
#dt-armory .dt-heading{justify-content:space-between;gap:9px;margin:var(--gap) var(--inset)}
#dt-armory .dt-heading .dt-label{color:#ff9a68;letter-spacing:1.65px}
#dt-armory h3{font:calc(var(--name) * 1.35)/1.15 Cond,sans-serif;letter-spacing:.75px}
#dt-armory .dt-level{margin-left:auto;gap:5px;flex-direction:column;align-items:flex-end;font:calc(var(--mini) + 2px)/1 Mono,monospace;text-transform:uppercase}
#dt-armory .dt-track{display:flex;gap:4px;width:100%;transform:skewX(-15deg);margin-right:1px}
#dt-armory .dt-track i{display:block;flex:1;height:4px;background:#ffffff38}
#dt-armory .dt-track i.dt-on{background:var(--hot)}
#dt-armory .dt-track i[hidden]{display:none}
#dt-armory .dt-stats{display:grid;grid-template-rows:repeat(6,1fr);margin:0 var(--inset) var(--gap)}
#dt-armory .dt-stat{display:grid;grid-template-columns:1fr 21% 23% 23%;align-items:center;text-align:right;border-top:1px solid #b6c0aa1c;padding:2px 0;line-height:1.04}
#dt-armory .dt-stat span:first-child{text-align:left;color:var(--muted)}
#dt-armory .dt-stat span:nth-child(2){color:#a4afa4}
#dt-armory .dt-stat.dt-improved span:last-child{color:var(--mint)}
#dt-armory .dt-boost{color:#ffb580;font:var(--body)/1.25 Cond,sans-serif;letter-spacing:.6px;text-transform:uppercase}
#dt-armory:has(.dt-boost:not([hidden])) :is(.dt-damage,.dt-stat:nth-child(2) span:nth-child(3)){color:#ffb580}
@media(max-width:560px){#dt-armory .dt-boost{flex-basis:100%;order:1}}
#dt-armory .dt-stat:not(.dt-improved,.dt-stat-head) span:last-child{color:#98a494}
#dt-armory .dt-stat-head{border:0}
#dt-armory .dt-extra,#dt-armory .dt-upgrade{padding:4px var(--inset);gap:var(--inset);text-align:left}
#dt-armory .dt-extra svg{height:calc(var(--name) * 1.23);width:calc(var(--name) * 1.23);color:#dedfc2}
#dt-armory .dt-extra .dt-copy{flex:1}
#dt-armory .dt-upgrade{min-height:clamp(38px,8.1vh,78px);background:var(--hot);color:#1f1209}
#dt-armory .dt-upgrade .dt-copy{flex:1;gap:1px}
#dt-armory .dt-upgrade .dt-info{color:inherit;font-size:calc(var(--mini) + 1px)}
#dt-armory .dt-upgrade kbd{color:inherit;border-color:#221a0a80;background:#e9a2694a}
#dt-armory .dt-upgrade .dt-price{color:inherit;font-size:var(--name)}
#dt-armory .dt-upgrade:disabled{background:#713b28;color:#ffdbbd}
#dt-armory .dt-upgrade:disabled kbd{border-color:#ffdbbd77;background:none}
#dt-armory .dt-upgrade.dt-done{background:#23463a;color:#b5ffe5}
#dt-armory .dt-upgrade.dt-poor .dt-cost{color:inherit}
#dt-armory .dt-upgrade:not(:disabled):hover{background:#ff955d}
#dt-armory .dt-bottom{border-top:1px solid var(--line);padding-top:var(--margin);gap:15px}
#dt-armory .dt-bottom span{color:var(--muted);line-height:1.3}
#dt-armory .dt-bottom .dt-confirmed{color:var(--mint)}
#dt-armory .dt-bottom .dt-warning{color:#ffbc96}
#dt-armory .dt-return{gap:10px;font:var(--name) Cond,sans-serif;text-transform:uppercase;letter-spacing:1px;padding:var(--gap) var(--inset);flex:none}
#dt-armory .dt-return kbd{font-size:var(--mini);text-transform:none}
@media(max-width:1050px),(max-height:570px){
 #dt-armory{--body:13px;--mini:10px;--name:18px;--gap:5px;--margin:10px;--pad:14px;--inset:8px;--spacer:5px}
 #dt-armory .dt-window{width:96vw;max-width:1130px}
 #dt-armory .dt-left .dt-rack{grid-template-rows:repeat(6,minmax(clamp(41px,6vh,58px),1fr))}
 #dt-armory .dt-right{grid-template-rows:1fr repeat(3,minmax(clamp(42px,8vh,60px),auto))}
 #dt-armory .dt-upgrade{min-height:clamp(38px,8.1vh,52px)}
}
@media(max-width:925px){
 #dt-armory{--rack:8vw 1fr 15% 23%}
 #dt-armory .dt-rack-head span:nth-child(3),#dt-armory .dt-row .dt-mag,#dt-armory .dt-slot .dt-value{display:none}
 #dt-armory .dt-extra svg{display:none}
 #dt-armory .dt-cols{grid-template-columns:1fr 1fr}
}
@media(max-height:490px){
 #dt-armory{--margin:6px;--gap:4px}
 #dt-armory .dt-stat{padding:1px 0}
 #dt-armory .dt-upgrade{padding-block:2px}
}
@media(max-width:720px){
 #dt-armory{align-items:start}
 #dt-armory .dt-cols{grid-template-columns:1fr}
 #dt-armory .dt-top{flex-wrap:wrap}
 #dt-armory .dt-window{margin:8px auto}
 #dt-armory .dt-metric{flex-direction:column;align-items:flex-end;gap:3px}
}
`;

// The radio and exit stay reachable while the equipment list scrolls.
const radioStyles=`
#dt-armory.dt-radio{--margin:clamp(6px,1.1vh,13px);align-items:safe center}
#dt-armory.dt-radio .dt-window{display:flex;flex-direction:column;max-height:97vh;max-height:97dvh;margin:0}
#dt-armory.dt-radio .dt-window>div:not(.dt-locker,.dt-cols),#dt-armory.dt-radio .dt-tabs{flex:none}
#dt-armory.dt-radio :is(.dt-locker,.dt-cols){min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-color:#648877 #12201b}
#dt-armory.dt-radio .dt-top{border:0}
#dt-armory.dt-radio h2{font-size:clamp(25px,4.65vh,48px)}
#dt-armory.dt-radio h2:after{display:none}
#dt-armory .dt-dispatch{display:flex;align-items:center;gap:var(--inset);background:linear-gradient(100deg,#16372e,#0c1919);border:1px solid #61937e88;padding:var(--gap) var(--inset);color:var(--mint)}
#dt-armory .dt-dispatch>svg{width:clamp(40px,5.4vw,72px);height:auto;fill:currentColor;stroke:none}
#dt-armory .dt-route{display:block;flex:1;min-width:0}
#dt-armory .dt-route strong,#dt-armory [data-airdrop] span{font:var(--name)/1.06 Cond,sans-serif;letter-spacing:1px;text-transform:uppercase}
#dt-armory .dt-eta{margin-left:var(--inset);font:var(--mini)/1.12 Mono,monospace;color:var(--paper);text-transform:uppercase;letter-spacing:.55px}
#dt-armory .dt-manifest{font:var(--body)/1.18 Barlow,sans-serif;max-height:2.4em;overflow:auto;overflow-wrap:anywhere;color:#d1ded3;scrollbar-color:#648877 #12201b}
#dt-armory [data-airdrop]{display:grid;gap:2px;background:#9bedd3;color:#0b2621;padding:var(--gap) var(--inset);min-width:23%;text-align:left}
#dt-armory [data-airdrop]:not(:disabled):hover{background:#ccffed}
#dt-armory [data-airdrop]:disabled{background:#344541;color:#b9ddce}
#dt-armory [data-airdrop] small{font:var(--body)/1.1 Barlow,sans-serif}
#dt-armory.dt-radio .dt-queued{background:#16332b;border-color:#95eccf6e;color:#d1efdf}
#dt-armory.dt-radio .dt-locked{opacity:.62;background:#0a1512}
#dt-armory.dt-radio .dt-locked .dt-price{color:var(--muted)}
#dt-armory.dt-radio .dt-queued .dt-price,#dt-armory.dt-radio .dt-queued .dt-state{color:var(--mint)}
#dt-armory.dt-radio .dt-left .dt-rack .dt-info{white-space:normal}
#dt-armory.dt-radio .dt-left .dt-rack{grid-template-rows:repeat(6,minmax(clamp(43px,6.6vh,72px),auto))}
#dt-armory.dt-radio .dt-left,#dt-armory.dt-radio .dt-right{min-width:0}
#dt-armory.dt-radio .dt-panel h3{margin:.2em 0}
#dt-armory.dt-radio .dt-slots .dt-slot{min-width:0}
#dt-armory.dt-radio .dt-window button:focus-visible{outline-offset:-2px}
@media(max-height:810px){
 #dt-armory.dt-radio .dt-left .dt-rack{grid-template-rows:repeat(6,minmax(clamp(42px,6.15vh,50px),auto))}
 #dt-armory.dt-radio .dt-left,#dt-armory.dt-radio .dt-right{gap:5px}
 #dt-armory.dt-radio .dt-locker .dt-option{padding-block:4px}
 #dt-armory.dt-radio .dt-tabs button{padding-block:4px}
 #dt-armory.dt-radio .dt-return{padding-block:2px}
}
@media(max-width:820px){
 #dt-armory.dt-radio .dt-tabs{display:grid;grid-template-columns:repeat(3,1fr);gap:2px}
 #dt-armory.dt-radio .dt-tabs button{grid-column:span 1;min-height:26px;white-space:normal;padding:3px}
 #dt-armory.dt-radio .dt-heading .dt-label,#dt-armory .dt-dispatch>svg{display:none}
}
@media(max-width:600px){
 #dt-armory.dt-radio{--pad:8px;--inset:5px;--margin:6px}
 #dt-armory.dt-radio :is(.dt-top,.dt-bottom){gap:5px}
 #dt-armory.dt-radio h2{font-size:23px}
 #dt-armory.dt-radio .dt-metric{font-size:20px}
 #dt-armory .dt-eta{display:block;margin:2px 0}
 #dt-armory [data-airdrop]{max-width:46%}
 #dt-armory [data-airdrop] span{font-size:15px}
 #dt-armory.dt-radio .dt-bottom span{font-size:12px;line-height:1.1}
 #dt-armory.dt-radio .dt-left .dt-rack svg.dt-drawing{display:none}
 #dt-armory.dt-radio .dt-row,#dt-armory.dt-radio .dt-rack-head{--rack:minmax(0,1fr) 15% 28%}
 #dt-armory.dt-radio .dt-rack-head span:first-child{grid-column:1}
 #dt-armory.dt-radio .dt-name{font-size:16px}
 #dt-armory.dt-radio .dt-slots .dt-slot kbd{display:none}
 #dt-armory.dt-radio .dt-level{font-size:10px}
 #dt-armory.dt-radio .dt-right .dt-copy{white-space:normal}
}
@media(max-height:350px) and (max-width:600px){
 #dt-armory.dt-radio .dt-window{max-height:none;margin:4px auto}
}
`;

// Original inventory illustrations, drawn in the armory's sand and charcoal palette.
const badge={
 pulse:'<path d="M14 13h13l7-5h32l8 5h11v10H71l-5 5H53l3 10H45l-4-10h-9l-4 9H18l5-14h-9z"/><path fill="#234943" d="M17 15h8v5h-8zm14-2h37v11H31zm12 14h7l3 9h-7z"/><path stroke="#9a9c91" fill="none" stroke-width="2.6" d="M33 17h15m4 0h11M76 14v8m4-8v8"/>',
 echo:'<path d="M3 13h24l6-6h24l3 5h30l8 4v8H69l-7 6H42l-5-5H26l-5 11H11l4-12L3 28z"/><path fill="#553f27" d="M7 15h25v6H7zm28-4h20l9 9-6 7H43l-8-7zm31 4h26v6H66z"/><circle cx="49" cy="19" r="6" fill="none" stroke="#ae8f66" stroke-width="3"/><path d="M72 14v9m7-9v9m7-9v9" stroke="#b69365" stroke-width="3"/>',
 nova:'<path d="M3 13h15l6 4 8-7h32l7 5h21l5 6-20 5H55l3 9-11 3-4-12H32l-5 10H15l5-12L3 29z"/><path fill="#4c4438" d="M29 16h37v8H29zM5 16h13v5H5zm40 10h8l2 8-7 2z"/><path fill="#ac9874" d="M33 13h7l3 9h-7zm11 0h7l3 9h-7zm11 0h7l3 9h-7zm14 4h21v5H69z"/>',
 halo:'<path d="M1 13h17l4 3h7l4-6h34l6 5h18v-2h8v10h-8v-2H73l-9 5H52v8H40v-9H28l-5 11H12l5-12H9L1 29z"/><path fill="#626a68" d="M6 16h11v6H6zm24-1h40v7H30zm12 10h8v6h-8z"/><path fill="#a1a397" d="M34 6h17v3H34zm15-3h8v8h-8zM34 16h11v4H34zm16 0h17v4H50zM91 14h6v8h-6z"/>',
 ember:'<path d="M3 12h17v4h7l6-6h39l6 4h14v3h6v5H75l-5 4H58l4 10-10 3-6-13H35l-4 10H21l4-12H13L3 28z"/><path fill="#46576a" d="M4 14h14v6H4zm23 1h44v8H27zM48 26h8l4 9-7 2z"/><path fill="#b48859" d="M31 13h17v8H31zm23 0h4v7h-4zm7 0h4v7h-4zm7 0h4v7h-4z"/>',
 frost:'<path d="M2 15h19l5-5h43l6 5h8v2h15v5H74l-8 3H51v10H39V25h-7l-6 11H16l5-12H9l-7 4z"/><path fill="#344452" d="M5 17h14v5H5zm20-3h44v9H25zm15 11h10v8H40z"/><path fill="#969d81" d="M32 15h19v6H32zm27-4h4v12h-4zm6 0h3v12h-3zM81 16h12v5H81z"/>',
 spark:'<path d="M31 11h43l3 4v8H57l-4 6H43l-4 10H28l5-17h-5v-6z"/><path fill="#a4916f" d="M30 12h44v7H30z"/><path fill="#26302b" d="M35 23h8l-5 13h-7zM44 23h10l-3 4h-7zM33 13h2v5h-2zm4 0h2v5h-2zm4 0h2v5h-2z"/>',
 ripper:'<path d="M11 15h15l6-5h39l4 3h9v3h9v7H77l-5 4H54l4 12H48l-5-12h-8l-5 11H21l4-14H16l-5 4z"/><path fill="#697467" d="M33 12h33v10H33zM15 17h11v4H15z"/><path fill="#313b35" d="M37 13h15v5H37zM63 14h10v3H63zm0 5h10v3H63z"/><path fill="#d79660" d="M29 13h3v12h-3zm28-3h4v14h-4z"/>',
 breaker:'<path d="M2 15h18l4-4h73v5H84v7H49l-3 4H35l-4 10H20l4-14h-8L2 30z"/><path fill="#b77c51" d="M2 16h19v5H16L2 29zM49 16h30v8H49z"/><path fill="#3e3832" d="M25 13h13v6H25zM35 22h10l-2 3h-8zM54 17h2v5h-2zm5 0h2v5h-2zm5 0h2v5h-2zm5 0h2v5h-2z"/>',
 ranger:'<path d="M1 13h17v3h10l4-6h13V7h9v4h25v3h12v-1h7v6h-7v-1H79v4H60l6 13-10 4-6-14H37l-4 12H23l5-15H15L1 28z"/><path fill="#a99a70" d="M2 15h14v6L2 26zM29 14h25v8H29zm29-2h20v9H58z"/><path fill="#354139" d="M34 15h10v4H34zM60 14h3v4h-3zm5 0h3v4h-3zm5 0h3v4h-3z"/>',
 volt:'<path d="M0 17h19l4-4h48v3h22v-1h7v6h-7v-1H71v3H48v8H37v-6h-9l-5 10h-8l3-10H8l-8 5zM25 6h9v2h12V5h11v7H44v-2h-9v3H25z"/><path fill="#989e82" d="M1 18h17v5H8l-7 5zM21 16h38v6H21z"/><path fill="#3e493c" d="M27 17h14v3H27zm20 0h20v2H47z"/>',
 tempest:'<path d="M1 12h17l5 4h4v-6h17V6h18v4h12v3h6v3h12v-2h8v7h-8v-2H79v5H65v12l-5 3H42V25h-9l-5 12H18l5-14h-9L1 29z"/><path fill="#899174" d="M3 14h13v7h-5l-8 4zM30 12h44v10H30zM45 24h18v11H45z"/><path fill="#353f34" d="M34 13h14v6H34zM54 14h4v5h-4zm7 0h4v5h-4zm7 0h4v5h-4zM48 26h12v2H48z"/>',
 armor:'<path d="M16 2 28 7v7q0 10-12 16Q4 24 4 14V7zM16 7l-7 3v5q0 5 7 9z"/>',
 speed:'<circle cx="21" cy="5" r="2.3"/><path d="M7 13l5-5 6 2 4 5h6m-10-5-4 8 7 4-1 7m-6-11-4 7H3M2 9h4m-4 8h7"/>',
 ammo:'<path d="M3 10h26v17H3zM2 6h28v5H2zM10 16v6m6-6v6m6-6v6"/>'
};
const number=n=>n.toLocaleString('en-US');
const amount=n=>'$'+number(n);
const percent=n=>Math.round(n*100)+'%';
const measures=[
  ['Damage',damageText],
  ['Magazine',g=>g.mag],
  ['Reserve',g=>g.stock],
  ['Reload',g=>Number(g.reload.toFixed(2))+' s'],
  ['Shots / sec',g=>(1/(DT*Math.ceil((g.delay-.0001)/DT))).toFixed(1)]
];
const priceTag='<span class="dt-price"><span class="dt-state"></span><span class="dt-cost"></span></span>';
const slotButton=n=>`<button type="button" class="dt-slot" data-slot="${n}" aria-keyshortcuts="${n}">
  <kbd>${n}</kbd><span class="dt-copy"><span class="dt-label"></span><span class="dt-name"></span></span>
  <span class="dt-value"></span></button>`;
const weaponRow=id=>`<button type="button" class="dt-row" data-buy="${id}">
  <svg aria-hidden="true" class="dt-drawing" viewBox="0 0 100 44">${badge[id]}</svg>
  <span class="dt-copy"><span class="dt-name">${guns[id].name}<span class="dt-rank"></span></span><span class="dt-info">${guns[id].desc}</span></span>
  <span class="dt-value dt-damage"></span><span class="dt-value dt-mag"></span>${priceTag}</button>`;
const supplyRow=(id,key)=>`<button class="dt-extra" type="button" data-buy="${id}" aria-keyshortcuts="${key}">
  <kbd>${key}</kbd><svg aria-hidden="true" viewBox="0 0 32 32">${badge[id]}</svg>
  <span class="dt-copy"><span class="dt-name"></span><span class="dt-info"></span></span>${priceTag}</button>`;

export function startShop(sendBuy,onClose){
  const hud=document.getElementById('hud');
  const prompt=document.createElement('div');
  prompt.id='dt-armory-prompt';prompt.innerHTML='<kbd>E</kbd> Trade';prompt.hidden=true;hud.append(prompt);
  const style=document.createElement('style');style.textContent=sheet+lockerStyles+radioStyles;document.head.append(style);
  const backdrop=document.createElement('div');
  backdrop.id='dt-armory';backdrop.hidden=true;
  backdrop.innerHTML=`<section class="dt-window" role="dialog" aria-modal="true" aria-labelledby="dt-armory-title">
    <div class="dt-top">
      <h2 id="dt-armory-title">Loadout center</h2>
      <div class="dt-boost" hidden></div>
      <div class="dt-metric dt-credits"><span>Cash</span><div class="dt-wallet"><div class="dt-money"></div></div></div>
      <div class="dt-metric dt-clock"><span></span><div role="timer"></div></div>
    </div>
    <div class="dt-dispatch" hidden>
      <svg viewBox="0 0 80 40" aria-hidden="true" fill="currentColor">
        <path d="M20 4h58v2H20zm27 2h3v4h-3zM36 10h16l6 4H34zM7 20l30-3 3-2h23q5 0 10 6l4 4q2 5-6 5H37L27 23 8 22H5L1 9h4z"/>
        <path d="M59 17h5q3 1 10 8H63l-4-3zm-11 0h8v6h-8zm-11 0h8v6h-8z" fill="#2e3133"/>
        <path d="M32 35h40l3-2m-12-3 3 5m-21-5-3 5M8 13v12m-6-6h12" fill="none" stroke="currentColor" stroke-width="2"/>
      </svg>
      <div class="dt-route">
        <div><strong>East roof</strong><span class="dt-eta"></span></div>
        <div class="dt-manifest"></div>
      </div>
      <button type="button" data-airdrop><span></span><small></small></button>
    </div>
    ${tabs}
    <div class="dt-locker" hidden></div>
    <div class="dt-cols">
      <div class="dt-left">
        <div class="dt-slots" role="group" aria-label="Choose an equipped weapon">${slotButton(1)}${slotButton(2)}${slotButton(3)}</div>
        <div class="dt-selector" role="group" aria-label="Weapon collection">
          <button type="button" data-rack="0">Core <b>06</b></button>
          <button type="button" data-rack="1">Specialists <b>06</b></button>
        </div>
        <div class="dt-rack-head"><span></span><span>Damage</span><span>Mag</span><span>Action</span></div>
        <div class="dt-rack">${racks.flat().map(weaponRow).join('')}</div>
      </div>
      <div class="dt-right">
        <div class="dt-panel">
          <div class="dt-heading"><span class="dt-label">Equipped</span><h3></h3>
            <div class="dt-level"><span></span><div class="dt-track" aria-hidden="true">${'<i></i>'.repeat(forgeCosts.length)}</div></div>
          </div>
          <div class="dt-feature"></div>
          <div class="dt-stats">
            <div class="dt-stat dt-stat-head"><span>Stats</span><span title="No upgrades, attachments or temporary bonuses">Base</span><span>Current</span><span class="dt-next"></span></div>
            ${measures.map(([name])=>`<div class="dt-stat"><span>${name}</span><span class="dt-value"></span><span class="dt-value"></span><span class="dt-value"></span></div>`).join('')}
          </div>
          <button type="button" class="dt-upgrade" data-buy="forge" aria-keyshortcuts="U"><kbd>U</kbd><span class="dt-copy"><span class="dt-name"></span><span class="dt-info">Includes full ammo for this weapon</span></span>${priceTag}</button>
        </div>
        ${supplyRow('armor','I')}${supplyRow('speed','G')}${supplyRow('ammo','T')}
      </div>
    </div>
    <div class="dt-bottom"><span role="status"></span><button type="button" class="dt-return"><kbd>Esc</kbd>Resume</button></div>
  </section>`;
  document.body.append(backdrop);
  const find=s=>backdrop.querySelector(s);
  const dispatch=find('.dt-dispatch'),call=find('[data-airdrop]'),eta=find('.dt-eta'),manifest=find('.dt-manifest');
  const buttons=new Map([...backdrop.querySelectorAll('[data-buy]')].map(b=>[b.dataset.buy,b]));
  const slots=[...backdrop.querySelectorAll('[data-slot]')];
  const timer=find('[role=timer]'),boost=find('.dt-boost'),panel=find('.dt-window'),note=find('[role=status]'),resume=find('.dt-return');
  const rows=[...backdrop.querySelectorAll('.dt-stat:not(.dt-stat-head)')];
  let tab=5,benchSlot=0,rack=0,orderText='';
  const kits=locker(badge), extra=find('.dt-locker'), pages=[...backdrop.querySelectorAll('[data-tab]')];
  const hints=['','Deploy with V on open ground. Support expires at wave end. Return an unused charge for full credit.',
    'Saved on this browser. Pay only for missing items. Unused support is credited toward the new kit.',
    'Comet uses a dedicated third slot. Buy up to 2 charges, then select with 3 or the wheel.',
    'Select a slot with 1 or 2. Unlock once per weapon this match. Swap owned parts free. Ammo stays with the weapon.',
    'Kits recharge each wave. Offers rotate every break. Your choice locks the other bundle for this wave.'];
  const normal='Buy for slot 1 or 2. Slot 3 holds Comet. Hover for bonuses and stats.';
  let snapshot,player,lastKey='',lastSecond=-1,pending='',confirmed,lastAction=0,noticeUntil=0,orderSnapshot;
  function submit(item,success=''){
    // The snapshot already on screen can still contain the previous order's
    // receipt. Only a later update may confirm or reject this order.
    orderSnapshot=snapshot;orderText=success;pending=item;lastAction=performance.now();
    message('Confirming…');render();sendBuy(item);
  }

  // One flight can carry the free crate and several players' paid orders.
  // Display our own manifest only. The free crate remains shared.
  let dispatchKey='';
  function dispatchStatus(k,cargo){
    const active=k.eta>0||k.drop,landed=cargo?.eta===0||k.drop;
    const inbound=Math.ceil(cargo?.eta||k.eta||Math.max(0,(k.flight?.at||0)-snapshot.age));
    const paused=snapshot.solo&&snapshot.phase==='break';
    const timing=inbound?(paused?'After resume · ':'Inbound · ')+inbound+'s':'Helicopter · 12s';
    const status=cargo?.eta&&k.drop?'Squad ready · Your order '+inbound+'s':
      landed?'Ready · E to collect':timing;
    const key=[status,k.weapon,k.ordered,k.drop,Math.ceil(k.eta),!!pending,cargo?.names.join('|')].join(';');
    if(dispatchKey===key)return;
    dispatchKey=key;
    eta.textContent=status;
    const names=new Map();
    for(const name of cargo?.names||[])names.set(name,(names.get(name)||0)+1);
    const lines=[...names].map(([name,n])=>name+(n>1?' ×'+n:''));
    if(active)lines.unshift('Squad crate');
    const items=lines.length?lines.join('  /  '):'Press E at the roof pad to collect your purchases.';
    if(manifest.textContent!==items){
      manifest.textContent=items;
      manifest.title=items;
      if(cargo)manifest.scrollTop=manifest.scrollHeight;
    }
    call.disabled=!!pending||!!k.ordered||active;
    const label=k.drop?'Squad crate ready':k.eta>0?'Squad crate · '+Math.ceil(k.eta)+'s':k.ordered?'Squad crate collected':'Call squad crate · Free';
    call.firstElementChild.textContent=label;
    const contents=k.ordered&&!active?'Next call opens next wave':(k.weapon||'Weapon')+' · Ammo · Medkits · Boards';
    call.lastElementChild.textContent=contents;
    call.title=k.ordered&&!active?'One free crate per wave':'One free drop per wave. If the collector owns the weapon, they get a Comet charge instead.';
  }
  function markOrders(cargo,p){
    // Leave equipment that the player already owns usable. Reserve space
    // for the paid items on the way, including those in a wave bundle.
    const items=cargo?.items||[],waiting=cargo?.eta===0;
    const kitOrder=items.find(k=>k.startsWith('kit:')),kitGuns=kitOrder&&parseKit(kitOrder)?.pair;
    const hasSupport=items.some(k=>Object.hasOwn(devices,k));
    const newPerks=items.filter(k=>Object.hasOwn(perks,k));
    function mark(b,label='Locked',block=true){
      if(block)b.disabled=true;
      b.classList.add(label==='Locked'?'dt-locked':'dt-queued');
      const state=b.querySelector('.dt-state');
      if(state){state.hidden=false;state.textContent=label}
      else b.querySelector('.dt-price').textContent=label;
      if(block){
        const cost=b.querySelector('.dt-cost');
        if(cost)cost.hidden=true;
        b.title=label==='Locked'?'Collect your order on the east roof first.':'In your east roof order.';
      }
    }
    if(tab===0){
      for(const [id,b] of buttons){
        const queued=items.some((k,i)=>k===id&&(k!=='forge'||cargo.targets?.[i]===p.gun));
        if(queued||(kitGuns?.includes(id)&&!p.owned?.includes(id))){
          mark(b,'Ordered');
          if(id==='forge')b.querySelector('.dt-info').textContent='Collect on roof to apply';
        }
        else if(waiting&&!b.disabled&&!b.classList.contains('dt-owned')&&!(id==='forge'&&p.gun==='rocket'))mark(b);
      }
      return;
    }
    for(const b of extra.querySelectorAll('[data-order],[data-fit],[data-stock],[data-field]')){
      const {order,fit,stock,field}=b.dataset;
      if(stock){
        if(stock==='plate')b.querySelector('.dt-info').textContent='Worn on pickup. Absorbs 50 damage before health.';
        const count=cargo?.goods?.[stock]||0;
        if(count)mark(b,count+' ordered',waiting||p.bag[stock]+count>=supplies[stock].max||b.disabled);
        else if(waiting&&!b.disabled)mark(b);
        continue;
      }
      if(items.includes(order||fit||field)){mark(b,'Ordered');continue}
      if(b.disabled)continue;
      if(order){
        const kit=order.startsWith('kit:'),device=Object.hasOwn(devices,order);
        const q=plan(p,order),trade=p.cargo!==q.cargo?(devices[p.cargo]?.cost||0):0;
        const reserved=kit?newPerks.length||hasSupport||q.pair?.some(id=>items.includes(id)):
          device?hasSupport:!p.perks.includes(order)&&p.perks.length+newPerks.length>=2;
        if(kitOrder||reserved||(waiting&&q.cost+trade>0))mark(b);
        else if(kit&&q.cost+trade>0)b.firstChild.textContent='Order kit';
      }else if(fit&&quote(p,fit)?.cost>0){
        const slot=fit.slice(0,fit.lastIndexOf(':')+1);
        if(waiting||items.some(item=>item.startsWith(slot)))mark(b);
      }else if(waiting&&field?.startsWith('deal:'))mark(b);
    }
  }
  function message(text,style=''){
    note.textContent=text===normal&&snapshot?.keep?
      snapshot.phase==='wave'?'Combat is live. Taking damage closes the radio.':
      snapshot.solo?'One free squad crate per wave. Close the radio to resume the flight.':
      'Join the same flight by ordering before touchdown. Collect on the east roof.':
      text===normal&&snapshot?.phase==='wave'?'Combat is live. Taking damage closes the shop.':text===normal&&tab?hints[tab]:text;note.className=style;
    noticeUntil=text===normal?0:performance.now()+3000;
  }
  function price(item,cost,action='',blocked=''){
    const b=buttons.get(item),poor=cost>player.points,done=cost==null;
    b.disabled=done||poor||!!pending;
    b.classList.remove('dt-queued','dt-locked');
    b.classList.toggle('dt-poor',poor);
    b.classList.toggle('dt-done',done&&item!==player.gun);
    b.classList.toggle('dt-owned',cost===0);
    const state=b.querySelector('.dt-state'),tag=b.querySelector('.dt-cost');
    state.textContent=poor?'Short '+amount(cost-player.points):action;
    state.hidden=!state.textContent;tag.hidden=done;
    tag.textContent=done?'':cost===0?'Free':amount(cost);
    b.title=poor?'You need '+amount(cost-player.points)+' more.':blocked;
  }
  function renderWeaponList(p){
    const selected=p.primarySlot||(p.loadout[1].id===p.gun?2:1);
    slots.forEach((button,i)=>{
      const g=p.loadout[i],active=g?.id===p.gun;
      button.disabled=!!pending;
      button.setAttribute('aria-pressed',active);
      const supplies=i===2&&(!p.bag.rocket||active);
      button.querySelector('.dt-label').textContent=supplies?'Supplies':active?'Active':'Slot '+(i+1);
      button.querySelector('.dt-name').textContent=guns[g?.id||'rocket'].name;
      button.querySelector('.dt-value').textContent=g?g.mag+' / '+g.stock:'+';
      button.title=i===2?(supplies?'Buy Comet charges in Supplies.':'Equip Comet in slot 3.'):
        active?'Choose a weapon below to replace this slot.':'Select '+guns[g.id].name+' to upgrade or replace it.';
    });
    find('.dt-heading .dt-label').textContent='Slot '+(p.gun==='rocket'?3:selected);
    find('.dt-rack-head span').textContent='Equip in slot '+selected;
    for(const button of backdrop.querySelectorAll('[data-rack]'))button.setAttribute('aria-pressed',Number(button.dataset.rack)===rack);
    for(const item of ids){
      const b=buttons.get(item),equipped=p.gun===item;
      b.hidden=rackFor(item)!==rack;
      const clip=p.loadout.find(c=>c.id===item);
      const owned=!!clip||p.owned?.includes(item)||item==='spark';
      const level=clip?.level??p.levels?.[item]??0;
      const g=stats(clip||{id:item,level,magType:p.storedMags?.[item]});
      const info=b.querySelector('.dt-info');
      if(clip?.sight&&clip.sight!=='standard'){
        info.textContent=g.desc.split(' · ')[0]+' · '+({dot:'Dot',holo:'Holo',scope:'2×',prism:'3×',arc:'Arc'})[clip.sight];
      }else info.textContent=g.desc;
      b.classList.toggle('dt-equipped',equipped);
      b.setAttribute('aria-pressed',equipped);
      b.querySelector('.dt-rank').textContent=level?'Lv '+level:'';
      b.querySelector('.dt-damage').textContent=damageText(g,snapshot.buffs);
      b.querySelector('.dt-mag').textContent=g.mag;
      const slot=p.loadout.indexOf(clip)+1;
      const action=equipped?'Active':slot?'Slot '+slot:owned?'Equip':'Buy';
      const title=equipped?g.name+' is equipped.'+(level<forgeCosts.length?' Press U to upgrade.':''):
        slot?'Select slot '+slot:snapshot.keep&&!owned?'Order '+g.name+' for the east roof.':'Replace '+guns[p.loadout[selected-1].id].name+' in slot '+selected+'.';
      price(item,equipped?null:owned?0:prices[item],action,title);
      b.title=traits[item]+' · '+b.title;
    }
  }
  function renderUpgrade(p){
    const id=p.gun,level=p.loadout.find(c=>c.id===id)?.level??p.levels?.[id]??0;
    const clip=p.loadout.find(c=>c.id===id);
    const current=stats(clip);
    const next=!current.special&&level<forgeCosts.length?stats({...clip,level:level+1}):null;
    find('.dt-heading h3').textContent=current.name;
    find('.dt-feature').textContent=traits[id];
    find('.dt-level span').textContent=current.special?'Charges '+p.bag.rocket+' / '+supplies.rocket.max:'Level '+level+' / '+forgeCosts.length;
    [...find('.dt-track').children].forEach((el,i)=>{
      el.hidden=!!current.special&&i>=supplies.rocket.max;
      el.classList.toggle('dt-on',i<(current.special?p.bag.rocket:level));
    });
    find('.dt-next').textContent=current.special?'':next?'Level '+(level+1):'Max level';
    // Always compare against the original, unequipped profile. Keep the
    // selected magazine and any live squad boost in both right-hand columns.
    rows[0].children[0].textContent=current.special?'Peak damage':'Damage';
    measures.forEach(([,value],i)=>{
      const row=rows[i],now=value(current,snapshot.buffs),after=next?value(next,snapshot.buffs):null;
      row.classList.toggle('dt-improved',!!next&&now!==after);
      row.children[1].textContent=value(guns[id]);
      row.children[2].textContent=now;
      row.children[3].textContent=after??'—';
    });
    find('.dt-upgrade .dt-name').textContent=current.special?'Open Field Supplies':next?'Upgrade '+current.name:current.name+' fully upgraded';
    const detail=find('.dt-upgrade .dt-info');
    detail.hidden=!next;
    if(next)detail.textContent='+'+percent(next.power/current.power-1)+' damage · Full ammo';
    price('forge',current.special?null:forgeCosts[level],'',current.special?'Get charges for Comet.':next?'':current.name+' is fully upgraded.');
    if(current.special){
      const button=buttons.get('forge');
      button.disabled=!!pending;
      button.classList.remove('dt-done');
    }
  }
  function supply(item,title,description,cost,blocked){
    const b=buttons.get(item);
    b.querySelector('.dt-name').textContent=title;
    b.querySelector('.dt-info').textContent=description;
    price(item,cost,cost==null?blocked:'',cost==null?blocked:'');
  }
  function renderSupplies(p){
    const armor=p.armor||0,capped=armor>=armorCosts.length;
    const protection=percent(armorReduction[armor])+(capped?'':' → '+percent(armorReduction[armor+1]));
    supply('armor','Armor   '+armor+' / '+armorCosts.length,protection+' damage reduction',armorCosts[armor],'Max level');
    const level=p.mobility||0;
    const movement=percent(speedBoost[level])+(level===speedCosts.length?'':' → +'+percent(speedBoost[level+1]));
    supply('speed','Speed   '+level+' / '+speedCosts.length,movement+' movement speed',speedCosts[level],'Max level');
    const missing=p.loadout.slice(0,2).reduce((sum,g)=>sum+stats(g).mag+stats(g).stock-g.mag-g.stock,0);
    const detail=missing?'+'+missing+(missing===1?' round':' rounds')+' for slots 1 and 2':'Slots 1 and 2 full';
    supply('ammo','Refill ammo',detail,missing?prices.ammo:null,'Full');
  }
  function render(){
    const p=player;
    const live=snapshot.phase==='wave';
    const seconds=live?'live':snapshot.solo?'paused':Math.max(0,Math.ceil(snapshot.timer));
    if(lastSecond!==seconds){
      timer.textContent=live?'LIVE':snapshot.solo?'Paused':breakClock(seconds);
      panel.classList.toggle('dt-urgent',live||seconds<=4);
      lastSecond=seconds;
    }
    const k=snapshot.keep,cargo=k?.deliveries?.find(q=>q.id===p.id);
    const effect=boostText(snapshot);
    if(boost.textContent!==effect){
      boost.textContent=effect;
      boost.hidden=!effect;
    }
    const key=[tab,rack,!!effect,cargo?.items.length,cargo?.eta===0,!!k,p.finish,snapshot.phase,Object.values(p.bag).join(','),p.cargo,p.perks?.join(','),p.licenses?.join(','),snapshot.wave,snapshot.hunt,snapshot.solo,p.armor,p.mobility,p.gun,p.points,
      ids.map(id=>p.levels?.[id]).join(','),(p.owned||[]).join(','),
      p.kit,p.giftWave,p.dealWave,p.recallWave,snapshot.players.map(v=>v.id+'/'+(v.hp>0||v.revive>0||v.bag.life>0)).join(','),
      benchSlot,...p.loadout.map(g=>[g.id,g.level,g.mag,g.stock,g.sight,g.magType,g.unlocked].join('/'))].join('|');
    const time=performance.now();
    if(pending&&snapshot!==orderSnapshot){
      const reply=snapshot.events?.find(e=>e.id===p.id&&['notice','forged'].includes(e.type)&&e.text);
      // In a shared match another player's discovery can change our credits
      // while a purchase is in transit. Wait for the requested effect.
      const previous=orderSnapshot.keep?.deliveries?.find(q=>q.id===p.id);
      if(cargo&&cargo.items.slice(previous?.items.length||0).includes(pending)){
        message(cargo.names.at(-1)+' ordered. Press E on the east roof to collect.','dt-confirmed');pending='';orderSnapshot=null;
      }else if(confirmed(p)){
        const current=p.loadout.find(g=>g.id===p.gun);
        const result=orderText?orderText:pending==='forge'?forgedText({gun:current.id,level:current.level},p,snapshot.buffs)+' · Ammo refilled.':
          pending==='armor'?'Armor upgraded. Incoming damage reduced by '+percent(armorReduction[p.armor])+'.':
          pending==='speed'?'Movement speed increased to +'+percent(speedBoost[p.mobility])+' for this match.':
          pending==='ammo'?'Ammo refilled.':guns[p.gun].name+' equipped.'+(current.level<forgeCosts.length?' Press U to upgrade it.':'');
        message(result,'dt-confirmed');pending='';orderSnapshot=null;
      }else if(reply||time-lastAction>1500){
        message(reply?.text||'Purchase unconfirmed. Check your cash and try again.','dt-warning');pending='';orderSnapshot=null;
      }
    }else if(noticeUntil&&time>noticeUntil)message(normal);
    if(k)dispatchStatus(k,cargo);
    if(key===lastKey&&!!pending===panel.hasAttribute('aria-busy'))return;
    lastKey=key;
    if(backdrop.dataset.finish!==p.finish){
      const f=finishBy(p.finish);
      backdrop.dataset.finish=f.id;
      for(const k of ['base','trim','accent'])backdrop.style.setProperty('--swatch-'+k,'#'+f[k].toString(16).padStart(6,'0'));
      find('#dt-armory-title').dataset.set=f.name;
    }
    if(pending)panel.setAttribute('aria-busy','true');else panel.removeAttribute('aria-busy');
    find('.dt-money').textContent=amount(p.points);
    backdrop.classList.toggle('dt-radio',!!k);dispatch.hidden=!k;
    find('#dt-armory-title').textContent=k?'Supply radio':storeFor(snapshot.map).name+'’s supply post';
    const wave=snapshot.wave+(live?0:1);
    const label=snapshot.hunt?'Boss Hunt':(snapshot.pressure?.boss?'Boss wave ':'Wave ')+wave;
    find('.dt-clock span').textContent=label+(snapshot.solo||live?'':' in');
    find('.dt-cols').hidden=tab!==0;extra.hidden=tab===0;
    pages.forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.tab)===tab)));
    if(tab){
      extra.classList.toggle('dt-kits',tab===2);
      extra.classList.toggle('dt-bench',tab===4);
      // Preview remaining bag space when a previous purchase reserved stock.
      let preview=p;
      if(tab===5&&cargo?.goods){
        const bag={...p.bag};
        for(const [id,n] of Object.entries(cargo.goods))bag[id]=Math.min(supplies[id].max,bag[id]+n);
        preview={...p,bag};
      }
      extra.innerHTML=tab===5?squadShop(snapshot,preview,!!pending):tab===4?workbench(p,benchSlot,!!pending,badge,snapshot.buffs):kits.render(tab,p,!!pending);
    }else{renderWeaponList(p);renderUpgrade(p);renderSupplies(p)}
    if(k)markOrders(cargo,p);
  }
  function available(){
    return !!snapshot&&['wave','break'].includes(snapshot.phase)&&atStore(player,snapshot.map);
  }
  let revision;
  function update(state,p){
    const changed=snapshot?.phase!==state.phase;
    snapshot=state;player=p;
    const show=available();
    if(show===prompt.hidden||revision!==bindings.revision){
      revision=bindings.revision;
      if(show)prompt.innerHTML=keyHints(state.keep?'<kbd>E</kbd> Supply radio':'<kbd>E</kbd> Trade with '+storeFor(state.map).name);
      prompt.hidden=!show;hud.classList.toggle('dt-armory-live',show);
    }
    if(!backdrop.hidden){
      if(!show){onClose();return}
      if(changed)message(normal);
      render();
    }
  }
  function open(){
    if(!available()||!backdrop.hidden)return false;
    if(snapshot.phase==='break'&&gifts(waveFor(snapshot)).length&&player.giftWave!==waveFor(snapshot)||
       snapshot.phase==='wave'&&snapshot.players.some(q=>!q.hp))tab=5;
    benchSlot=(player.primarySlot||1)-1;
    rack=rackFor(player.loadout[benchSlot].id);
    for(const b of backdrop.querySelectorAll('[aria-keyshortcuts]')){
      const k=b.querySelector('kbd');if(!k)continue;
      k.dataset.original??=k.textContent;
      k.textContent=keyLabel(k.dataset.original);b.setAttribute('aria-keyshortcuts',k.textContent);
    }
    backdrop.hidden=false;hud.classList.add('dt-armory-open');lastKey='';lastSecond=-1;
    message(normal);render();
    if(snapshot.keep){backdrop.scrollTop=0;extra.scrollTop=0;find('.dt-cols').scrollTop=0}
    resume.focus({preventScroll:true});return true;
  }
  function close(){
    backdrop.hidden=true;hud.classList.remove('dt-armory-open');pending='';orderSnapshot=null;
  }
  function selectComet(){
    if(pending||backdrop.hidden||!available())return;
    if(!player.bag.rocket||player.gun==='rocket'){
      tab=3;message(normal);render();return;
    }
    confirmed=p=>p.gun==='rocket';
    submit('select:rocket','Comet equipped  ·  Slot 3');
  }
  function choose(item){
    const b=buttons.get(item);
    if(!b||pending||backdrop.hidden||!available())return;
    if(ids.includes(item)&&rackFor(item)!==rack){rack=rackFor(item);render()}
    if(player.gun===item)return;
    if(player.gun==='rocket'&&item==='forge')return selectComet();
    if(b.disabled){if(b.title)message(b.title,'dt-warning');return}
    const {gun,armor,mobility}=player;
    const level=player.loadout.find(c=>c.id===gun).level;
    confirmed=item==='forge'?p=>p.gun===gun&&p.loadout.some(c=>c.id===gun&&c.level>level):
      item==='armor'?p=>p.armor>armor:item==='speed'?p=>p.mobility>mobility:
      item==='ammo'?p=>p.loadout.slice(0,2).every(c=>c.mag===stats(c).mag&&c.stock===stats(c).stock):
      p=>p.gun===item;
    submit(item);
  }
  // Inspect even a locked row before spending credits. Leave pending and
  // recently confirmed orders on screen while the pointer moves.
  function inspect(e){
    if(tab||pending||noticeUntil)return;
    const id=e.target.closest('[data-buy]')?.dataset.buy;
    if(!ids.includes(id)){message(normal);return}
    const clip=player.loadout.find(g=>g.id===id);
    const spec=stats(clip||{id,level:player.levels?.[id]||0,magType:player.storedMags?.[id]});
    note.textContent=traits[id]+'  ·  '+measures[4][1](spec)+'/s  ·  '+measures[3][1](spec)+' reload';
  }
  backdrop.addEventListener('pointerover',inspect);
  backdrop.addEventListener('focusin',inspect);
  resume.addEventListener('click',onClose);
  backdrop.addEventListener('click',e=>{
    const action=e.target.closest('button')?.dataset;
    if(!action)return;
    if(action.rack!=null){
      rack=Number(action.rack);message(normal);render();return;
    }
    if(action.tab!=null){
      tab=Number(action.tab);
      if(snapshot.keep){extra.scrollTop=0;find('.dt-cols').scrollTop=0}
      if(tab===4)benchSlot=(player.primarySlot||1)-1;
      message(normal);render();return
    }
    if(pending||!available())return;
    if(action.airdrop!=null&&snapshot.keep&&!call.disabled){
      confirmed=()=>snapshot.keep?.ordered;
      submit('airdrop','Squad crate requested. Collect on the east roof.');return;
    }
    if(action.field){
      const receipt=fieldReceipt(action.field,snapshot,player);
      if(!receipt)return;
      confirmed=receipt[0];submit(action.field,receipt[1]);return
    }
    if(action.bench!=null){benchSlot=Number(action.bench);message(normal);render();return}
    if(action.fit){
      const q=quote(player,action.fit);
      if(!q||q.equipped||q.cost>player.points)return;
      confirmed=p=>!!quote(p,action.fit)?.equipped;
      submit(action.fit,guns[q.clip.id].name+'  ·  '+q.part.name+' equipped');return
    }
    if(action.save!=null||action.reset!=null){
      const saved=kits.save(Number(action.save??action.reset),action.save!=null?player:null);
      if(!saved){message('This browser blocked saving kits.','dt-warning');return}
      lastKey='';render();message(action.save!=null?'Kit saved on this browser.':'Default kit restored.','dt-confirmed');return
    }
    if(action.stock){
      const item=action.stock,q=stockOrder(player,item);
      if(!q||q.blocked||q.cost>player.points)return;
      confirmed=p=>p.bag[item]===q.count;
      submit(item,q.text);return
    }
    if(action.order){
      const q=plan(player,action.order);
      if(!q||q.blocked||q.cost>player.points)return;
      confirmed=p=>p.cargo===q.cargo&&p.perks.join(',')===q.list.join(',')&&
        (!q.pair||(p.gun===q.pair[0]&&p.loadout.slice(0,2).every((g,i)=>g.id===q.pair[i])));
      submit(action.order,q.text);return
    }
    const slot=e.target.closest('[data-slot]');
    if(slot){if(slot.dataset.slot==='3')selectComet();else choose(player.loadout[Number(slot.dataset.slot)-1].id);return}
    const button=e.target.closest('button[data-buy]');
    if(button)choose(button.dataset.buy);
  });
  window.addEventListener('keydown',e=>{
    if(backdrop.hidden||e.metaKey)return;
    const code=bindings.resolve(e.code);
    if(code==='Digit3'||code==='Numpad3'){
      e.preventDefault();e.stopPropagation();
      if(!e.repeat)selectComet();
      return
    }
    if(tab===4&&Object.hasOwn(slotKeys,code)){
      e.preventDefault();e.stopPropagation();
      if(!pending){benchSlot=slotKeys[code];message(normal);render()}
      return
    }
    if(tab)return;
    const item=Object.hasOwn(slotKeys,code)?player.loadout[slotKeys[code]].id:
      code==='KeyQ'?(player.gun==='rocket'?player.loadout[(player.primarySlot||1)-1].id:player.loadout.find(c=>c.id!==player.gun)?.id):shortcuts[code];
    if(!item)return;
    e.preventDefault();e.stopPropagation();
    if(!e.repeat)choose(item);
  },true);
  return {open,close,update,available,get active(){return !backdrop.hidden}};
}
