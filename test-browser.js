/* Optional local Chromium smoke test. Set CHROME_PATH to a browser executable if needed. */
'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const chrome=[process.env.CHROME_PATH,
 path.join(process.env.ProgramFiles||'C:\\Program Files','Google','Chrome','Application','chrome.exe'),
 path.join(process.env['ProgramFiles(x86)']||'C:\\Program Files (x86)','Microsoft','Edge','Application','msedge.exe')
].find(p=>p&&fs.existsSync(p));
if(!chrome)throw Error('Set CHROME_PATH to a Chromium browser executable.');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'himalayan-smoke-'));
try{
 let html=fs.readFileSync(path.join(__dirname,'Himalayan Expeditions.html'),'utf8');
 let preview=!!process.env.SCENE_PREVIEW;
 let test=preview?`<script>
  started=true;playing=true;document.body.classList.add('playing');
  d=tunnelSites[0]-55;heading=roadHeading(d);
  for(let i=0;i<5;i++)frame(1000+i*16);
 </script>`:`<script>
 try{
  started=true;playing=true;document.body.classList.add('playing');
  d=tunnelSites[0]+25;heading=roadHeading(d);
  updateTraffic(.1,true);updateBirds(.1,{active:true,x:center(d),y:base(d),z:-d,speed:15});
  if(birdFlocks.some(f=>f.y<birdClearance(f.x,-f.z)))throw Error('Bird clearance failed');
  mapToggle(true);drawNavigation(100000);
  if(!mapOpen||$('map-overlay').hidden||!trafficActors.length||!birdFlocks.length)throw Error('Navigation or actors failed');
  mapToggle(false);document.body.dataset.smoke='initialized';
  frame(1000);frame(1016);frame(1032);
  cam=2;frame(1048);cam=0;
  let err=gl.getError(),overlay=$('render-error');
  document.body.dataset.smoke=err||overlay?'failed: '+(overlay?.textContent||err):'passed';
 }catch(e){document.body.dataset.smoke='failed: '+e.message}
 </script>`;
 html=html.replace('</body>',test+'</body>');
 let page=path.join(root,'test.html');fs.writeFileSync(page,html);
 let url=require('node:url').pathToFileURL(page).href;
 let capture=preview?['--window-size=1280,720','--screenshot='+path.resolve(process.env.SCENE_PREVIEW)]:['--dump-dom'];
 let p=spawnSync(chrome,['--headless=new','--no-sandbox','--disable-background-networking','--disable-component-update',
  '--disable-sync','--disable-extensions','--no-first-run','--no-default-browser-check',
  '--use-angle=swiftshader','--enable-unsafe-swiftshader','--user-data-dir='+path.join(root,'profile'),
  '--virtual-time-budget=4000',...capture,url],{encoding:'utf8',timeout:180000,maxBuffer:12*1024*1024});
 if(preview){if(p.status!==0||!fs.existsSync(process.env.SCENE_PREVIEW))throw Error(p.stderr||'Screenshot failed');console.log('Scene preview saved.');}
 else {
 let match=p.stdout?.match(/<body[^>]*data-smoke="([^"]+)"/);
 if(p.error||p.status!==0||match?.[1]!=='passed'){
  console.error('Browser smoke test failed.',p.error?.message||match?.[1]||p.stderr?.slice(-1200)||('Exit '+p.status+'; no result'));
  process.exitCode=1;
 }else console.log('Passed: browser rendering, navigation, traffic and birds.');
 }
}finally{
 if(path.dirname(root)===path.resolve(os.tmpdir())&&path.basename(root).startsWith('himalayan-smoke-'))
  fs.rmSync(root,{recursive:true,force:true});
}
