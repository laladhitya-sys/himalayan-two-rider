/* Perspective air and snow particles moving past the rider. */
const speedCanvas=document.getElementById('speedfx'),speedInk=speedCanvas.getContext('2d');
let airParticles=[],snowParticles=[],gritParticles=[],fxSeed=93817;
function fxRandom(){fxSeed=(Math.imul(fxSeed,1664525)+1013904223)>>>0;return fxSeed/4294967296}
function spawnParticle(snow,fov,aspect,initial){
 let z=initial?1+fxRandom()*48:38+fxRandom()*16;
 let spread=Math.tan(fov*Math.PI/360)*z;
 return {x:(fxRandom()*2-1)*spread*aspect*1.18,y:(fxRandom()*2-1)*spread*1.18,z,
  size:snow?.008+fxRandom()*.028:.4+fxRandom()*.6,
  drift:fxRandom()*2-1,rate:.8+fxRandom()*.65};
}
function renderSpeedEffects(dt,speed,d,fov,strength,active){
 let width=innerWidth,height=innerHeight,ratio=Math.min(devicePixelRatio||1,1.5);
 if(speedCanvas.width!==Math.round(width*ratio)||speedCanvas.height!==Math.round(height*ratio)){
  speedCanvas.width=Math.round(width*ratio);speedCanvas.height=Math.round(height*ratio);
 }
 let ctx=speedInk;ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,width,height);
 if(!active)return;
 let aspect=width/height,focal=height/(2*Math.tan(fov*Math.PI/360));
 let snow=smooth((routeD(d)-950)/650),wind=smooth((speed-9)/26);
 if(speed<2&&snow<=0)return;
 if(!airParticles.length)airParticles=Array.from({length:85},()=>spawnParticle(false,fov,aspect,true));
 if(!snowParticles.length)snowParticles=Array.from({length:210},()=>spawnParticle(true,fov,aspect,true));
 function project(p,z){return [width*.5+p.x*focal/z,height*.5-p.y*focal/z]}
 function advance(p,isSnow){
  let velocity=speed*p.rate*(isSnow?1.15:1.55);
  p.z-=velocity*dt;
  if(isSnow){p.x+=dt*(.55+p.drift*.65);p.y-=dt*(.25+Math.abs(p.drift)*.4)}
  let xy=project(p,Math.max(.4,p.z));
  if(p.z<.85||xy[0]<-90||xy[0]>width+90||xy[1]<-90||xy[1]>height+90){
   return spawnParticle(isSnow,fov,aspect,false);
  }
  return p;
 }
 if(wind>0){
  ctx.lineCap='round';
  for(let i=0;i<airParticles.length;i++){
   let p=airParticles[i]=advance(airParticles[i],false),a=project(p,p.z);
   let radial=Math.hypot((a[0]-width*.5)/width,(a[1]-height*.5)/height);
   if(radial<.16)continue;
   let tail=project(p,p.z+speed*p.rate*(.035+.05*wind));
   ctx.strokeStyle='rgba(219,235,239,'+(wind*strength*Math.min(.29,radial*.38)*p.size)+')';
   ctx.lineWidth=.65+wind*.75*p.size;ctx.beginPath();ctx.moveTo(tail[0],tail[1]);ctx.lineTo(a[0],a[1]);ctx.stroke();
  }
 }
 // Fine road grit streams past the lower part of the camera at highway speed.
 let grit=smooth((speed-22)/15);
 if(grit>0){
  function gritSpawn(initial){
   let z=initial?1.5+fxRandom()*38:30+fxRandom()*16;
   let span=Math.tan(fov*Math.PI/360)*z*aspect;
   return {x:(fxRandom()*2-1)*span*1.12,y:-.3-fxRandom()*2.3,z,
    size:.007+fxRandom()*.020,rate:.85+fxRandom()*.55};
  }
  if(!gritParticles.length)gritParticles=Array.from({length:145},()=>gritSpawn(true));
  for(let i=0;i<Math.floor(145*grit);i++){
   let p=gritParticles[i];p.z-=speed*p.rate*dt*1.7;
   if(p.z<.8){gritParticles[i]=gritSpawn(false);continue}
   let a=project(p,p.z),tail=project(p,p.z+speed*p.rate*.009);
   if(a[0]<0||a[0]>width||a[1]<0||a[1]>height){gritParticles[i]=gritSpawn(false);continue}
   ctx.strokeStyle='rgba(218,202,170,'+(.18+grit*.29)+')';
   ctx.lineWidth=clamp(p.size*focal/p.z,.65,2.6);
   ctx.beginPath();ctx.moveTo(tail[0],tail[1]);ctx.lineTo(a[0]+.15,a[1]+.15);ctx.stroke();
  }
 }
 if(snow>0){
  let count=Math.floor(snow*snowParticles.length);
  for(let i=0;i<count;i++){
   let p=snowParticles[i]=advance(snowParticles[i],true),a=project(p,p.z);
   let radius=clamp(p.size*focal/p.z,.65,8);
   let tail=project(p,p.z+speed*p.rate*.018);
   ctx.lineWidth=radius*1.1;ctx.strokeStyle='rgba(225,240,248,'+(.28+strength*.38)+')';
   ctx.beginPath();ctx.moveTo(tail[0],tail[1]);ctx.lineTo(a[0]+.1,a[1]);ctx.stroke();
   ctx.fillStyle='rgba(244,250,255,'+(.55+strength*.35)+')';ctx.beginPath();ctx.arc(a[0],a[1],radius*.55,0,Math.PI*2);ctx.fill();
  }
 }
}

