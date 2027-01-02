'use strict';
const I=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
const locs=[
 [0,'Delhi',216],[160,'North Delhi',235],[420,'Chandigarh',321],[730,'Bilaspur',673],
 [1050,'Manali',2050],[1300,'Keylong',3080],[1600,'Jispa',3200],[1900,'Sarchu',4290],
 [2150,'Tanglang La',5328],[2400,'Leh, Ladakh',3500]
].map(([distance,name,altitude])=>[distance*10,name,altitude]);
let bike=450,d=0,off=0,speed=0,steer=0,heading=roadHeading(0),lean=0,rpm=1350,gear=1,shiftTime=0,yawRate=0,wheelAngle=0,limiter=false,cutPhase=0,playing=false,started=false,cam=0,keys={},last=0,room=null,token=null,stream=null,peers=new Map(),paused=false;
let toastTimer;
let previousGas=false,flameAge=10,signal=0,highBeam=false,fogLamps=false;
let orbitYaw=0,orbitPitch=0,orbitHeld=false,orbitPointer=null;
function toast(t){$('toast').textContent=t;$('toast').style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').style.display='none',2800)}
function selectBike(n){bike=n;document.querySelectorAll('.bike').forEach(b=>b.classList.toggle('active',+b.dataset.bike===n))}
document.querySelectorAll('.bike').forEach(b=>b.onclick=()=>selectBike(+b.dataset.bike));
$('startpoint').onchange=()=>{if(started)return;d=Number($('startpoint').value);off=0;heading=roadHeading(d);wheelAngle=0};
function begin(){started=true;playing=true;paused=false;document.body.classList.add('playing');$('pause').innerHTML='Ⅱ <span>Pause</span>';audioStart()}
$('start').onclick=begin;
function pause(){if(!started)return;paused=!paused;playing=!paused;$('pause').innerHTML=paused?'▶ <span>Resume</span>':'Ⅱ <span>Pause</span>';toast(paused?'Ride paused':'Ride resumed')}
function reset(){off=0;speed=0;steer=0;lean=0;gear=1;rpm=1350;shiftTime=0;yawRate=0;wheelAngle=0;limiter=false;cutPhase=0;if(d>=END){d=0;playing=started;paused=false;$('pause').innerHTML='Ⅱ <span>Pause</span>'}heading=roadHeading(d);toast('Back on the road')}
function camera(){cam=(cam+1)%4;toast(['Chase camera','Wide camera','Rider camera','Side camera'][cam])}
$('camera').onclick=camera;$('reset').onclick=reset;$('pause').onclick=pause;
function changeBike(){selectBike(bike===450?410:450);toast('Himalayan '+bike+' selected')}
$('changebike').onclick=changeBike;
function changeGear(direction){
 if(!playing||$('room').open)return;
 let s={gear,speed,shiftTime};
 if(shiftGear(s,direction)){gear=s.gear;shiftTime=s.shiftTime;toast(gear?'Gear '+gear:'Neutral')}
 else if(shiftTime<=0&&((direction<0&&gear>1)||(direction>0&&gear===0)))toast('Slow down to engage that gear');
}
$('gearup').onclick=()=>changeGear(1);$('geardown').onclick=()=>changeGear(-1);
window.addEventListener('keydown',e=>{if($('room').open||/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||''))return;
 if(mapOpen){if(!e.repeat&&(e.key.toLowerCase()==='m'||e.key==='Escape')){e.preventDefault();mapToggle(false)}return}
 if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();
 keys[e.key.toLowerCase()]=true;if(e.repeat)return;
 if(e.key.toLowerCase()==='c')camera();if(e.key.toLowerCase()==='r')reset();if(e.key.toLowerCase()==='b')changeBike();if(e.key.toLowerCase()==='n')toggleSound();
 if(e.key.toLowerCase()==='m'){e.preventDefault();mapToggle()}
 if(e.key.toLowerCase()==='f'){fogLamps=!fogLamps;toast(fogLamps?'Fog lamps on':'Fog lamps off')}
 if(e.key.toLowerCase()==='e')changeGear(1);if(e.key.toLowerCase()==='q')changeGear(-1);if(e.key==='Escape')pause();
 if(e.key.toLowerCase()==='z')signal=signal===-1?0:-1;
 if(e.key.toLowerCase()==='x')signal=signal===1?0:1;
 if(e.key.toLowerCase()==='h'){highBeam=!highBeam;toast(highBeam?'High beam on':'High beam off')}
});
window.addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false});
window.addEventListener('blur',()=>{keys={};orbitHeld=false;orbitPointer=null});
canvas.addEventListener('contextmenu',e=>{if(started)e.preventDefault()});
canvas.addEventListener('pointerdown',e=>{
 if(e.button!==2||!started||mapOpen||![0,1].includes(cam))return;
 e.preventDefault();orbitHeld=true;orbitPointer=e.pointerId;canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{
 if(!orbitHeld||e.pointerId!==orbitPointer)return;
 orbitYaw=wrapAngle(orbitYaw-e.movementX*.006);
 orbitPitch=clamp(orbitPitch+e.movementY*.005,-.28,1.18);
});
function releaseOrbit(e){if(e.pointerId===orbitPointer){orbitHeld=false;orbitPointer=null}}
canvas.addEventListener('pointerup',releaseOrbit);canvas.addEventListener('pointercancel',releaseOrbit);
canvas.addEventListener('lostpointercapture',releaseOrbit);
window.addEventListener('pointerdown',()=>{if(started)audioStart()});
window.addEventListener('keydown',()=>{if(started)audioStart()});
document.querySelectorAll('[data-key]').forEach(b=>{
 let k=b.dataset.key.toLowerCase();b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys[k]=true};
 b.onpointerup=b.onpointercancel=()=>{keys[k]=false};
});
function toggleSound(){muted=!muted;if(!muted)audioStart();$('sound').innerHTML=muted?'♪ <span>Muted</span>':'♪ <span>Sound</span>'}
$('sound').onclick=toggleSound;
const skyBuf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,skyBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
const shadowMesh=new Mesh();shadowMesh.quad([-.62,.025,-1.35],[-.62,.025,1.35],[.62,.025,1.35],[.62,.025,-1.35],color('#292f30'));const shadow=upload(shadowMesh);
const loc=(p,n)=>gl.getUniformLocation(p,n);
const attr={p:gl.getAttribLocation(detailedScene,'aP'),n:gl.getAttribLocation(detailedScene,'aN'),c:gl.getAttribLocation(detailedScene,'aC')};
const su=Object.fromEntries(Object.entries({vp:'uVP',model:'uModel',eye:'uEye',surface:'uSurface',time:'uTime',
 light:'uLightVP',sun:'uSun',lamp:'uLamp',lampDir:'uLampDir',shadowEnabled:'uShadowEnabled',
 texel:'uShadowTexel',shadowMap:'uShadowMap',decal:'uDecal',cockpit:'uCockpit',high:'uHighBeam',fog:'uFogLamps'}).map(([k,n])=>[k,loc(detailedScene,n)]));
