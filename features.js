/* Landmarks, moving traffic, birds and the navigation maps. */
function roadPoint(d,offset=0,height=0){
 return [center(d)+offset*roadScale(d),base(d)+height,-d];
}
function addLandmarks(m,water,start,landform){
 const concrete=color('#777b75'),iron=matColor(color('#89918c'),2),
       stone=color('#83796a'),darkStone=color('#514c43'),lamp=matColor(color('#ffe0a1'),6);
 for(let at of bridgeSites){
  if(at<start||at>=start+320)continue;
  // A river runs across the road beneath each raised bridge.
  for(let d=at-24;d<at+24;d+=3){
   for(let x=-100;x<100;x+=8){
    let pt=(v,off)=>roadPoint(v,off,-1.65+.035*Math.sin(off*2+v));
    water.quad(pt(d,x),pt(d,x+8),pt(d+3,x+8),pt(d+3,x),color('#56888c'));
   }
  }
  for(let side of [-1,1]){
   for(let d=at-22;d<at+22;d+=4){
    let a=roadPoint(d,side*4.55,.14),b=roadPoint(d+4,side*4.55,.14);
    m.tube(add(a,[0,1.05,0]),add(b,[0,1.05,0]),.055,.055,iron,7);
    m.tube(add(a,[0,.63,0]),add(b,[0,.63,0]),.045,.045,iron,6);
    m.tube(a,add(a,[0,1.1,0]),.063,.055,iron,7);
    m.tube(add(a,[0,-.48,0]),add(b,[0,-.48,0]),.16,.16,concrete,7);
   }
   for(let d of [at-14,at+14]){
    let p=roadPoint(d,side*3.5,-2.7);
    m.box(p,[1.05,5.1,1.15],concrete);
   }
  }
  for(let d of [at-21,at+21]){
   m.tube(roadPoint(d,-4.2,.24),roadPoint(d,4.2,.24),.025,.025,darkStone,5);
  }
 }
 for(let at of tunnelSites){
  let end=at+tunnelLength;
  if(end<start||at>=start+320)continue;
  const segments=48,faceDepth=32;
  // The outer slopes meet the existing terrain at both sides of the ridge.
  function outer(d,a){
   let t=clamp((d-at)/tunnelLength,0,1),bulge=Math.pow(Math.sin(Math.PI*t),.75);
   let width=57+22*bulge+7*Math.sin(d*.041)+4*Math.cos(d*.067);
   let u=Math.cos(a),x=center(d)+(u*width+13*Math.sin(a)*Math.sin(d*.033))*roadScale(d);
   let crag=1-Math.abs(2*noise(x/17+4,d/24)-1);
   let spur=1-Math.abs(2*noise(x/39,d/45+9)-1);
   let h=(19+43*bulge)*(.66+.24*crag+.20*spur);
   return [x,ground(x,d)+Math.pow(Math.max(0,Math.sin(a)),1.20)*h,-d];
  }
  function bore(d,a){
   let rough=1+.035*Math.sin(a*9+d*.19)+.025*Math.cos(a*15-d*.23);
   return roadPoint(d,Math.cos(a)*6.05*rough,Math.sin(a)*5.85*rough-.48);
  }
  function patch(mesh,points,normals,cols){
   mesh.tri(points[0],points[1],points[2],[cols[0],cols[1],cols[2]],[normals[0],normals[1],normals[2]]);
   mesh.tri(points[0],points[2],points[3],[cols[0],cols[2],cols[3]],[normals[0],normals[2],normals[3]]);
  }
  function outerNormal(d,a){
   let along=sub(outer(d+.2,a),outer(d-.2,a));
   let across=sub(outer(d,Math.min(Math.PI,a+.003)),outer(d,Math.max(0,a-.003)));
   return unit(cross(along,across));
  }
  for(let d=Math.max(at,start);d<Math.min(end,start+320);d+=4){
   let e=Math.min(d+4,end,start+320);
   for(let i=0;i<segments;i++){
    let a=i*Math.PI/segments,b=(i+1)*Math.PI/segments;
    // Reserve the ends for the sloping, recessed entrance faces.
    let od=Math.max(d,at+faceDepth),oe=Math.min(e,end-faceDepth);
    if(oe>od){
     let pairs=[[od,a],[oe,a],[oe,b],[od,b]];
     patch(landform,pairs.map(([v,q])=>outer(v,q)),pairs.map(([v,q])=>outerNormal(v,q)),
      pairs.map(([v,q])=>tint(stone,.83+.22*noise(v*.08,q*5))));
    }
    m.quad(bore(d,a),bore(e,a),bore(e,b),bore(d,b),
     tint(darkStone,.68+.18*noise(d*.24,i*.7)));
   }
  }
  // Broken, sloping rock faces surround the recessed openings.
  for(let d of [at,end]){
   if(d<start||d>=start+320)continue;
   let sign=d===at?1:-1;
   function face(a,t){
    let p=bore(d,a),q=outer(d+sign*faceDepth,a),r=p.map((v,k)=>mix(v,q[k],t));
    let jag=Math.sin(Math.PI*t)*(1.4+2.8*noise(a*5,t*8+d));
    r[2]+=sign*jag; r[1]+=Math.sin(Math.PI*t)*.8*Math.sin(a*17+t*8);
    return r;
   }
   function faceNormal(a,t){
    let da=sub(face(Math.min(Math.PI,a+.003),t),face(Math.max(0,a-.003),t));
    let dt=sub(face(a,Math.min(1,t+.003)),face(a,Math.max(0,t-.003)));
    let n=unit(cross(dt,da));return sign===1?n:mul(n,-1);
   }
   for(let i=0;i<segments;i++)for(let j=0;j<7;j++){
    let a=i*Math.PI/segments,b=(i+1)*Math.PI/segments,t=j/7,u=(j+1)/7;
    let pairs=sign===1?[[a,t],[a,u],[b,u],[b,t]]:[[a,t],[b,t],[b,u],[a,u]];
    patch(landform,pairs.map(([q,v])=>face(q,v)),pairs.map(([q,v])=>faceNormal(q,v)),
     pairs.map(([q,v])=>tint(stone,.82+.24*noise(q*6+d,v*5))));
   }
  }
  for(let d=at+6;d<end;d+=18)if(d>=start&&d<start+320)for(let side of [-1,1]){
   m.box(roadPoint(d,side*5.35,3.1),[.22,.13,.65],lamp);
  }
  // Low, irregular foothills extend toward each approach and meet the valley floor.
  for(let [portal,dir] of [[at,1],[end,-1]])for(let side of [-1,1]){
   function bank(d,v){
    let t=clamp((dir*(d-portal)+65)/115,0,1);
    let x=center(d)+side*(7+v*77+Math.sin(d*.10)*v*1.8)*roadScale(d);
    let h=25*Math.pow(Math.sin(Math.PI*v),1.35)*Math.pow(Math.sin(Math.PI*t),1.25);
    h*=.68+.42*noise(x/12,d/17);
    return [x,ground(x,d)-.35+h,-d];
   }
   for(let k=0;k<29;k++){
    let d=portal+dir*(-65+k*4),e=portal+dir*Math.min(50,-65+(k+1)*4);
    let mid=(d+e)*.5;if(mid<start||mid>=start+320)continue;
    for(let j=0;j<12;j++){
     let v=j/12,w=(j+1)/12;
     let co=t=>{let g=color('#68764f');return g.map((n,i)=>mix(n,stone[i],smooth((Math.sin(Math.PI*t)-.35)/.55)))};
     landform.tri(bank(d,v),bank(e,v),bank(e,w),[co(v),co(v),co(w)]);
     landform.tri(bank(d,v),bank(e,w),bank(d,w),[co(v),co(w),co(w)]);
    }
   }
  }
  // Scree and weathered outcrops break up the edges of the entrance.
  for(let portal of [at,end])for(let side of [-1,1])for(let j=0;j<14;j++){
   let d=portal+(j-7)*3.1;if(d<start||d>=start+320)continue;
   let x=center(d)+side*(8+(j%5)*2.6)*roadScale(d),y=ground(x,d);
   let r=.6+(j%4)*.43;
   m.ball([x,y+r*.22,-d],[r*.9,r*(.7+(j%3)*.3),r*1.3],
    tint(stone,.73+(j%5)*.055),6,3);
  }
 }
}