/* Small, bounded world-space spray and light sprites. No simulation state is changed. */
let spray=[],sprayCarry=0,fxSprites=null;
function makeFxSprites(){
 function sprite(inner,middle){
  let c=document.createElement('canvas');c.width=c.height=64;
  let g=c.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,31);
  r.addColorStop(0,inner);r.addColorStop(.34,middle);r.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=r;g.fillRect(0,0,64,64);return c;
 }
 return {dust:sprite('rgba(181,165,137,.62)','rgba(157,141,119,.28)'),
  smoke:sprite('rgba(189,188,178,.50)','rgba(164,166,160,.21)'),
  head:sprite('rgba(255,240,198,.85)','rgba(255,211,138,.26)'),
  brake:sprite('rgba(255,74,35,.90)','rgba(255,41,17,.25)')};
}
function renderRoadSpray(dt,s){
 if(!fxSprites)fxSprites=makeFxSprites();
 let ctx=speedInk;
 function projectWorld(p){
  let m=s.vp,x=p[0],y=p[1],z=p[2];
  let w=m[3]*x+m[7]*y+m[11]*z+m[15];
  if(w<.16)return null;
  let nx=(m[0]*x+m[4]*y+m[8]*z+m[12])/w,ny=(m[1]*x+m[5]*y+m[9]*z+m[13])/w;
  return [(nx*.5+.5)*s.width,(-ny*.5+.5)*s.height,w];
 }
 function stamp(img,p,r,alpha,additive){
  let q=projectWorld(p);if(!q)return;
  let size=clamp(r*s.height/q[2],1,130);
  if(q[0]<-size||q[0]>s.width+size||q[1]<-size||q[1]>s.height+size)return;
  ctx.globalAlpha=alpha;ctx.globalCompositeOperation=additive?'lighter':'source-over';
  ctx.drawImage(img,q[0]-size/2,q[1]-size/2,size,size);
 }
 let fx=Math.sin(s.heading),fz=-Math.cos(s.heading);
 if(s.active&&s.speed>3){
  let dirt=Math.abs(s.off)>4.35;
  let intensity=dirt?clamp(s.speed/16,0,1):s.braking?clamp((s.speed-9)/24,0,1):0;
  if(intensity>0){
   sprayCarry+=dt*intensity*(dirt?65:32);
   while(sprayCarry>=1&&spray.length<110){
    sprayCarry--;
    let r=fxRandom(),side=(fxRandom()-.5)*.42,back=.7+fxRandom()*.2;
    spray.push({p:[s.x-fx*back+side*Math.cos(s.heading),s.y+.035,s.z-fz*back+side*Math.sin(s.heading)],
     v:[-fx*s.speed*(.12+r*.22)+(fxRandom()-.5)*1.1,.5+fxRandom()*1.1,
        -fz*s.speed*(.12+r*.22)+(fxRandom()-.5)*1.1],
     age:0,life:.48+fxRandom()*.55,size:.12+fxRandom()*.15,dirt});
   }
   sprayCarry=Math.min(sprayCarry,1);
  }else sprayCarry=0;
 }
 if(!s.active){spray=[];sprayCarry=0}
 for(let i=spray.length-1;i>=0;i--){
  let p=spray[i];p.age+=dt;
  if(p.age>=p.life){spray.splice(i,1);continue}
  for(let k=0;k<3;k++){p.p[k]+=p.v[k]*dt;p.v[k]*=Math.exp(-dt*1.4)}
  p.v[1]+=.15*dt;
  let age=p.age/p.life;
  stamp(p.dirt?fxSprites.dust:fxSprites.smoke,p.p,p.size*(1+age*4),.30*Math.sin(Math.PI*age),false);
 }
 if(s.cam!==2){
  for(let [p,dir,img,r,alpha] of [
   [[0,1.03,-.75],[-s.bikeMat[8],-s.bikeMat[9],-s.bikeMat[10]],fxSprites.head,.16,.55],
   [[0,.88,.94],[s.bikeMat[8],s.bikeMat[9],s.bikeMat[10]],fxSprites.brake,s.braking?.24:.12,s.braking?.8:.28]
  ]){
   let pos=transformPoint(s.bikeMat,p),facing=dot(unit(sub(s.eye,pos)),dir);
   if(facing>0)stamp(img,pos,r,alpha*clamp(facing*2,0,1),true);
  }
  if(s.fogLamps)for(let x of [-.30,.30]){
   let pos=transformPoint(s.bikeMat,[x,.88,-.65]),dir=[-s.bikeMat[8],-s.bikeMat[9],-s.bikeMat[10]];
   let facing=dot(unit(sub(s.eye,pos)),dir);
   if(facing>0)stamp(fxSprites.head,pos,.12,.75*clamp(facing*2,0,1),true);
  }
 }
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
}