const au=Object.fromEntries(['uRight','uUp','uForward','uEye','uAspect','uTime','uSun','uTanFov'].map(n=>[n,loc(atmosphere,n)]));
const tankTexture=createTankDecal();
let cameraSpeed=0,lastShadowTime=-1000,lastShadowPos=[Infinity,0,Infinity];
function transformPoint(mat,p){
 return [mat[0]*p[0]+mat[4]*p[1]+mat[8]*p[2]+mat[12],
         mat[1]*p[0]+mat[5]*p[1]+mat[9]*p[2]+mat[13],
         mat[2]*p[0]+mat[6]*p[1]+mat[10]*p[2]+mat[14]];
}
function bikeTransform(v,l,head,bank){
 return model(center(v)+l*roadScale(v),base(v)+.23,-v,-head,-bank);
}
function wheelTransform(mat,wz,spin){
 let c=Math.cos(spin||0),s=Math.sin(spin||0);
 return mm(mat,[1,0,0,0,0,c,s,0,0,-s,c,0,0,.38,wz,1]);
}
function castBike(cast,v,l,head,bank,b,variant,spin){
 let mat=bikeTransform(v,l,head,bank);
 cast(bikes[b]?.[variant]||bikes[450][0],mat);
 for(let wz of [-.83,.78])cast(wheel,wheelTransform(mat,wz,spin));
}
function draw(mesh,mat=I,surface=0){if(!mesh.count)return;gl.uniformMatrix4fv(su.model,false,mat);gl.uniform1f(su.surface,surface);
 for(let k of ['p','n','c']){gl.bindBuffer(gl.ARRAY_BUFFER,mesh[k]);gl.enableVertexAttribArray(attr[k]);gl.vertexAttribPointer(attr[k],3,gl.FLOAT,false,0,0)}
 gl.drawArrays(gl.TRIANGLES,0,mesh.count);
}
function rider(v,l,head,bank,b,variant,spin){let x=center(v)+l*roadScale(v),y=base(v)+.23,z=-v,mat=model(x,y,z,-head,-bank);
 if(!sunShadow?.ready){
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);draw(shadow,model(x,y,z,-head),3);gl.depthMask(true);gl.disable(gl.BLEND);
 }
 draw(bikes[b]?.[variant]||bikes[450][0],mat);
 for(let wz of [-.83,.78])draw(wheel,wheelTransform(mat,wz,spin));
}
function routeInfo(v){let i=0;while(i<locs.length-2&&v>locs[i+1][0])i++;let a=locs[i],b=locs[i+1],t=clamp((v-a[0])/(b[0]-a[0]),0,1);return [t>.78?b[1]:a[1],Math.round(mix(a[2],b[2],t))]}
function update(dt){
 let gas=!!(keys.w||keys.arrowup),brake=!!(keys.s||keys.arrowdown||keys[' ']);
 flameAge+=dt;
 if(playing&&!$('room').open&&!mapOpen&&previousGas&&!gas&&rpm>3500&&(speed>2||gear===0)){
  flameAge=0;playBackfire(rpm);
 }
 previousGas=playing&&!$('room').open&&!mapOpen&&gas;
 if(playing&&!$('room').open&&!mapOpen){
  let s={d,off,speed,steer,heading,lean,rpm,gear,shiftTime,yawRate,wheelAngle,limiter,cutPhase};
  let crash=rideStep(s,{gas,brake,left:keys.a||keys.arrowleft,right:keys.d||keys.arrowright},dt,bike);
  ({d,off,speed,steer,heading,lean,rpm,gear,shiftTime,yawRate,wheelAngle,limiter,cutPhase}=s);
  if(trafficCollision(d,off)&&speed>2){speed*=.35;toast('Traffic ahead')}
  if(crash)toast('Off-road impact. Press W to continue.');
  if(d>=END){speed=0;playing=false;toast('You reached Leh, Ladakh! Press Reset to ride again.')}
 }else{steer=mix(steer,0,Math.min(1,dt*5));lean=mix(lean,0,Math.min(1,dt*4))}
 audioUpdate({speed,rpm,shiftTime,gear,limiter,cc:bike},playing&&!$('room').open&&!mapOpen,gas&&!brake);
}
function hud(){
 let kmh=Math.round(speed*3.6),g=gear===0?'N':gear;
 $('speed').textContent=kmh;$('gear').textContent=g;$('rpmvalue').textContent=Math.round(rpm/10*10).toLocaleString()+' RPM';
 $('throttle').style.width=(rpm/7900*100)+'%';$('throttle').style.background=rpm>7100?'#e35e42':'#ffc46a';
 let [place,alt]=routeInfo(d);$('place').textContent=place;$('alt').textContent='ALT '+alt.toLocaleString()+' m';
 $('progress').style.width=(d/END*100)+'%';$('distance').textContent=Math.round(d/END*1050).toLocaleString()+' / 1,050 km';
}
function bankView(eye,target,bank){
 let z=unit(sub(eye,target)),x=unit(cross([0,1,0],z)),y=cross(z,x),c=Math.cos(bank),s=Math.sin(bank);
 let xr=add(mul(x,c),mul(y,-s)),yr=add(mul(x,s),mul(y,c));
 return [xr[0],yr[0],z[0],0,xr[1],yr[1],z[1],0,xr[2],yr[2],z[2],0,-dot(xr,eye),-dot(yr,eye),-dot(z,eye),1];
}
function frame(t){
 let dt=last?Math.min(.05,(t-last)/1000):0;last=t;update(dt);hud();
 let coarse=matchMedia('(pointer:coarse)').matches;
 let ratio=Math.min(devicePixelRatio||1,coarse?1.2:1.6),w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio);
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}gl.viewport(0,0,w,h);
 ensureWorld(d);
 let x=center(d)+off*roadScale(d),y=base(d)+.23,z=-d,eye,target;
 let look=heading,fx=Math.sin(look),fz=-Math.cos(look),rx=Math.cos(heading),rz=Math.sin(heading);
 let active=playing&&!$('room').open&&!mapOpen;
 updateTraffic(dt,active);updateBirds(dt,{active,x,y,z,speed});
 cameraSpeed=mix(cameraSpeed,speed,1-Math.exp(-dt*3));
 let lag=clamp((speed-cameraSpeed)*.075,-.3,.9);
 if(!orbitHeld||![0,1].includes(cam)){
  orbitYaw*=Math.exp(-dt*7);orbitPitch*=Math.exp(-dt*7);orbitHeld=false;
  if(Math.abs(orbitYaw)<.001)orbitYaw=0;if(Math.abs(orbitPitch)<.001)orbitPitch=0;
 }
 if(cam===0||cam===1){
  let distance=cam===0?5.3+lag:8.5,height=cam===0?1.15:2.5;
  let angle=heading+orbitYaw,elevation=clamp(Math.atan2(height,distance)+orbitPitch,-.15,1.43);
  let radius=Math.hypot(distance,height),horizontal=Math.cos(elevation)*radius;
  eye=[x-Math.sin(angle)*horizontal,y+.9+Math.sin(elevation)*radius,z+Math.cos(angle)*horizontal];
  target=[x+fx*(cam===0?1.6:2.2),y+1.04,z+fz*(cam===0?1.6:2.2)];
 }
 else if(cam===2){eye=[x+rx*lean*.13,y+1.54-Math.abs(lean)*.06,z+rz*lean*.13];target=[x+fx*15,base(Math.min(END,d+15))+1.6,z+fz*15]}
 else{eye=[x+rx*3.35+fx*.65,y+1.45,z+rz*3.35+fz*.65];target=[x,y+.92,z]}
 let vibration=playing?clamp(speed/39,0,1):0;
 eye[1]+=vibration*(.006*Math.sin(t*.037)+.003*Math.sin(t*.071));
 eye[0]+=vibration*.003*Math.sin(t*.043);
 let bank=lean*(cam===2?.78:cam===1?.22:.42);
 let viewMat=bankView(eye,target,bank);
 let speedEffect=active?smooth((speed-6)/31):0;
 let fov=65+speedEffect*9;
 if(!sunShadow||t-lastShadowTime>(coarse?65:34)||Math.hypot(x-lastShadowPos[0],z-lastShadowPos[2])>1){
  renderSunShadow([x,y+.5,z],cast=>{
   for(let ch of chunks)if(ch.start<d+100&&ch.start+320>d-100){cast(ch.props);cast(ch.moving);cast(ch.landform)}
   castBike(cast,d,off,heading,lean,bike,0,wheelAngle);
   drawTraffic(d,cast);
   for(let p of peers.values())if(Math.abs(p.d-d)<100)
    castBike(cast,p.d,p.off,Number.isFinite(p.heading)?p.heading:roadHeading(p.d),p.lean||0,p.bike,1,p.wheelAngle||0);
  });
  lastShadowTime=t;lastShadowPos=[x,y,z];
 }
 gl.viewport(0,0,w,h);
 gl.disable(gl.DEPTH_TEST);gl.useProgram(atmosphere);let sa=gl.getAttribLocation(atmosphere,'a');gl.bindBuffer(gl.ARRAY_BUFFER,skyBuf);gl.enableVertexAttribArray(sa);gl.vertexAttribPointer(sa,2,gl.FLOAT,false,0,0);
 gl.uniform3fv(au.uRight,[viewMat[0],viewMat[4],viewMat[8]]);gl.uniform3fv(au.uUp,[viewMat[1],viewMat[5],viewMat[9]]);
 gl.uniform3fv(au.uForward,[-viewMat[2],-viewMat[6],-viewMat[10]]);gl.uniform3fv(au.uEye,eye);
 gl.uniform1f(au.uAspect,w/h);gl.uniform1f(au.uTime,t*.001);gl.uniform3fv(au.uSun,SUN_DIR);
 gl.uniform1f(au.uTanFov,Math.tan(fov*Math.PI/360));gl.drawArrays(gl.TRIANGLES,0,6);gl.disableVertexAttribArray(sa);
 gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(detailedScene);
 let vp=mm(proj(w/h,fov),viewMat);gl.uniformMatrix4fv(su.vp,false,vp);gl.uniform3fv(su.eye,eye);gl.uniform1f(su.time,t*.001);
 let bikeMat=bikeTransform(d,off,heading,lean);
 let lamp=transformPoint(bikeMat,[0,1.03,-.74]),lampDir=unit([-bikeMat[8],-bikeMat[9],-bikeMat[10]]);
 bindSunLighting(su,lamp,lampDir,tankTexture,highBeam,fogLamps);gl.uniform1f(su.cockpit,0);
 for(let ch of chunks){if(ch.start>d+1400||ch.start+320<d-180)continue;draw(ch.terrain,I,1);draw(ch.landform,I,1);draw(ch.road,I,2);draw(ch.props);draw(ch.moving,I,4);draw(ch.water,I,5)}
 drawTraffic(d);drawBirds(d,t*.001);
 if(cam!==2)rider(d,off,heading,lean,bike,0,wheelAngle);
 if(cam!==2){
  let mat=model(x,y,z,-heading,-lean),braking=!!(keys.s||keys.arrowdown||keys[' ']);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
  if(braking)draw(brakeLamp,mat,6);
  if(signal&&Math.floor(t/400)%2===0)draw(turnLamps[signal<0?0:1],mat,6);
  let burst=[0,.09,.19].findIndex(a=>flameAge>=a&&flameAge<a+.065);
  if(burst>=0){
   let phase=[0,.09,.19][burst],strength=Math.sin(Math.PI*clamp((flameAge-phase)/.065,0,1));
   let scale=[.7+strength*.5,0,0,0,0,.7+strength*.5,0,0,0,0,.3+strength*.85,0,0,0,0,1];
   draw(exhaustFlames[burst],mm(mm(mat,model(.22,.58,.845)),scale),6);
  }
  gl.depthMask(true);gl.disable(gl.BLEND);
 }
 for(let p of peers.values()){
  let elapsed=Math.min(.18,(performance.now()-p.at)/1000),ph=Number.isFinite(p.heading)?p.heading:roadHeading(p.d);
  let rel=wrapAngle(ph-roadHeading(p.d));
  let pd=clamp(p.d+p.speed*Math.cos(rel)*elapsed/roadScale(p.d),0,END),po=p.off+p.speed*Math.sin(rel)*elapsed;
  rider(pd,po,ph,p.lean||0,p.bike,1,(p.wheelAngle||0)-p.speed*elapsed/.38);
 }
 if(cam===2){gl.uniform1f(su.cockpit,1);drawCockpit(w/h,rpm,speed*3.6,lean,bike,!!(keys.s||keys.arrowdown||keys[' ']),shiftTime>0,signal,highBeam);gl.uniform1f(su.cockpit,0)}
 renderSpeedEffects(dt,speed,d,fov,speedEffect,active);
 renderRoadSpray(dt,{x,y,z,heading,lean,speed,off,braking:!!(keys.s||keys.arrowdown||keys[' ']),
  active,cam,eye,vp,bikeMat,fogLamps,height:innerHeight,width:innerWidth});
 drawNavigation(t);
 requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
