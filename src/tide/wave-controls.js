import {difficulties,difficultyInfo,maxAmount,maxDensity,swarmTotal} from 'tide/schedule.js';

const num=n=>n.toLocaleString('en-US');
const labels={difficulty:'Difficulty',amount:'Zombies per wave',density:'Swarm density'};
const describe={
  difficulty:v=>difficultyInfo[difficulties[v]][0],
  amount:v=>v?num(v):'Auto',
  density:v=>num(v)+' at once'
};
function range(key,min,max,step){
  return '<label class="dt-slider"><span>'+labels[key]+'</span><output></output>'+
    '<input data-range="'+key+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" aria-label="'+labels[key]+'"></label>';
}
export const difficultySlider=range('difficulty',0,difficulties.length-1,1);
export const swarmSliders=range('amount',0,maxAmount,50)+range('density',25,maxDensity,25);
export function describeSwarm(s,wave=1){
  const count=swarmTotal(wave,s),size=Math.min(count,s.density);
  const groups=Math.floor(count/size),last=count%size;
  return 'Wave '+wave+' · '+num(count)+' total · '+(count===size?'All at once':
    groups+' × '+num(size)+(last?' + '+num(last):''));
}

// Update the label while dragging but send a single change to the host.
export function bindRanges(box,settings,disabled,change,preview){
  const fields=box.querySelectorAll('input[data-range]');
  function read(){
    const values={};
    for(const field of fields){
      const key=field.dataset.range,v=field.valueAsNumber;
      values[key]=key==='difficulty'?difficulties[v]:v;
      const text=describe[key](v);
      field.previousElementSibling.textContent=text;
      field.setAttribute('aria-valuetext',text);
      field.style.setProperty('--fill',100*(v-field.min)/(field.max-field.min)+'%');
    }
    return values;
  }
  for(const field of fields){
    const k=field.dataset.range;
    field.disabled=disabled;
    field.value=k==='difficulty'?difficulties.indexOf(settings.difficulty):settings[k];
    field.oninput=()=>{const values=read();preview?.(values)};
    field.onchange=()=>change(read());
  }
  read();
}
