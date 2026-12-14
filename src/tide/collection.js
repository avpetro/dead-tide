// Four small period prints, laid out on the same sheet. The hotel bought
// the series before the evacuation. One shows its own earlier silhouette.
import {paper,seed,TAU} from 'tide/scenery.js';
export function collection(){
  return paper(1024,768,c=>{
    const rnd=seed(2149),scene=[
      ['#57594d','#eac793','#68735d','#3d4736','#142521'],
      ['#657d80','#efdfbc','#7f8e88','#365361','#232e34'],
      ['#875f49','#ffc379','#956d58','#683e2d','#34261d'],
      ['#273335','#bbb790','#47504e','#263134','#181f24']
    ];
    function rect(x,y,w,h,f){c.fillStyle=f;c.fillRect(x,y,w,h)}
    function shape(p,f){
      c.beginPath();c.moveTo(...p[0]);for(let i=1;i<p.length;i++)c.lineTo(...p[i]);
      c.closePath();c.fillStyle=f;c.fill();
    }
    function round(x,y,r,f){c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=f;c.fill()}
    function spruce(x,y,h,f){
      rect(x-h*.017,y-h,h*.033,h,f);
      for(let i=1;i<18;i++){
        const v=y-h+i*h*.046,s=(.03+i*.011)*h;
        shape([[x-s*(.5+rnd()*.63),v+s*.24],[x,v-.14*h],[x+s*(.5+rnd()*.63),v+s*.49],[x,v]],f);
      }
    }
    for(let idx=0;idx<4;idx++){
      c.save();c.translate(idx%2*512,(idx>>1)*384);c.beginPath();c.rect(0,0,512,384);c.clip();
      const [top,low,hill,sea,ink]=scene[idx];
      const sky=c.createLinearGradient(0,0,0,325);
      sky.addColorStop(0,top);sky.addColorStop(.61,low);sky.addColorStop(1,sea);
      rect(0,0,512,384,sky);
      const sun=idx%2?163:341;
      round(sun,116,idx===3?33:24,'#fff2caaf');
      for(let j=0;j<175;j++){
        const x=rnd()*512,y=rnd()*164;
        rect(x,y,rnd()*84,1+rnd()*3.6,rnd()<.51?'#eee8df29':'#36212412');
      }
      for(let j=0;j<(idx===0?5:2);j++){
        const at=x=>(idx?154:112)+j*(idx?33:53)+Math.sin(x*.014+j*7+idx)*31+Math.cos(x*.036-j)*14;
        const col=[hill,sea,'#4b4936','#2a392e',ink][j];
        const points=[[0,384]];
        for(let x=0;x<=518;x+=5)points.push([x,at(x)+rnd()*14]);
        shape([...points,[512,384]],col);
        for(let i=0;i<67;i++){
          const x=rnd()*512;
          spruce(x,at(x)+21,15+rnd()*(16+j*12),col);
        }
      }
      if(idx===1){
        // The old steamer crossing the sound.
        shape([[181,196],[343,197],[319,229],[199,222]],ink);
        rect(205,172,109,28,'#ead2a4');rect(199,174,125,8,ink);
        for(let i=0;i<8;i++)rect(213+i*12,184,8,6,ink);
        rect(236,138,17,36,ink);rect(292,108,3,84,ink);
        for(let i=0;i<43;i++)round(242-i*4,139-Math.sqrt(i)*8+rnd()*12,3+rnd()*9,'#24211d26');
      }
      if(idx===2){
        // Main facade, porte cochere and the two copper cupolas.
        for(const [x,y,w] of [[110,139,273],[148,98,45],[315,98,45],[208,118,88]]){
          rect(x,y,w,230-y,'#d6975d');rect(x+w*.77,y,w*.23,230-y,sea);
          shape([[x-7,y],[x+8,y-18],[x+w-8,y-18],[x+w+7,y]],ink);
          for(let v=y+6;v<212;v+=15)for(let u=x+5;u<x+w-5;u+=12)rect(u,v,6,9,rnd()>.86?'#ffe3a2':ink);
          if(w===45){round(x+w*.5,y-17,16,ink);rect(x+w*.5-1,y-57,2,34,ink)}
        }
        shape([[194,193],[251,172],[312,193]],ink);
        rect(195,193,113,31,'#efc288');
        for(let i=0;i<6;i++)rect(199+i*18,195,12,29,sea);
        for(let i=0;i<26;i++)spruce(i*21,236,rnd()*44,ink);
      }
      if(idx===3){
        shape([[306,221],[326,77],[356,77],[370,219]],ink);
        shape([[326,77],[352,77],[352,222],[306,221]],'#cec2a2');
        rect(319,76,46,6,ink);rect(323,49,35,28,ink);rect(326,54,27,18,'#fff4c3');
        shape([[314,51],[341,32],[365,51]],ink);
        for(let j=0;j<4;j++)rect(335,93+j*29,9,12,ink);
        for(let j=0;j<12;j++)round(235+16*j,196+17*rnd(),11+rnd()*22,ink);
      }
      if(idx){
        const seaSky=c.createLinearGradient(0,219,0,384);
        seaSky.addColorStop(0,hill);seaSky.addColorStop(1,sea);
        rect(0,219,512,165,seaSky);
        for(let i=0;i<1340;i++){
          const x=rnd()*512,y=rnd()*165;
          rect(x,y+220,3+rnd()*32,1+rnd()*2,Math.abs(x-sun)<rnd()*(24+.44*y)?'#ffe4b493':rnd()>.52?'#ddd6ac3d':'#34242331');
        }
        for(let x=-11;x<560;x+=17)round(x,383-15*Math.cos(x*.013)-16*rnd(),22+rnd()*16,ink);
      }
      for(let i=0;i<13100;i++)rect(rnd()*512,rnd()*384,1+rnd()*4,1+rnd()*2,rnd()<.5?'#eed8ba19':'#1c110e2d');
      c.restore();
    }
  });
}