async function api(path,data){let r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});let j=await r.json();if(!r.ok)throw Error(j.error||'Connection failed');return j}
function disconnect(){if(stream)stream.close();stream=null;room=null;token=null;peers.clear();$('codebox').hidden=true;$('leave').hidden=true;$('multiplayer').innerHTML='<span class="people">♧</span> Ride with friends'}
async function enter(code){
 $('status').textContent='Connecting…';
 try{
  let j=await api(code?'/api/join':'/api/create',{code,bike,d});
  disconnect();room=j.code;token=j.token;d=j.d||0;off=j.off||0;speed=0;heading=roadHeading(d);lean=0;steer=0;gear=1;rpm=1350;shiftTime=0;wheelAngle=0;limiter=false;cutPhase=0;
  $('roomcode').textContent=room;$('codebox').hidden=false;$('leave').hidden=false;$('status').textContent='Connected. Share this code with your friends.';
  $('multiplayer').innerHTML='<span class="people">♧</span> Room '+room;
  stream=new EventSource('/api/events?token='+encodeURIComponent(token));
  stream.onmessage=e=>{let list=JSON.parse(e.data);let seen=new Set();for(let p of list){seen.add(p.id);peers.set(p.id,{...p,at:performance.now()})}for(let id of peers.keys())if(!seen.has(id))peers.delete(id)};
  stream.onerror=()=>{$('status').textContent='Reconnecting to the ride server…'};
  stream.onopen=()=>{$('status').textContent='Connected. Share this code with your friends.'};
  if(code){$('room').close();begin();toast('Joined room '+room)}
 }catch(e){$('status').textContent=e.message+' — make sure the game server is running.'}
}
$('multiplayer').onclick=()=>{$('room').showModal();keys={};$('status').textContent=room?'Connected to room '+room:location.protocol==='file:'?'For multiplayer, launch Start Game.cmd or run the game server first.':''};
$('create').onclick=()=>{if(room){toast('Leave your current room first');return}enter('')};
$('join').onclick=()=>{let c=$('code').value.trim().toUpperCase();if(c.length!==6){$('status').textContent='Enter a six-character code.';return}if(room){$('status').textContent='Leave your current room first.';return}enter(c)};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(room);$('status').textContent='Code copied.'}catch(e){$('status').textContent='Room code: '+room}};
$('leave').onclick=()=>{let old=token;disconnect();if(old)api('/api/leave',{token:old}).catch(()=>{});$('status').textContent='Left the room.'};
setInterval(()=>{if(token)api('/api/state',{token,d,off,speed,bike,heading,lean,wheelAngle}).catch(()=>{})},100);
window.addEventListener('pagehide',()=>{if(token)navigator.sendBeacon('/api/leave',new Blob([JSON.stringify({token})],{type:'application/json'}))});