function makeTrafficModels(){
 let cars=[];
 for(let hex of ['#9d5745','#607b89','#c8bea6','#65735e']){
  let m=new Mesh(),body=matColor(color(hex),1),glass=matColor(color('#445961'),5),
      rubber=matColor(color('#272a2a'),3),metal=matColor(color('#929b98'),2),light=matColor(color('#fff0b5'),6);
  m.box([0,.61,0],[1.7,.61,3.85],body);
  m.box([0,1.08,.20],[1.49,.56,1.83],body);
  m.quad([-.69,1.34,-.70],[.69,1.34,-.70],[.74,.91,-.96],[-.74,.91,-.96],glass);
  m.quad([-.69,1.34,1.10],[.69,1.34,1.10],[.74,.91,1.28],[-.74,.91,1.28],glass);
  for(let s of [-1,1]){
   m.box([s*.752,1.12,.17],[.015,.36,1.59],glass);
   for(let z of [-1.22,1.20]){
    m.tube([s*.73,.31,z],[s*.94,.31,z],.31,.31,rubber,14);
    m.tube([s*.94,.31,z],[s*.95,.31,z],.16,.16,metal,12);
   }
   m.box([s*.55,.65,-1.94],[.38,.18,.035],light);
   m.box([s*.56,.63,1.94],[.32,.16,.035],color('#a83024'));
  }
  cars.push(upload(m));
 }
 let m=new Mesh(),body=matColor(color('#a38c55'),1),black=matColor(color('#282b2b'),3),metal=matColor(color('#a0a6a3'),2);
 for(let z of [-.78,.78]){
  m.ring([0,.36,z],.29,.065,black,20,5);
  m.tube([-.07,.36,z],[.07,.36,z],.16,.16,metal,10);
 }
 m.tube([0,.36,-.78],[0,.98,-.48],.045,.045,metal,8);
 m.tube([0,.36,.78],[0,.75,.15],.045,.045,metal,8);
 m.box([0,.68,0],[.36,.34,.55],metal);
 m.ball([0,.91,-.27],[.24,.18,.35],body,12,6);
 m.box([0,.88,.35],[.31,.12,.58],black);
 m.tube([-.34,1.02,-.48],[.34,1.02,-.48],.026,.026,metal,8);
 let jacket=color('#52656a'),helmet=color('#d0a25e');
 m.ball([0,1.10,.14],[.19,.18,.17],jacket,10,6);
 m.ball([0,1.36,.02],[.23,.29,.15],jacket,10,6);
 m.ball([0,1.70,-.08],[.15,.17,.16],helmet,12,7);
 for(let s of [-1,1]){
  m.tube([s*.19,1.47,.02],[s*.32,1.02,-.46],.07,.05,jacket,8);
  m.tube([s*.14,1.07,.20],[s*.23,.48,.08],.09,.055,black,8);
 }
 cars.push(upload(m));return cars;
}
let trafficModels=null,trafficActors=[];
function updateTraffic(dt,active){
 if(!trafficModels){
  trafficModels=makeTrafficModels();
  for(let i=0;i<48;i++){
   let dir=i%3===0?-1:1;
   trafficActors.push({d:(85+i*503+(i%4)*47)%END,dir,kind:i%7===0?4:i%4});
  }
 }
 if(active)for(let a of trafficActors){
  a.d+=a.dir*(70/3.6)*dt/roadScale(a.d);
  if(a.d>END)a.d-=END;if(a.d<0)a.d+=END;
 }
}
function trafficTransform(a){
 let p=roadPoint(a.d,a.dir===1?-1.85:1.85,.23);
 return model(...p,-roadHeading(a.d)+(a.dir===1?0:Math.PI));
}
function drawTraffic(d,cast){
 if(!trafficModels)return;
 for(let a of trafficActors)if(Math.abs(a.d-d)<135){
  let mat=trafficTransform(a);
  if(cast)cast(trafficModels[a.kind],mat);else draw(trafficModels[a.kind],mat);
 }
}
function trafficCollision(d,off){
 return trafficActors.some(a=>Math.abs(a.d-d)<2.1&&Math.abs((a.dir===1?-1.85:1.85)-off)<.85);
}

