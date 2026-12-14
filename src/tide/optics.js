// The projection, rather than a stretched copy of the canvas, supplies the
// magnification. At full aim, a feature at the center is exactly M times wider.
export const baseFov=68;
const tanHalf=Math.tan(baseFov*Math.PI/360);
const normalAim=tanHalf/Math.tan(49*Math.PI/360);
export const fovForZoom=zoom=>360/Math.PI*Math.atan(tanHalf/zoom);
// Resolve the selected art independently of the default magnification.
// Zero means normal aim with a visible prop and no full-screen lens.
export function effectiveZoom(base,sight){
  if(sight==='dot'||sight==='holo'||sight==='arc')return 0;
  return sight==='prism'?3:sight==='scope'?2:base||0;
}
export function sightView(spec,aim,sight){
  const t=Math.max(0,Math.min(1,aim/.985));
  const zoom=1+((effectiveZoom(spec.zoom,sight)||normalAim)-1)*t*t*(3-2*t);
  return {zoom,fov:fovForZoom(zoom),sensitivity:1/zoom};
}

// Keep fine lines sharp even when adaptive resolution scales the 3D scene.
// A dark keyline preserves the center mark on bright sky and pale walls.
function openReticle(hud){
  const mark=document.createElement('div');
  mark.setAttribute('aria-hidden','true');
  mark.style.cssText='top:50%;left:50%;width:clamp(46px,7vmin,76px);aspect-ratio:1;transform:translate(-50%,-50%);pointer-events:none';
  mark.hidden=true;
  hud.insertBefore(mark,document.getElementById('cross'));
  const ring='<circle r="14" stroke-dasharray="17 4.991" transform="rotate(10.2)"/><path d="M-22 0h6M16 0h6M0 16v6"/>';
  const dot='<circle r="6" fill="#ff514a" opacity=".22"/><circle r="2.9" fill="#ff514a" stroke="#481a15" stroke-width="1.4"/><circle r="1" fill="#ffefcb"/>';
  const holo='<g fill="none" stroke-linecap="round"><g stroke="#072523" stroke-width="3.4" opacity=".84">'+ring+'</g>'+
    '<g stroke="#72ffce" stroke-width="1.5">'+ring+'</g></g><circle r="2.1" fill="#acffe5" stroke="#072523" stroke-width="1.2"/>';
  const arch='<path d="M-18 5a19 19 0 0 1 36 0M-9 10 0 0 9 10M0 -17v-5"/>';
  const arc='<g fill="none" stroke-linejoin="round"><g stroke="#2c1407" stroke-width="4.4">'+arch+'</g>'+
    '<g stroke="#ffd056" stroke-width="2.15">'+arch+'</g></g>';
  let active='',painted='';
  return (sight,aim)=>{
    const next=aim>.83&&(sight==='dot'||sight==='holo'||sight==='arc')?sight:'';
    if(next===active)return;
    active=next;
    if(next&&next!==painted){
      mark.innerHTML='<svg viewBox="-28 -28 56 56" style="display:block;width:100%;height:100%;stroke:none">'+(next==='arc'?arc:next==='dot'?dot:holo)+'</svg>';
      painted=next;
    }
    mark.hidden=!next;
    hud.classList.toggle('optic-active',!!next);
  };
}

export function createLens(){
  const lens=document.getElementById('lens');
  const hud=document.getElementById('hud');
  const reticle=openReticle(hud);
  let last=0;
  function paint(power,fitted){
    // One static reticle per optic, rendered at UI resolution. No second
    // world pass, extra framebuffer, or screen-reading shader.
    const wide=power===2,prism=power===3,accent=prism?'#62ffe9':wide?'#edb67c':'#95cfe4';
    // The fitted scope keeps the same 2× projection as Ranger's factory
    // lens but trades the circle for open amber brackets and fine lines.
    const trace='M-315 0H-59M59 0H315M0 59V315M-44 -12V12M44 -12V12M-10 44H10M-10 -44H10';
    const triangle='M-138 0H-63M63 0H138M0 -42 40 24H-40ZM0 60V132';
    const marks=prism?
      '<path d="M-494 0H-156M156 0H494M0 149V494" stroke-width="4"/>'+
      '<path d="'+triangle+'" stroke-width="9"/><path d="'+triangle+'" stroke="#65ffe8" stroke-width="4"/>':
      fitted?
      '<path d="'+trace+'" stroke-width="5" opacity=".85"/><path d="'+trace+'" stroke="#ffc477" stroke-width="2.15"/>'+
      '<path d="M-488 0H-315M315 0H488M0 315V488" stroke-width="7"/>':
      wide?
      '<circle r="33" stroke="#36120a" stroke-width="4" opacity=".7"/><circle r="33" stroke="#ff522b" stroke-width="2.4" stroke-dasharray="43.84 8" transform="rotate(7)"/><path d="M-66 0H-41M41 0H66M0 41V66" stroke-width="3"/>':
      '<path d="M-494 0H-11M11 0H494M0 -494V-11M0 11V494" stroke-width="1.55"/><path d="M-494 0H-228M228 0H494M0 228V494" stroke-width="7"/>'+
      [1,2,3,4,5,6].map((i)=>{const t=i*29,h=i%2?6:12;return '<path d="M-'+t+' -'+h+'v'+h*2+'M'+t+' -'+h+'v'+h*2+'M-'+h+' '+t+'h'+h*2+'" stroke-width="2"/>'}).join('');
    lens.innerHTML='<svg viewBox="-500 -500 1000 1000" aria-hidden="true">'+
      '<g fill="none" stroke="#0b0c0c">'+marks+'</g>'+
      '<circle fill="#ff2a07" r="9" opacity=".22"/><circle fill="#ff3414" r="4.2" stroke="#4f0a01" stroke-width="1.3"/><circle fill="#fff1cb" r="1.8"/>'+
      '<circle r="493" stroke="'+accent+'" opacity=".19" stroke-width="3"/>'+
      '<circle r="487" stroke="#010304" opacity=".56" stroke-width="7"/>'+
      '</svg><span>'+power+'×</span>';
    lens.style.setProperty('--flare',prism?'78,245,224':wide?'255,187,91':'111,196,232');
  }
  return function show(base,aim,sight){
    const power=effectiveZoom(base,sight);
    reticle(sight,aim);
    const visible=power>1&&aim>.55;
    if(!visible){
      if(!lens.hidden){lens.hidden=true;hud.classList.remove('scoped')}
      return false;
    }
    const fitted=sight==='scope',key=fitted?'scope':power;
    if(key!==last){paint(power,fitted);last=key}
    if(lens.hidden){lens.hidden=false;hud.classList.add('scoped')}
    const f=Math.min(1,(aim-.55)/.28);
    const opacity=String(f);
    if(lens.style.opacity!==opacity){
      lens.style.opacity=opacity;
      lens.style.transform='translate(-50%,-50%) scale('+(.86+.14*f)+')';
    }
    return f>.74;
  };
}