/* Rider, crashes and the Leh to Umling La map */
function limb(m,pts,col,n=14){ // smooth tapered body part: [x,y,z,width,depth]
 const rings=pts.map((p,j)=>{let a=pts[Math.max(0,j-1)],b=pts[Math.min(pts.length-1,j+1)],t=unit(sub(b.slice(0,3),a.slice(0,3))),u=unit(cross(t,Math.abs(t[2])>.9?[0,1,0]:[0,0,1])),v=cross(t,u);
  return Array.from({length:n},(_,i)=>{let q=i*2*Math.PI/n,e=add(mul(u,Math.cos(q)*p[3]),mul(v,Math.sin(q)*(p[4]||p[3])));return {p:add(p.slice(0,3),e),n:unit(e)}})});
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){let k=(i+1)%n,a=rings[j][i],b=rings[j+1][i],c=rings[j+1][k],d=rings[j][k];
  m.tri(a.p,c.p,b.p,col,[a.n,c.n,b.n]);m.tri(a.p,d.p,c.p,col,[a.n,d.n,c.n])}
 for(let j of [0,rings.length-1])for(let i=0;i<n;i++)m.tri(pts[j].slice(0,3),rings[j][i].p,rings[j][(i+1)%n].p,col);
}
function riderMesh(v,g={}){
 const m=new Mesh(),leather=color(g.jacket||"#17181b"),seam=color("#4a4d52"),denim=color(g.pants||'#1f2b44'),boot=color("#2a1f18"),sole=color('#0b0b0b'),glove=color("#101113"),shell=color(g.helmet||(v?"#23798a":"#a92f27")),visor=matColor(color('#31505f'),5),metal=matColor(color('#9da2a5'),2),skin=color('#a87354');
 limb(m,[[0,.93,.23,.15,.11],[0,1.04,.18,.13,.095],[0,1.18,.13,.14,.10],[0,1.33,.07,.19,.125],[0,1.45,.02,.21,.11],[0,1.53,-.01,.12,.08]],leather,20);
 limb(m,[[0,1.52,-.01,.055],[0,1.62,-.04,.052]],skin);
 limb(m,[[0,1.01,.19,.137,.10],[0,1.045,.178,.137,.10]],seam,20);
 m.box([0,1.03,.075],[.05,.035,.015],metal);
 for(let s of [-1,1]){
  limb(m,[[s*.17,1.47,.02,.08],[s*.23,1.42,-.01,.068],[s*.32,1.27,-.15,.048],[s*.35,1.25,-.19,.056],[s*.44,1.19,-.33,.034],[s*.455,1.18,-.35,.037]],leather);
  limb(m,[[s*.445,1.185,-.34,.038],[s*.48,1.18,-.39,.045,.03],[s*.49,1.17,-.43,.035,.022]],glove,10);
  for(let f=0;f<4;f++){let x=s*(.45+f*.023);limb(m,[[x,1.18,-.41,.012],[x,1.18,-.445,.011],[x,1.14,-.44,.01]],glove,7)}
  limb(m,[[s*.45,1.17,-.38,.017],[s*.46,1.135,-.41,.012]],glove,7);
  limb(m,[[s*.085,.96,.22,.09],[s*.15,.91,.06,.08],[s*.22,.83,-.15,.056],[s*.23,.76,-.12,.063],[s*.245,.57,.08,.04]],denim);
  limb(m,[[s*.24,.64,.02,.056],[s*.25,.53,.11,.053],[s*.255,.50,.09,.055]],boot);
  limb(m,[[s*.255,.525,.17,.05,.04],[s*.26,.52,.05,.055,.042],[s*.265,.51,-.06,.045,.028]],boot);
  m.box([s*.26,.482,.055],[.11,.022,.26],sole);
  limb(m,[[s*.105,1.05,.085,.004],[s*.13,1.30,-.055,.004],[s*.17,1.47,-.065,.004]],seam,6);
  m.tube([s*.15,1.72,-.07],[s*.172,1.72,-.07],.028,.022,metal,10);
 }
 limb(m,[[0,1.08,.04,.005],[0,1.32,-.062,.005],[0,1.50,-.09,.005]],metal,6);
 limb(m,[[0,1.59,-.05,.085,.095],[0,1.65,-.06,.135,.15],[0,1.73,-.055,.15,.165],[0,1.81,-.04,.128,.145],[0,1.855,-.03,.065,.08]],shell,24);
 m.ball([0,1.73,-.165],[.125,.058,.065],visor,24,10);
 m.ball([0,1.65,-.18],[.085,.035,.045],shell,14,7);
 for(let x of [-.05,0,.05])m.box([x,1.852,-.055],[.018,.008,.07],sole);
 if(g.moto){m.quad([-.14,1.825,-.15],[.14,1.825,-.15],[.11,1.875,-.31],[-.11,1.875,-.31],shell);limb(m,[[0,1.665,-.17,.085,.04],[0,1.645,-.27,.035,.025]],shell,10);m.box([0,1.735,-.224],[.2,.018,.012],sole)}
 return upload(m);
}
const riders=[riderMesh(0),riderMesh(1)];

/* Crashes */
let wreck=null;
const debris=['#26292c','#b97e38','#9da2a5','#101010'].map(c=>{let m=new Mesh();m.box([0,0,0],[.22,.09,.16],color(c));return upload(m)});
const spinAt=(p,a,b)=>mm(model(p[0],p[1],p[2],a,b),model(0,-1.1,0));
function startCrash(hit){
 const v=Math.max(hit,11),f=[Math.sin(heading),0,-Math.cos(heading)],p=[center(d)+off*roadScale(d),base(d)+.23,-d];
 const body=(h,fw,up,side)=>({p:[p[0],p[1]+h,p[2]],v:[f[0]*fw+side,up,f[2]*fw+side*.3],a:0,w:side+3});
 wreck={t:0,floor:p[1]+.15,shatter:hit>19,cam,rider:body(1.1,v*.55,3+v*.2,1.2),parts:[]};
 wreck.shatter=true;for(let i=0;i<8;i++){let q=body(.5+i*.08,v*(.12+.4*Math.random()),2+Math.random()*(2+v*.18),(i-3.5)*v*.09);q.m=i<2?wheel:shards[i-2];wreck.parts.push(q)}
 if(cam===2)cam=0;speed=0;steer=0;toast((wreck.shatter?'Heavy crash at ':'Crash at ')+Math.round(hit*3.6)+' km/h impact');
}
function fly(q,dt){q.v[1]-=9.81*dt;q.p=add(q.p,mul(q.v,dt));q.a+=q.w*dt;
 if(q.p[1]<wreck.floor){q.p[1]=wreck.floor;q.v=[q.v[0]*.75,Math.abs(q.v[1])*.3,q.v[2]*.75];q.w*=.7;if(Math.hypot(...q.v)<.6){q.v=[0,0,0];q.w=0}}}
const baseUpdate=update,baseReset=reset;
reset=function(){if(wreck){cam=wreck.cam;wreck=null}baseReset()};$('reset').onclick=()=>reset();
update=function(dt){
 if(!playing||$('room').open||mapOpen)return baseUpdate(dt);
 if(wreck){wreck.t+=dt;fly(wreck.rider,dt);wreck.parts.forEach(q=>fly(q,dt));audioUpdate({speed:0,rpm:0,shiftTime:0,gear:0,limiter:false,cc:bike},false,false);if(wreck.t>5)reset();return}
 const car=trafficActors.find(a=>Math.abs(a.d-d)<2.1&&Math.abs((a.dir===1?-1.85:1.85)-off)<.85);
 let hit=car?Math.abs(speed-car.dir*70/3.6*Math.cos(wrapAngle(heading-roadHeading(d)))):0;
 for(let p of peers.values())if(Math.abs(p.d-d)<1.6&&Math.abs(p.off-off)<.7)hit=Math.max(hit,Math.abs(speed-p.speed*Math.cos(wrapAngle(heading-p.heading))));
 if(hit>11&&speed>5)return startCrash(hit);
 baseUpdate(dt);
};
rider=function(v,l,head,bank,b,variant,spin){
 const mine=variant===0&&wreck;let mat=bikeTransform(v,l,head,bank);
 if(mine){
  draw(riders[0],spinAt(wreck.rider.p,wreck.rider.a*.4,wreck.rider.a));
  if(wreck.shatter){for(let q of wreck.parts)draw(q.m,mm(model(...q.p,q.a,q.a*.7),model(0,q.m===wheel?0:-.05,0)));return}
  mat=mm(mat,model(0,0,0,0,Math.min(1.45,wreck.t*4)));
 }else draw(riders[variant],mat);
 draw(bikes[b]?.[variant]||bikes[450][0],mat);
 for(let wz of [-.83,.78])draw(wheel,wheelTransform(mat,wz,spin));
};
const baseCast=castBike;
castBike=function(cast,v,l,head,bank,b,variant,spin){if(variant===0&&wreck)return;baseCast(cast,v,l,head,bank,b,variant,spin);cast(riders[variant],bikeTransform(v,l,head,bank))};

