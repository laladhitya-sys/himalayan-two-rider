'use strict';
const I=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
const locs=[
 [0,'Delhi',216],[160,'North Delhi',235],[420,'Chandigarh',321],[730,'Bilaspur',673],
 [1050,'Manali',2050],[1300,'Keylong',3080],[1600,'Jispa',3200],[1900,'Sarchu',4290],
 [2150,'Tanglang La',5328],[2400,'Leh, Ladakh',3500]
].map(([distance,name,altitude])=>[distance*10,name,altitude]);
let bike=450,d=0,off=0,speed=0,steer=0,heading=roadHeading(0),lean=0,rpm=1350,gear=1,shiftTime=0,yawRate=0,wheelAngle=0,limiter=false,cutPhase=0,playing=false,started=false,cam=0,keys={},last=0,room=null,token=null,stream=null,peers=new Map(),paused=false;
let toastTimer;
let previousGas=false,flameAge=10,signal=0,highBeam=false;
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
 if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();
 keys[e.key.toLowerCase()]=true;if(e.repeat)return;
 if(e.key.toLowerCase()==='c')camera();if(e.key.toLowerCase()==='r')reset();if(e.key.toLowerCase()==='b')changeBike();if(e.key.toLowerCase()==='m')toggleSound();
 if(e.key.toLowerCase()==='e')changeGear(1);if(e.key.toLowerCase()==='q')changeGear(-1);if(e.key==='Escape')pause();
 if(e.key.toLowerCase()==='z')signal=signal===-1?0:-1;
 if(e.key.toLowerCase()==='x')signal=signal===1?0:1;
 if(e.key.toLowerCase()==='h'){highBeam=!highBeam;toast(highBeam?'High beam on':'High beam off')}
});
window.addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false});
window.addEventListener('blur',()=>{keys={}});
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
 texel:'uShadowTexel',shadowMap:'uShadowMap',decal:'uDecal',cockpit:'uCockpit'}).map(([k,n])=>[k,loc(detailedScene,n)]));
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
 if(playing&&!$('room').open&&previousGas&&!gas&&rpm>3500&&(speed>2||gear===0)){
  flameAge=0;playBackfire(rpm);
 }
 previousGas=playing&&!$('room').open&&gas;
 if(playing&&!$('room').open){
  let s={d,off,speed,steer,heading,lean,rpm,gear,shiftTime,yawRate,wheelAngle,limiter,cutPhase};
  let crash=rideStep(s,{gas,brake,left:keys.a||keys.arrowleft,right:keys.d||keys.arrowright},dt,bike);
  ({d,off,speed,steer,heading,lean,rpm,gear,shiftTime,yawRate,wheelAngle,limiter,cutPhase}=s);
  if(crash)toast('Off-road impact. Press W to continue.');
  if(d>=END){speed=0;playing=false;toast('You reached Leh, Ladakh! Press Reset to ride again.')}
 }else{steer=mix(steer,0,Math.min(1,dt*5));lean=mix(lean,0,Math.min(1,dt*4))}
 audioUpdate({speed,rpm,shiftTime,gear,limiter,cc:bike},playing&&!$('room').open,gas&&!brake);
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
 let look=heading+lean*.09,fx=Math.sin(look),fz=-Math.cos(look),rx=Math.cos(heading),rz=Math.sin(heading);
 cameraSpeed=mix(cameraSpeed,speed,1-Math.exp(-dt*3));
 let lag=clamp((speed-cameraSpeed)*.075,-.3,.9);
 if(cam===0){let distance=5.3+lag;eye=[x-Math.sin(heading)*distance+rx*1.1,y+2.05,z+Math.cos(heading)*distance+rz*1.1];target=[x+fx*3.5,y+1.04,z+fz*3.5]}
 else if(cam===1){eye=[x-Math.sin(heading)*7.3+rx*2.5,y+3.4,z+Math.cos(heading)*7.3+rz*2.5];target=[x+fx*4,y+.8,z+fz*4]}
 else if(cam===2){eye=[x+rx*lean*.13,y+1.54-Math.abs(lean)*.06,z+rz*lean*.13];target=[x+fx*15,base(Math.min(END,d+15))+1.6,z+fz*15]}
 else{eye=[x+rx*3.35+fx*.65,y+1.45,z+rz*3.35+fz*.65];target=[x,y+.92,z]}
 let vibration=playing?clamp(speed/39,0,1):0;
 eye[1]+=vibration*(.006*Math.sin(t*.037)+.003*Math.sin(t*.071));
 eye[0]+=vibration*.003*Math.sin(t*.043);
 let bank=lean*(cam===2?.78:cam===1?.22:.42);
 let viewMat=bankView(eye,target,bank);
 let speedEffect=playing&&!$('room').open?smooth((speed-6)/31):0;
 let fov=65+speedEffect*9;
 if(!sunShadow||t-lastShadowTime>(coarse?65:34)||Math.hypot(x-lastShadowPos[0],z-lastShadowPos[2])>1){
  renderSunShadow([x,y+.5,z],cast=>{
   for(let ch of chunks)if(ch.start<d+100&&ch.start+320>d-100){cast(ch.props);cast(ch.moving)}
   castBike(cast,d,off,heading,lean,bike,0,wheelAngle);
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
 bindSunLighting(su,lamp,lampDir,tankTexture);gl.uniform1f(su.cockpit,0);
 for(let ch of chunks){if(ch.start>d+1400||ch.start+320<d-180)continue;draw(ch.terrain,I,1);draw(ch.road,I,2);draw(ch.props);draw(ch.moving,I,4);draw(ch.water,I,5)}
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
 renderSpeedEffects(dt,speed,d,fov,speedEffect,playing&&!$('room').open);
 renderRoadSpray(dt,{x,y,z,heading,lean,speed,off,braking:!!(keys.s||keys.arrowdown||keys[' ']),
  active:playing&&!$('room').open,cam,eye,vp,bikeMat,height:innerHeight,width:innerWidth});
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

