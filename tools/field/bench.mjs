// Run against a local hosted build only. Playwright instruments a page in
// memory, so the distributable game never exposes a debug or camera API.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';

const {CHROME,PORT=8787,QUALITY=1,SCALE=.65,SOFTWARE,LOCATION='farm'}=process.env;
const start={farm:0,town:1,market:5}[LOCATION];
const browser=await chromium.launch({
  ...(CHROME?{executablePath:CHROME}:{channel:'chrome'}),
  headless:!!SOFTWARE,
  args:SOFTWARE?['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']:[]
});
try{
  const page=await browser.newPage({viewport:{width:1152,height:648}});
  page.setDefaultTimeout(90000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message.slice(0,300)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))});
  await page.route('**/?county=1',async route=>{
    const response=await route.fetch();
    const source=await response.text();
    const body=source.replace('view=countyView(canvas,g,',
      'window.sampleCounty={g,p,run,draw:angle=>{view.render(g,p,.05,angle,p.pitch,false);ui()}};view=countyView(canvas,g,')
      .replaceAll('steps.start();','void 0;')
      .replaceAll('frameID=requestAnimationFrame(frame);','void 0;');
    await route.fulfill({response,body});
  });
  await page.addInitScript(([quality,resolution])=>{
    localStorage.setItem('tide-quality',quality);
    localStorage.setItem('tide-resolution',resolution);
    localStorage.setItem('tide-mouse-mode','cursor');
  },[QUALITY,SCALE]);
  await page.goto('http://127.0.0.1:'+Number(PORT)+'/?county=1');
  await page.click('[data-bots="4"]');
  await page.selectOption('#dt-drop',String(start));
  await page.evaluate(()=>{
    for(const [key,value] of Object.entries({density:25,amount:500})){
      const el=document.querySelector('#dt-swarms [data-range='+key+']');
      el.value=value;el.dispatchEvent(new Event('change'));
    }
  });
  await page.click('#dt-deploy');
  await page.waitForSelector('#cHUD:visible');
  await page.waitForTimeout(750);
  const result=await page.evaluate(async start=>{
    const {p,run,draw,g}=window.sampleCounty,canvas=document.getElementById('cv');
    const gl=canvas.getContext('webgl2'),pixel=new Uint8Array(4);
    const frames=[];
    // Warm the identical camera path, then measure two passes. Fence the
    // test frames to include GPU work that would otherwise just be queued.
    for(let pass=0;pass<3;pass++)for(let i=0;i<23;i++){
      await new Promise(requestAnimationFrame);
      p.x=start===5?222+i*.16:start===0?400+Math.sin(i*.15)*2:166+i*.28;
      p.z=start===5?424-i*.32:start===0?508-i*.35:202-i*.38;
      const begin=performance.now();
      run();
      const sim=performance.now()-begin;
      draw(Math.sin(i*.31)*1.6);
      const submit=performance.now()-begin;
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      if(pass&&i>=3)frames.push({sim,submit,total:performance.now()-begin});
    }
    const mean=k=>+(frames.reduce((s,x)=>s+x[k],0)/frames.length).toFixed(2);
    const sorted=frames.map(f=>f.total).sort((a,b)=>a-b);
    return {resolution:[canvas.width,canvas.height],bots:g.players.filter(a=>a.bot).length,active:g.foes.length,
      fog:canvas.dataset.atmosphere,frames:frames.length,simulationMs:mean('sim'),submittedMs:mean('submit'),
      meanMs:mean('total'),p95Ms:+sorted[Math.ceil(.95*sorted.length)-1].toFixed(2)};
  },start);
  assert.deepEqual(errors,[]);
  assert.equal(result.bots,4);
  assert.equal(result.active,25);
  console.log(JSON.stringify({location:LOCATION,quality:+QUALITY,...result},null,2));
}finally{await browser.close()}