/* Leh to Umling La: chosen by #umling so the world is rebuilt cleanly */
const UM=location.hash==='#umling',pick=$('startpoint');
pick.add(new Option('New map: Leh to Umling La','umling'));
if(UM){pick.add(new Option('Back to Delhi map','delhi'));pick.value='umling'}
const oldPick=pick.onchange;
pick.onchange=()=>{if(pick.value==='umling'||pick.value==='delhi'){location.hash=pick.value==='umling'?'umling':'';location.reload()}else oldPick()};
if(UM){
 locs.splice(0,locs.length,...[[0,'Leh',3500],[350,'Karu',3450],[800,'Chumathang',4000],[1300,'Nyoma',4180],[1800,'Hanle',4300],[2150,'Photi La',5520],[2400,'Umling La',5798]].map(([a,n,h])=>[a*10,n,h]));
 elevationProfile.splice(0,elevationProfile.length,[0,0],[3500,8],[8000,60],[13000,110],[18000,190],[21500,480],[24000,700]);
 tunnelSites.splice(0);
 const paint=(a,c)=>a.splice(0,3,...color(c));
 paint(asphalt,'#80674b');paint(white,'#80674b');paint(sand,'#a58a66');paint(grass,'#877553');
 const flat=base;base=v=>flat(v)+(.09*Math.sin(v*.9)+.06*Math.sin(v*2.3))*smooth((noise(v/90,3)-.3)*3);
 const yak=(()=>{let m=new Mesh(),fur=color('#1d1714'),horn=color('#d8cdb4');
  limb(m,[[0,.9,.7,.15],[0,1,.45,.4,.45],[0,1.1,-.2,.45,.55],[0,1,-.6,.3,.35]],fur);
  limb(m,[[0,1.05,-.6,.22],[0,.85,-.95,.17],[0,.65,-1.15,.09]],fur);
  for(let x of [-.25,.25]){for(let z of [-.45,.45])limb(m,[[x,.9,z,.13],[x,.02,z,.07]],fur,8);limb(m,[[x*.5,.98,-.9,.04],[x*1.4,1.05,-.92,.03],[x*1.5,1.3,-.95,.005]],horn,7)}
  limb(m,[[0,1.1,.7,.08],[0,.45,.9,.12]],fur,8);return upload(m)})();
 const canals=new Map(),canal=s=>{if(!canals.has(s)){let m=new Mesh(),p=(v,l,h)=>[center(v)+l*roadScale(v),base(v)+h,-v];
   for(let v=s;v<s+200;v+=4)for(let [l,r,h,c] of [[-7.8,-7.4,.34,'#6f6251'],[-7.4,-6.1,.22,'#3f7f8c'],[-6.1,-5.8,.34,'#6f6251']])m.quad(p(v,l,h),p(v,r,h),p(v+4,r,h),p(v+4,l,h),color(c));canals.set(s,upload(m))}return canals.get(s)};
 const traffic=drawTraffic;
 drawTraffic=function(at,cast){traffic(at,cast);
  for(let i=Math.floor((at-100)/67);i<(at+160)/67;i++){let v=i*67;if(v<20||v>END||hash(i,7)<.35||bridgeSites.some(b=>Math.abs(b-v)<40))continue;
   let x=center(v)+(8+hash(i,2)*8),mat=model(x,ground(x,v),-v,hash(i,5)*6.28);cast?cast(yak,mat):draw(yak,mat)}
  if(!cast)for(let s=Math.floor((at-100)/200)*200;s<at+200;s+=200)if(s>=0&&s<END&&!bridgeSites.some(b=>b>s-40&&b<s+240))draw(canal(s));
 };
 const mist=document.createElement('div');mist.style.cssText='position:fixed;inset:0;pointer-events:none;background:linear-gradient(transparent 20%,rgba(214,224,230,.55) 46%,transparent 75%)';canvas.after(mist);
 const baseHud=hud;hud=function(){baseHud();mist.style.opacity=.35+.65*noise(d/260,9);$('distance').textContent=Math.round(d/END*100)+'% to Umling La';if(d>=END)$('toast').textContent='You reached Umling La!'};
 document.querySelector('#intro h1').innerHTML='Leh to<br><em>Umling La</em>';
}

/* Time of day: T cycles it */
const TIMES=[['Sunrise',[-.75,.2,-.62],[1.12,.86,.72],0],['Day',[-.38,.74,-.55],[1.06,1.04,1],0],['Sunset',[-.28,.17,-.93],[1.08,.72,.55],0],['Night',[.3,.7,-.64],[.09,.13,.24],1]];
let timeNow=1;
function setTime(i){timeNow=i%4;const [,sun,grade,night]=TIMES[timeNow];SUN_DIR.splice(0,3,...unit(sun));
 for(const p of [detailedScene,atmosphere]){gl.useProgram(p);gl.uniform3fv(gl.getUniformLocation(p,'uGrade'),grade);gl.uniform1f(gl.getUniformLocation(p,'uNight'),night)}lastShadowTime=-1000}
setTime(1);
window.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='t'&&!e.repeat&&!$('room').open){setTime(timeNow+1);toast(TIMES[timeNow][0])}});