let birdBody=null,birdWing=null,birdFlocks=[],birdClock=0,birdSeed=613;
function birdRand(){birdSeed=(Math.imul(birdSeed,1664525)+1013904223)>>>0;return birdSeed/4294967296}
function birdClearance(x,d){
 let floor=ground(x,d)+7;
 for(let at of tunnelSites){
  let along=Math.max(at-d,d-at-tunnelLength,0);
  let side=Math.abs(x-center(d))/roadScale(d);
  let ridge=(1-smooth((along-20)/65))*(1-smooth((side-35)/65));
  floor=Math.max(floor,base(d)+72*ridge+8);
 }
 return floor;
}
function updateBirds(dt,s){
 if(!birdBody){
  let b=new Mesh(),w=new Mesh(),feather=color('#625d52');
  b.ball([0,0,0],[.075,.065,.20],feather,9,5);
  b.ball([0,.025,-.17],[.06,.06,.07],feather,8,5);
  b.tri([-.04,.02,-.22],[.04,.02,-.22],[0,.015,-.29],color('#a28a5c'));
  b.tri([-.06,0,.13],[.06,0,.13],[0,-.015,.31],feather);
  w.quad([.035,.015,-.09],[.24,.025,-.12],[.34,.01,.035],[.05,0,.10],feather);
  w.tri([.24,.025,-.12],[.48,.005,.10],[.34,.01,.035],tint(feather,.82));
  birdBody=upload(b);birdWing=upload(w);
 }
 if(!s.active)return;
 birdClock+=dt;
 if(!birdFlocks.length||birdClock>15){
  birdClock=0;
  if(birdFlocks.length>3)birdFlocks.shift();
  let side=birdRand()<.5?-1:1,n=birdRand()<.4?1:3+Math.floor(birdRand()*3);
  let x=s.x+side*(10+birdRand()*16),z=s.z-20-birdRand()*30;
  birdFlocks.push({age:0,n,x,y:Math.max(s.y+13+birdRand()*9,birdClearance(x,-z)),z,
   vx:side*(1+birdRand()*3),vz:-4-birdRand()*10,phase:birdRand()*6.28,along:birdRand()<.65});
 }
 for(let i=birdFlocks.length-1;i>=0;i--){
  let f=birdFlocks[i];f.age+=dt;
  if(f.age>32||Math.hypot(f.x-s.x,f.z-s.z)>90){birdFlocks.splice(i,1);continue}
  let follow=f.along&&f.age<9;
  f.x+=(f.vx+Math.sin(f.age*.7+f.phase)*1.6)*dt;
  f.z+=(follow?-s.speed*.83:f.vz)*dt;
  let altitude=birdClearance(f.x,-f.z);
  f.y=Math.max(altitude,f.y+Math.cos(f.age*.8+f.phase)*.7*dt);
 }
}
function drawBirds(d,t){
 if(!birdBody)return;
 for(let f of birdFlocks)for(let i=0;i<f.n;i++){
  let x=f.x+(i%3-1)*.85,z=f.z+Math.floor(i/3)*1.2+(i%2)*.6,y=f.y+Math.sin(t*2+i)*.16;
  if(Math.abs(z+d)>85)continue;
  let yaw=Math.atan2(-f.vx,-f.vz),mat=model(x,y,z,yaw,0);
  draw(birdBody,mat);
  let flap=Math.sin(t*12+i*1.7+f.phase)*.58;
  draw(birdWing,mm(mat,model(0,0,0,0,flap)));
  let mirror=identity.slice();mirror[0]=-1;
  draw(birdWing,mm(mm(mat,model(0,0,0,0,-flap)),mirror));
 }
}