/* Roadside detail, built in 200 m pieces near the rider */
const scenery=new Map(),SEG=200;
function buildScenery(s){
 const grassM=new Mesh(),street=new Mesh(),dry=location.hash==='#umling',r=(i,k)=>hash(s+i*7,k);
 const at=(v,l,h=0)=>{const x=center(v)+l*roadScale(v);return [x,ground(x,v)+h,-v]},road=(v,l,h)=>[center(v)+l*roadScale(v),base(v)+h,-v];
 const clear=v=>!bridgeSites.some(b=>Math.abs(b-v)<35)&&!tunnelSites.some(t=>v>t-30&&v<t+tunnelLength+30);
 const city=v=>!dry&&v<1700,greens=dry?['#8d8456','#a1925f','#756f4a']:['#547a35','#6d8f3f','#416a30','#8a9447'];
 for(let i=0;i<(dry?700:1800);i++){const v=s+r(i,1)*SEG,l=(r(i,2)<.5?-1:1)*((city(v)?9:8.3)+r(i,3)**2*24);if(!clear(v))continue;
  const p=at(v,l,-.03),c=color(greens[i%greens.length]),h=.16+r(i,4)*(dry?.18:.42);
  for(let k=0;k<3;k++){const a=r(i,5)*6+k*2.1,dx=Math.cos(a)*.07,dz=Math.sin(a)*.07;grassM.tri([p[0]-dx,p[1],p[2]-dz],[p[0]+dx,p[1],p[2]+dz],[p[0]+dz*2,p[1]+h,p[2]-dx*2],c)}}
 for(let i=0;i<(dry?15:55);i++){const v=s+r(i,11)*SEG,l=(r(i,12)<.5?-1:1)*(10+r(i,13)*22);if(!clear(v)||city(v))continue;const k=.25+r(i,14)*.6;
  for(let j=0;j<3;j++)grassM.ball(at(v,l+(j-1)*k*.8,k*.5),[k,k*(.6+r(i+j,15)*.4),k],color(greens[(i+j)%greens.length]),7,4)}
 if(!dry&&s<14000)for(let i=0;i<14;i++){const v=s+r(i,21)*SEG,l=(r(i,22)<.5?-1:1)*(12+r(i,23)*20);if(!clear(v)||city(v))continue;
  const p=at(v,l),h=3+r(i,24)*4,bark=color('#5a4332'),leaf=color(greens[i%4]);
  limb(street,[[p[0],p[1]-.2,p[2],.24],[p[0]+r(i,25)-.5,p[1]+h*.65,p[2],.12]],bark,8);
  for(let j=0;j<7;j++)grassM.ball([p[0]+(r(i+j,26)-.5)*2.6,p[1]+h*.7+r(i+j,27)*1.6,p[2]+(r(i+j,28)-.5)*2.6],[.7+r(j,29)*.5,.55+r(j,30)*.4,.8],tint(leaf,.85+r(j,31)*.35),8,5)}
 const pole=color('#6b665e'),wire=color('#1c1c1c'),steel=color('#b9bec0');
 for(let v=s;v<s+SEG;v+=40){if(!clear(v)||!clear(v+40))continue;const a=road(v,9.2,0),b=road(v+40,9.2,0);
  street.tube([a[0],at(v,9.2)[1]-.5,a[2]],add(a,[0,7,0]),.14,.1,pole,8);street.box(add(a,[0,6.7,0]),[1.3,.08,.1],pole);
  for(let w of [-.55,.55])street.tube(add(a,[w,6.75,0]),add(b,[w,6.75,0]),.012,.012,wire,3)}
 for(let v=s;v<s+SEG;v+=4){if(!clear(v))continue;
  if(city(v))for(let l of [-5.8,5.8])street.quad(road(v,l-.14,.29),road(v,l+.14,.29),road(v+4,l+.14,.29),road(v+4,l-.14,.29),color('#2d302f'));
  else if(v>1700){street.box(road(v,6,.5),[.12,.8,.12],steel);street.tube(road(v,6,.78),road(v+4,6,.78),.09,.09,steel,4)}}
 if(s<3000&&!dry)for(let v=s+15;v<s+SEG;v+=30){const a=road(v,-8.9,0);street.tube(a,add(a,[0,5.5,0]),.09,.07,pole,8);street.tube(add(a,[0,5.5,0]),add(a,[1.5,5.8,0]),.05,.05,pole,6);street.ball(add(a,[1.6,5.74,0]),[.26,.09,.16],matColor(color('#ffe2a0'),6),8,4)}
 return {near:upload(grassM),street:upload(street)};
}
const beforeScenery=drawTraffic;
drawTraffic=function(v,cast){
 beforeScenery(v,cast);const here=Math.floor(v/SEG)*SEG;let built=false;
 for(let [s,m] of scenery)if(s<here-2*SEG||s>here+6*SEG){for(let mesh of [m.near,m.street])for(let k of ['p','n','c'])gl.deleteBuffer(mesh[k]);scenery.delete(s)}
 for(let s of [here,here+SEG,here-SEG,here+2*SEG,here+3*SEG,here+4*SEG]){
  if(s<0||s>=END)continue;let m=scenery.get(s);if(!m){if(built||cast)continue;m=buildScenery(s);scenery.set(s,m);built=true}
  if(cast){if(Math.abs(s+100-v)<200)cast(m.street);continue}
  draw(m.street);if(s<=here+2*SEG)draw(m.near,I,4);
  if(location.hash!=='#umling'&&s<1600&&trafficModels)for(let p=s+40;p<s+SEG;p+=65){const x=center(p)-10.4*roadScale(p);draw(trafficModels[Math.floor(hash(p,3)*4)],model(x,base(p)+.28,-p,-roadHeading(p)+(hash(p,8)-.5)*.2))}
 }
};

const shards=['#c8161d','#2a2d31','#8d9193','#15161a','#1747b5','#d8d9dc'].map((c,i)=>{const m=new Mesh();limb(m,[[0,0,-.25,.03,.02],[.04,0,0,.18-.015*i,.08],[0,.03,.2+.02*i,.05,.03]],matColor(color(c),i===2?2:1),8);return upload(m)});
function details(m,kind,main,metal,black){const gold=matColor(color('#b8923f'),2),steel=matColor(color('#6e7275'),2);
 for(let s of [-1,1]){m.tube([s*.105,.75,-.62],[s*.115,1.04,-.49],.047,.047,kind===1000?gold:black,14);
  for(let i=0;i<9;i++)m.tube([s*.09,.47+i*.028,-.27],[s*.19,.47+i*.028,-.27],.012,.012,steel,6);
  m.tube([s*.16,.72,-.25],[s*.15,.88,.05],.028,.028,steel,8);m.tube([s*.15,.88,.05],[s*.13,.84,.55],.02,.02,steel,8);
  m.ball([s*.17,.55,.02],[.04,.12,.12],black,16,8);m.tube([s*.18,.55,.02],[s*.215,.55,.02],.055,.055,metal,16);
  for(let z of [-.83,.78]){m.ring([s*.075,.38,z],.15,.012,metal,28,4);m.tube([s*.06,.38,z],[s*.13,.38,z],.045,.045,steel,12)}
  m.box([s*.09,.5,-.8],[.04,.11,.07],kind===1000?gold:main)}
 for(let i=0;i<4;i++){const x=-.12+i*.08;if(kind!==230||i===1)limb(m,[[x,.66,-.32,.022],[x,.46,-.42,.022],[x*.6,.33,-.2,.022],[.15,.36,.1,.022]],steel,8)}
 m.box([0,.68,-.45],[.28,.22,.025],black);for(let i=0;i<7;i++)m.box([0,.59+i*.03,-.466],[.27,.005,.006],steel);
 for(let y of [.33,.45])m.tube([-.085,y,.12],[-.085,y===.45?.46:.31,.78],.009,.009,steel,6);
 limb(m,[[0,.62,-1.03,.05,.015],[0,.7,-.84,.095,.02],[0,.66,-.62,.07,.015]],kind===230?main:black,12);
}
/* Extra bikes: sport, dirt and street */
function panel(m,pts,x,w,col){for(const s of [-1,1]){const o=s*(x+w),q=pts.map(([z,y])=>[o,y,z]),r=pts.map(([z,y])=>[s*x,y,z]);
 for(let i=1;i<q.length-1;i++){m.tri(q[0],q[i],q[i+1],col);m.tri(r[0],r[i],r[i+1],col)}for(let i=0;i<q.length;i++){const j=(i+1)%q.length;m.quad(q[i],q[j],r[j],r[i],col)}}}
function superFairing(m,main,second,black){const white=matColor(color('#e8eaed'),1),glass=matColor(color('#31505f'),5);
 limb(m,[[0,.98,-1.02,.035,.035],[0,1,-.9,.15,.13],[0,1.03,-.72,.22,.17],[0,.98,-.5,.2,.14]],main,18);
 limb(m,[[0,1.13,-.84,.11,.015],[0,1.27,-.69,.1,.015],[0,1.34,-.54,.05,.01]],glass,12);
 panel(m,[[-.98,.99],[-.62,1.1],[-.22,.98],[-.12,.78],[-.5,.66],[-.85,.8]],.19,.035,main);
 panel(m,[[-.86,.8],[-.5,.66],[-.12,.78],[.08,.5],[-.06,.3],[-.48,.34]],.18,.03,white);
 panel(m,[[-.74,.72],[-.46,.64],[-.08,.68],[-.2,.56]],.215,.008,second);
 panel(m,[[-.48,.34],[-.06,.3],[.16,.33],[.1,.23],[-.34,.23]],.12,.04,black);
 limb(m,[[0,.94,-.48,.15,.08],[0,1.04,-.3,.21,.14],[0,1,-.08,.16,.11],[0,.9,.08,.1,.05]],main,18);
 limb(m,[[0,.86,.08,.12,.045],[0,.88,.33,.11,.04]],black,12);
 panel(m,[[.28,.86],[.52,.99],[1.06,1.14],[.86,.99],[.5,.82]],.02,.075,main);
 panel(m,[[.62,1.01],[.9,1.09],[.8,.99]],.096,.006,second);
 panel(m,[[1,1.08],[1.14,.82],[1.1,.8],[.94,1.05]],0,.018,black);
 limb(m,[[0,.62,-.96,.075,.02],[0,.74,-.83,.09,.025],[0,.72,-.66,.075,.02]],main,12);
}
function extraBike(kind){
 const m=new Mesh(),paint=h=>matColor(color(h),1),black=color('#131416'),metal=matColor(color('#a9adaf'),2),
  [main,second]=kind===1000?[paint('#c8161d'),paint('#1747b5')]:kind===230?[paint('#44b02a'),paint('#161a17')]:[paint('#e9ebee'),paint('#15161a')],dirt=kind===230,sport=kind===1000;
 if(kind===1000)superFairing(m,main,second,black);
 for(let s of [-1,1]){m.tube([s*.1,.38,-.83],[s*.12,1.05,-.48],.035,.035,metal,10);m.tube([s*.12,.38,.78],[s*.13,.55,.12],.04,.04,black,8);
  m.tube([s*.08,1.1,-.46],[s*.48,1.16,-.4],.022,.022,black,8);m.tube([s*.13,.47,.1],[s*.31,.47,.1],.025,.025,metal,8);
  m.tube([s*.2,1.14,-.47],[s*.33,1.3,-.52],.012,.012,black,6);m.ball([s*.34,1.31,-.52],[.065,.035,.02],black,8,4)}
 limb(m,[[0,.62,-.3,.13,.17],[0,.58,0,.16,.2],[0,.6,.25,.11,.13]],metal,12);
 if(!sport){limb(m,[[0,.93,-.46,.11,.08],[0,.98,-.27,dirt?.13:.2,dirt?.11:.16],[0,.9,-.02,.13,.11],[0,.86,.08,.09,.06]],main,18);
 limb(m,[[0,.86,.03,.12,.05],[0,.88,.35,.11,.045],[0,dirt?.9:1,.62,.07,.035]],black,12);
 limb(m,[[0,.8,.4,.1,.08],[0,dirt?.86:.94,.7,.09,.07],[0,dirt?.9:1.03,.92,.025,.025]],main,12);
 m.tube([.17,.5,.15],[.21,sport?.72:.58,.8],.055,.085,metal,12);
 if(dirt){limb(m,[[0,.78,-1.15,.07,.012],[0,.87,-.82,.11,.02],[0,.92,-.6,.08,.02]],main,8);limb(m,[[0,1.18,-.55,.11,.03],[0,.98,-.58,.1,.04]],second,10)}
 else{limb(m,[[0,.75,-.86,.12,.04],[0,.79,-.65,.1,.04]],second,10);limb(m,[[0,.82,-.4,.22,.08],[0,.7,-.2,.17,.06]],second,12)}}
 m.ball([0,1.02,sport?-.9:-.62],[.09,.06,.04],matColor(color('#fff0c0'),6),10,6);
 m.box([0,.8,.93],[.08,.06,.04],color('#d51c1c'));
 details(m,kind,main,metal,black);
 return upload(m);
}
const EXTRA={1000:'Vayu 1000 RR',230:'Kestrel 230',250:'Koel 250'},bikeName=n=>EXTRA[n]||'Himalayan '+n;
for(const k of [1000,230,250]){const m=extraBike(k);bikes[k]=[m,m];
 const b=document.createElement('button');b.className='bike';b.dataset.bike=k;b.innerHTML='<b>'+EXTRA[k]+'</b><small>'+{1000:'Sport · red and blue',230:'Dirt · green',250:'Street · white and black'}[k]+'</small>';b.onclick=()=>selectBike(k);document.querySelector('.bikes').append(b)}
changeBike=function(){const all=[450,410,1000,230,250];selectBike(all[(all.indexOf(bike)+1)%5]);toast(bikeName(bike)+' selected')};$('changebike').onclick=changeBike;

/* Riding gear menu */
const GEAR={jacket:['Jacket',{Black:'#17181b',Red:'#9e1f24',Blue:'#1c4b94','Olive':'#4d5a2c'}],helmet:['Helmet colour',{Red:'#a92f27',White:'#e8e8e4',Yellow:'#e0b122',Black:'#1a1c20'}],pants:['Pants',{Denim:'#1f2b44',Black:'#141416',Khaki:'#86714a',Grey:'#55595e'}],moto:['Helmet type',{'Full face':0,Motocross:1}]};
const outfit={},menu=document.createElement('div');
for(const [key,[label,opts]] of Object.entries(GEAR)){const row=document.createElement('label');row.className='startpoint';row.style.marginBottom='5px';row.textContent=label;const sel=document.createElement('select');
 for(const n in opts)sel.add(new Option(n));sel.onchange=()=>{outfit[key]=opts[sel.value];riders[0]=riderMesh(0,outfit);lastShadowTime=-1000};row.append(sel);menu.append(row)}
$('start').before(menu);$('intro').style.maxHeight='92vh';$('intro').style.overflowY='auto';

/* Mud and snowfall */
const fx=document.createElement('canvas');fx.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none';canvas.after(fx);
const fg=fx.getContext('2d'),flakes=Array.from({length:420},()=>[Math.random(),Math.random(),Math.random()]),clods=[];
const mudAt=v=>location.hash==='#umling'&&noise(v/45,21)>.62;
const blob=upload((()=>{const m=new Mesh();m.ball([0,0,0],[1,1,1],color('#4a321f'),12,4);return m})());
const ball=(p,x,y,z)=>draw(blob,[x,0,0,0,0,y,0,0,0,0,z,0,...p,1]);
let storm=0,clock=0,prevT=performance.now();
const beforeMud=drawTraffic;
drawTraffic=function(v,cast){beforeMud(v,cast);if(cast)return;
 for(let s=Math.floor(v/4)*4-20;s<v+90;s+=4)if(s>0&&s<END&&mudAt(s))for(let k=0;k<9;k++)ball([center(s+k)+(hash(s,k)*6-3)*roadScale(s),base(s+k)+.2,-s-k],.12+hash(k,s)*.45,.012,.2+hash(s,k+9)*.7);
 const now=performance.now(),dt=Math.min(.05,(now-prevT)/1000);prevT=now;
 const muddy=playing&&!wreck&&speed>3&&(mudAt(d)||Math.abs(off)>4.3);
 if(muddy){const f=[Math.sin(heading),0,-Math.cos(heading)],x=center(d)+off*roadScale(d),y=base(d)+.35;
  for(let i=0;i<6&&clods.length<180;i++)clods.push({p:[x-f[0]*.85+(Math.random()-.5)*.35,y,-d-f[2]*.85],v:[-f[0]*speed*.12+(Math.random()-.5)*3,1+Math.random()*Math.min(4,speed*.2),-f[2]*speed*.12+(Math.random()-.5)*3],t:.8,r:.02+Math.random()*.045})}
 for(let i=clods.length-1;i>=0;i--){const c=clods[i];c.t-=dt;c.v[1]-=9.8*dt;c.p=add(c.p,mul(c.v,dt));if(c.t<0)clods.splice(i,1);else ball(c.p,c.r,c.r,c.r)}
};
const beforeSnow=hud;
hud=function(){beforeSnow();clock+=1/60;
 const alt=routeInfo(d)[1],height=smooth((alt-3600)/1200);
 storm=mix(storm,height*(.65+.35*Math.sin(clock/20)),.02);
 const w=fx.width=innerWidth,h=fx.height=innerHeight;if(!started||storm<.03)return;
 fg.fillStyle=`rgba(${timeNow===3?'70,80,100':'214,222,230'},${storm*.9})`;fg.fillRect(0,0,w,h);
 const clear=Math.min(.8,(fogLamps?.55:0)+(highBeam?.35:0));
 if(clear){fg.globalCompositeOperation='destination-out';fg.save();fg.translate(w/2,h*.72);fg.scale(1.6,1);
  const g=fg.createRadialGradient(0,0,h*.05,0,0,h*.4);g.addColorStop(0,`rgba(0,0,0,${clear})`);g.addColorStop(1,'rgba(0,0,0,0)');fg.fillStyle=g;fg.fillRect(-w,-h,2*w,2*h);fg.restore();fg.globalCompositeOperation='source-over'}
 fg.fillStyle='rgba(255,255,255,.85)';
 for(const [a,b,c] of flakes.slice(0,storm*420|0)){const y=(b*h+clock*(90+c*200+speed*8))%h,x=(a*w+Math.sin(clock+c*9)*30+w)%w;fg.beginPath();fg.arc(x,y,1+c*2.5,0,7);fg.fill()}
};