let mapOpen=false,mapLast=-1000;
const miniMap=$('minimap-canvas'),fullMap=$('fullmap-canvas');
function mapContext(canvas){
 let rect=canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio||1,1.5);
 let w=Math.max(1,Math.round(rect.width)),h=Math.max(1,Math.round(rect.height));
 if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
 }
 let ctx=canvas.getContext('2d');ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
 return {ctx,w,h};
}
function mapToggle(force){
 if(!started)return;
 mapOpen=typeof force==='boolean'?force:!mapOpen;
 $('map-overlay').hidden=!mapOpen;keys={};mapLast=-1000;
 if(mapOpen)$('map-close').focus();else $('map-button').blur();
}
$('map-button').onclick=()=>mapToggle();
$('map-close').onclick=()=>mapToggle(false);
function drawMapLine(ctx,points,stroke,width){
 if(!points.length)return;ctx.beginPath();ctx.moveTo(...points[0]);
 for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
 ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke();
}
function mapMarker(ctx,x,y,angle,fill,size=6){
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.beginPath();
 ctx.moveTo(0,-size);ctx.lineTo(size*.72,size*.75);ctx.lineTo(0,size*.38);ctx.lineTo(-size*.72,size*.75);ctx.closePath();
 ctx.fillStyle=fill;ctx.strokeStyle='#142326';ctx.lineWidth=2;ctx.fill();ctx.stroke();ctx.restore();
}
function mapBackground(ctx,w,h){
 ctx.fillStyle='#263a32';ctx.fillRect(0,0,w,h);
 ctx.strokeStyle='#82917828';ctx.lineWidth=1;
 for(let i=0;i<18;i++){
  ctx.beginPath();
  for(let x=0;x<=w+5;x+=5){
   let y=i*h/17+Math.sin(x*.024+i*.7)*9+Math.cos(x*.013-i*.5)*12;
   if(x===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
  }ctx.stroke();
 }
}
function drawNavigation(t){
 if(!started||t-mapLast<90)return;mapLast=t;
 let {ctx,w,h}=mapContext(miniMap);mapBackground(ctx,w,h);
 let scale=Math.min(w,h)/220,cx=center(d)+off*roadScale(d),cy=d;
 let project=(x,v)=>[w/2+(x-cx)*scale,h*.65-(v-cy)*scale];
 let pts=[];
 for(let v=Math.max(0,d-180);v<=Math.min(END,d+240);v+=2)pts.push(project(center(v),v));
 drawMapLine(ctx,pts,'#162724',6);drawMapLine(ctx,pts,'#c7b88c',3);
 for(let at of bridgeSites)if(Math.abs(at-d)<200){
  let [x,y]=project(center(at),at);drawMapLine(ctx,[[x-8,y],[x+8,y]],'#78bac6',2);
 }
 for(let p of peers.values())if(Math.abs(p.d-d)<210){
  let [x,y]=project(center(p.d)+p.off*roadScale(p.d),p.d);mapMarker(ctx,x,y,0,'#58d9ef',5);
 }
 mapMarker(ctx,w/2,h*.65,wrapAngle(heading), '#ffc46a',7);
 ctx.fillStyle='#e6ebde';ctx.font='bold 10px Segoe UI, sans-serif';ctx.fillText('N',8,14);
 if(!mapOpen)return;
 ({ctx,w,h}=mapContext(fullMap));mapBackground(ctx,w,h);
 // Schematic route uses the actual distance and road curvature.
 let pad=36,plotH=h-pad*2,plotW=Math.max(30,w*.34);
 let projectFull=(v,offset=0)=>[w*.46+clamp(center(v)/500,-1,1)*plotW+offset,h-pad-v/END*plotH];
 let line=[];for(let v=0;v<=END;v+=40)line.push(projectFull(v));
 drawMapLine(ctx,line,'#172723',9);drawMapLine(ctx,line,'#dfc18b',4);
 let travelled=[];for(let v=0;v<d;v+=40)travelled.push(projectFull(v));travelled.push(projectFull(d));
 drawMapLine(ctx,travelled,'#78b99a',4);
 for(let [v,name] of locs){
  let [x,y]=projectFull(v);ctx.fillStyle='#e6d6aa';ctx.beginPath();ctx.arc(x,y,3.5,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#edf0e5';ctx.font='12px Segoe UI, sans-serif';ctx.fillText(name,x+9,y-4);
 }
 for(let [sites,c] of [[bridgeSites,'#70bbce'],[tunnelSites,'#b9a4dd']])for(let v of sites){
  let [x,y]=projectFull(v);ctx.fillStyle=c;ctx.fillRect(x-5,y-2,10,4);
 }
 for(let p of peers.values()){let [x,y]=projectFull(p.d,8);mapMarker(ctx,x,y,0,'#58d9ef',7)}
 let [x,y]=projectFull(d,-7);mapMarker(ctx,x,y,0,'#ffc46a',8);
}