/* Bike type for friends: tucked into the 5th decimal of lean, which both servers relay unchanged */
const CODES=[450,410,1000,230,250],peerBike=(b,lean)=>CODES[Math.round((lean-Math.round(lean*1000)/1000)*1e5)-1]||b;
const plainApi=api;
api=(path,data)=>plainApi(path,path==='/api/state'?{...data,lean:Math.round(data.lean*1000)/1000+(CODES.indexOf(data.bike)+1)*1e-5}:data);
const beforeType=rider,beforeTypeCast=castBike;
rider=function(v,l,head,bank,b,variant,spin){beforeType(v,l,head,bank,variant===1?peerBike(b,bank):b,variant,spin)};
castBike=function(cast,v,l,head,bank,b,variant,spin){beforeTypeCast(cast,v,l,head,bank,variant===1?peerBike(b,bank):b,variant,spin)};
const beforeRev=hud;
hud=function(){beforeRev();$('rpmvalue').textContent=(Math.round(rpm*VOICES[bike].rev/10)*10).toLocaleString()+' RPM'};

/* Railings, slow motion, day/night cycle and motion blur */
const railAt=v=>v>1700;
const beforeRail=update;let slow=0;
update=function(dt){
 if(wreck){slow+=dt;return beforeRail(slow<2.2?dt*.28:dt)}
 slow=0;const was=off;beforeRail(dt);
 if(!wreck&&railAt(d)&&Math.abs(off)>5.6&&Math.abs(was)<=5.9){
  const side=Math.sign(off),into=side*Math.sin(wrapAngle(heading-roadHeading(d)));off=side*5.6;
  if(into>.32&&speed>8)return startCrash(Math.max(12,speed*into*2.2));
  heading=roadHeading(d)-side*.025;lean*=.5;speed*=1-Math.max(0,into)*.5;
 }
};
const smoothMix=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t));
let mode='Day',cycleT=12,lightStamp=0;
function applyLight(sun,grade,night){SUN_DIR.splice(0,3,...unit(sun));for(const p of [detailedScene,atmosphere]){gl.useProgram(p);gl.uniform3fv(gl.getUniformLocation(p,'uGrade'),grade);gl.uniform1f(gl.getUniformLocation(p,'uNight'),night)}timeNow=night>.5?3:1}
const timeRow=document.createElement('label');timeRow.className='startpoint';timeRow.textContent='Time';const timeSel=document.createElement('select');
for(const n of ['Day','Night','Day and night cycle'])timeSel.add(new Option(n));
timeSel.onchange=()=>{mode=timeSel.value;setTime(mode==='Night'?3:1)};timeRow.append(timeSel);$('start').before(timeRow);
const blur=document.createElement('div'),edge='radial-gradient(ellipse at 50% 60%,transparent 35%,#000 78%)';
blur.style.cssText='position:fixed;inset:0;pointer-events:none;-webkit-mask-image:'+edge+';mask-image:'+edge;canvas.after(blur);
const beforeSky=hud;
hud=function(){beforeSky();
 const px=playing&&!wreck?smooth((speed-22)/45)*4:0;blur.style.backdropFilter=blur.style.webkitBackdropFilter=px>.3?`blur(${px.toFixed(1)}px)`:'none';
 if(mode!=='Day and night cycle'||!playing)return;
 const now=performance.now();if(now-lightStamp<200)return;cycleT=(cycleT+Math.min(.4,(now-lightStamp)/1000))%160;lightStamp=now;
 const order=[0,1,1,2,3,3],p=cycleT/160*6,i=p|0,a=TIMES[order[i]],b=TIMES[order[(i+1)%6]],t=smooth(p-i);
 applyLight(smoothMix(a[1],b[1],t),smoothMix(a[2],b[2],t),mix(a[3],b[3],t));
};

/* Solid vehicles (moving and parked) */
let grace=0;
const beforeSolid=update;
update=function(dt){
 if(wreck||!playing||$('room').open||mapOpen){if(wreck)grace=3;return beforeSolid(dt)}
 grace=Math.max(0,grace-dt);
 const cars=trafficActors.map(a=>({d:a.d,off:a.dir===1?-1.85:1.85,v:a.dir*70/3.6}));
 if(location.hash!=='#umling')for(let s=0;s<1600;s+=SEG)for(let p=s+40;p<s+SEG;p+=65)cars.push({d:p,off:-10.4,v:0});
 for(const c of cars){if(Math.abs(c.d-d)>2.4||Math.abs(c.off-off)>1.25)continue;
  const hit=Math.abs(speed*Math.cos(wrapAngle(heading-roadHeading(d)))-c.v);
  if(grace<=0&&hit>5)return startCrash(Math.max(12,hit));
  if(c.d>d)speed=Math.min(speed,Math.max(0,c.v));
 }
 beforeSolid(dt);
};

/* Motion blur and road dust, drawn over the finished 3D frame */
blur.remove();
const post=document.createElement('canvas');post.style.cssText=fx.style.cssText;canvas.after(post);const pg=post.getContext('2d'),puffs=[];
const beforeSpray=renderRoadSpray;let cameraVP=null;
renderRoadSpray=function(dt,q){beforeSpray(dt,q);cameraVP=q.vp;
 const dirt=location.hash==='#umling'||Math.abs(q.off)>4.3;
 if(q.active&&!wreck&&q.speed>4&&puffs.length<140){const f=[Math.sin(q.heading),-Math.cos(q.heading)];
  for(let i=0;i<(dirt?4:2);i++)puffs.push({p:[q.x-f[0]*.9+(Math.random()-.5)*.5,q.y+.12,q.z-f[1]*.9+(Math.random()-.5)*.5],age:0,a:dirt?.75:.35})}
 for(let i=puffs.length-1;i>=0;i--){const u=puffs[i];u.age+=dt;u.p[1]+=dt*.35;if(u.age>1.1)puffs.splice(i,1)}
};
const beforeNav=drawNavigation;
drawNavigation=function(t){beforeNav(t);
 const w=post.width=canvas.width>>1,h=post.height=canvas.height>>1,k=playing&&!wreck?smooth((speed-12)/30):0;
 if(k>.02){for(let i=1;i<=5;i++){const z=1+i*.014*k;pg.globalAlpha=.34;pg.drawImage(canvas,w*(1-z)/2,h*(.55-.55*z),w*z,h*z)}
  pg.globalAlpha=1;pg.globalCompositeOperation='destination-out';const g=pg.createRadialGradient(w/2,h*.6,h*.2,w/2,h*.6,h*.75);g.addColorStop(0,'#000');g.addColorStop(1,'rgba(0,0,0,0)');pg.fillStyle=g;pg.fillRect(0,0,w,h);pg.globalCompositeOperation='source-over'}
 if(cameraVP&&cam!==2)for(const u of puffs){const m=cameraVP,[x,y,z]=u.p,c=m[3]*x+m[7]*y+m[11]*z+m[15];if(c<.5)continue;
  const sx=((m[0]*x+m[4]*y+m[8]*z+m[12])/c+1)*w/2,sy=(1-(m[1]*x+m[5]*y+m[9]*z+m[13])/c)*h/2,r=Math.min(h*.12,(.18+u.age*.7)*h/c);
  const g=pg.createRadialGradient(sx,sy,0,sx,sy,r);g.addColorStop(0,`rgba(188,156,112,${u.a*(1-u.age/1.1)})`);g.addColorStop(1,'rgba(188,156,112,0)');pg.fillStyle=g;pg.fillRect(sx-r,sy-r,2*r,2*r)}
};

/* Lamp and map buttons for touch screens */
for(const [label,title,act] of [['H','High beam',()=>{highBeam=!highBeam}],['F','Fog lamps',()=>{fogLamps=!fogLamps}],['T','Time of day',()=>{setTime(timeNow+1)}]]){
 const b=document.createElement('button');b.textContent=label;b.title=title;b.onclick=()=>{act();toast(title)};$('controls').append(b)}
$('controls').querySelectorAll('button').forEach(b=>b.setAttribute('aria-label',b.title));
