/* Detailed, procedurally built Himalayan motorcycles and rider equipment. */
// Negative colour channels carry material IDs through the existing vertex colours.
function matColor(c,type){
 let out=c.slice();
 if(type===1)out[0]=-1-c[0];
 if(type===2)out[1]=-1-c[1];
 if(type===3)out[2]=-1-c[2];
 if(type===4)out[0]=-3-c[0];
 if(type===5)out[0]=-5-c[0];
 if(type===6)out[0]=-6-c[0];
 return out;
}
const bikeColors={rubber:matColor(color('#222427'),3),metal:matColor(color('#b4b9b8'),2),
 dark:matColor(color('#34383a'),2),black:color('#24282b'),gold:matColor(color('#b89652'),2)};
function createTankDecal(){
 let canvas=document.createElement('canvas');canvas.width=512;canvas.height=160;
 let c=canvas.getContext('2d');
 c.beginPath();c.moveTo(8,82);c.lineTo(420,13);c.lineTo(506,23);c.lineTo(474,120);c.lineTo(43,151);c.closePath();
 let g=c.createLinearGradient(0,0,0,160);g.addColorStop(0,'#e7c47b');g.addColorStop(.45,'#b88a43');g.addColorStop(1,'#90672e');
 c.fillStyle=g;c.fill();c.strokeStyle='#e4d0a4';c.lineWidth=3;c.stroke();
 c.save();c.translate(65,108);c.rotate(-.095);c.font='italic 800 43px Arial, sans-serif';
 c.fillStyle='#201d18';c.fillText('HIMALAYAN',0,0);c.restore();
 c.strokeStyle='#49381f';c.lineWidth=3;c.beginPath();c.moveTo(48,136);c.lineTo(471,109);c.stroke();
 let tex=gl.createTexture();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.activeTexture(gl.TEXTURE0);return tex;
}
function sculptTank(m,sections,col){
 // A flat crown, pronounced shoulder and tucked-in knee recess.
 let profile=[[0,1],[.47,.985],[.82,.87],[1,.65],[.96,.39],[.72,.13],[0,0],
              [-.72,.13],[-.96,.39],[-1,.65],[-.82,.87],[-.47,.985]];
 let rings=sections.map(([z,bottom,top,width])=>profile.map(([x,y])=>[x*width,mix(bottom,top,y),z]));
 let n=profile.length,ns=rings.map((r,j)=>r.map((p,i)=>{
  let along=sub(rings[Math.min(j+1,rings.length-1)][i],rings[Math.max(0,j-1)][i]);
  let around=sub(r[(i+1)%n],r[(i+n-1)%n]);return unit(cross(along,around));
 }));
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){
  let k=(i+1)%n,a=rings[j][i],b=rings[j+1][i],c=rings[j+1][k],d=rings[j][k];
  m.tri(a,b,c,col,[ns[j][i],ns[j+1][i],ns[j+1][k]]);
  m.tri(a,c,d,col,[ns[j][i],ns[j+1][k],ns[j][k]]);
 }
 for(let j of [0,rings.length-1])for(let i=0;i<n;i++){
  let [z,lo,hi]=sections[j];m.tri([0,(lo+hi)/2,z],rings[j][i],rings[j][(i+1)%n],col);
 }
}
function loft(m,sections,col,n=18){
 // Rounded cross sections follow the tank or seat from nose to tail.
 let rings=sections.map(([z,y,w,h])=>Array.from({length:n},(_,i)=>{
  let a=i*Math.PI*2/n,si=Math.sin(a),co=Math.cos(a);
  return [Math.sign(si)*Math.pow(Math.abs(si),.78)*w,y+Math.sign(co)*Math.pow(Math.abs(co),.78)*h,z];
 }));
 let normals=rings.map((ring,j)=>ring.map((p,i)=>{
  let along=sub(rings[Math.min(j+1,rings.length-1)][i],rings[Math.max(j-1,0)][i]);
  let around=sub(ring[(i+1)%n],ring[(i+n-1)%n]);return unit(cross(along,around));
 }));
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){
  let k=(i+1)%n,a=rings[j][i],b=rings[j+1][i],c=rings[j+1][k],d=rings[j][k];
  m.tri(a,b,c,col,[normals[j][i],normals[j+1][i],normals[j+1][k]]);
  m.tri(a,c,d,col,[normals[j][i],normals[j+1][k],normals[j][k]]);
 }
 for(let j of [0,rings.length-1])for(let i=0;i<n;i++){
  let [z,y]=sections[j];m.tri([0,y,z],rings[j][i],rings[j][(i+1)%n],col);
 }
}
function cappedTube(m,a,b,r,s,col,n=10){
 m.tube(a,b,r,s,col,n);
 let axis=unit(sub(b,a)),u=unit(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0])),v=cross(axis,u);
 for(let i=0;i<n;i++){
  let t=i*2*Math.PI/n,q=(i+1)*2*Math.PI/n;
  let e=add(mul(u,Math.cos(t)),mul(v,Math.sin(t))),f=add(mul(u,Math.cos(q)),mul(v,Math.sin(q)));
  m.tri(a,add(a,mul(f,r)),add(a,mul(e,r)),col);m.tri(b,add(b,mul(e,s)),add(b,mul(f,s)),col);
 }
}
function bikeMesh(which,variant=0){
 let m=new Mesh(),{rubber,metal,dark,black,gold}=bikeColors,isNew=which===450;
 let paint=matColor(color(isNew?(variant?'#68837b':'#26292c'):(variant?'#ad5134':'#b97e38')),1);
 let tankPaint=matColor(color(isNew?(variant?'#68837b':'#272a2d'):(variant?'#ad5134':'#b97e38')),4);
 let trim=matColor(color(isNew?'#ba873f':'#a99b80'),2),chrome=matColor(color('#d0d3cf'),2),red=color('#ad241d');
 // Tubular frame, steering head and swingarm.
 cappedTube(m,[0,.94,-.55],[0,1.12,-.47],.075,.065,dark);
 for(let s of [-1,1]){
  let x=s*.145;
  for(let [a,b,r,col] of [
   [[x,.97,-.47],[x,.49,-.25],.035,black],[[x,.49,-.25],[x,.43,.19],.033,black],
   [[x,.43,.19],[x,.91,.46],.032,black],[[x,.91,.46],[x,.97,-.47],.038,black],
   [[x,.44,.19],[s*.18,.38,.78],.048,dark],[[x,.90,.43],[s*.20,.91,.81],.024,metal],
   [[s*.20,.91,.81],[x,.65,.40],.022,metal]
  ])cappedTube(m,a,b,r,r,col,8);
  let fork=isNew?gold:chrome;
  cappedTube(m,[s*.115,.38,-.83],[s*.115,.72,-.69],.045,.044,isNew?dark:metal);
  cappedTube(m,[s*.115,.72,-.69],[s*.115,1.10,-.49],.033,.033,fork);
  cappedTube(m,[s*.115,.70,-.70],[s*.115,.74,-.68],.052,.052,black);
  // Rear shock and coil.
  let a=[s*.19,.48,.68],b=[s*.19,.87,.40];
  cappedTube(m,a,b,.036,.036,chrome);
  let axis=unit(sub(b,a)),u=unit(cross(axis,[1,0,0])),v=cross(axis,u);
  let prev=null;
  for(let j=0;j<=56;j++){
   let t=j/56,ang=t*Math.PI*14,p=add(add(a,mul(sub(b,a),.14+t*.72)),add(mul(u,.047*Math.cos(ang)),mul(v,.047*Math.sin(ang))));
   if(prev)m.tube(prev,p,.009,.009,trim,5);prev=p;
  }
  // Side covers, pegs, fasteners and luggage rails.
  m.ball([s*.165,.79,.22],[.065,.125,.22],paint,14,7);
  cappedTube(m,[s*.13,.47,.10],[s*.29,.47,.10],.025,.025,metal);
  cappedTube(m,[s*.23,.47,.10],[s*.34,.47,.10],.033,.033,rubber);
  m.tube([s*.25,.96,.82],[s*.25,.96,.50],.022,.022,metal,8);
 }
 // Cast crankcases, cylinder head and engine cooling.
 m.ball([0,.59,-.055],[.20,.19,.23],dark,18,9);
 for(let s of [-1,1]){
  cappedTube(m,[s*.15,.59,-.04],[s*.215,.59,-.04],.145,.133,matColor(color('#717777'),2),18);
  cappedTube(m,[s*.214,.59,-.04],[s*.224,.59,-.04],.094,.094,dark,16);
  for(let j=0;j<6;j++){let a=j*Math.PI/3,y=.59+Math.cos(a)*.116,z=-.04+Math.sin(a)*.116;
   cappedTube(m,[s*.215,y,z],[s*.229,y,z],.013,.013,chrome,6);
  }
 }
 m.ball([0,.80,-.21],[.15,.19,.14],dark,14,7);
 for(let j=0;j<(isNew?3:7);j++){
  let y=isNew?.83+j*.045:.72+j*.031;
  m.box([0,y,-.21],[.32,.018,.28],metal);
 }
 m.ball([0,.94,-.23],[.17,.065,.15],metal,14,6);
 if(isNew){
  m.box([0,.77,-.47],[.32,.30,.065],black);
  for(let j=0;j<8;j++)m.box([0,.64+j*.035,-.51],[.29,.012,.026],metal);
  for(let s of [-1,1])m.tube([s*.15,.67,-.46],[s*.16,.70,-.23],.019,.019,rubber);
 }else{
  for(let s of [-1,1]){
   m.tube([s*.20,.73,-.40],[s*.22,.91,-.36],.021,.021,chrome,8);
   m.tube([s*.22,.91,-.36],[s*.20,.94,-.10],.021,.021,chrome,8);
  }
 }
 // Header curls into the silencer on the right.
 let header=[[.10,.84,-.33],[.18,.75,-.42],[.22,.48,-.40],[.23,.39,-.22],[.22,.43,.15],[.22,.52,.43]];
 let headerSteel=matColor(color('#82745f'),2);
 for(let j=0;j<header.length-1;j++)cappedTube(m,header[j],header[j+1],.037,.037,headerSteel,9);
 // Pressed aluminium silencer with an angular heat shield.
 if(isNew){
  let sections=[[.25,.42,.047,.047],[.40,.47,.075,.075],[.70,.56,.086,.105],[.81,.58,.068,.082]];
  let profile=[[-.7,-.8],[.7,-.8],[1,-.25],[.85,.7],[.35,1],[-.65,.83],[-1,.1]];
  let rings=sections.map(([z,y,w,h])=>profile.map(([xx,yy])=>[.22+xx*w,y+yy*h,z]));
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<profile.length;i++){
   let k=(i+1)%profile.length;m.quad(rings[j][i],rings[j+1][i],rings[j+1][k],rings[j][k],metal);
  }
  for(let i=0;i<profile.length;i++)m.tri([.22,.58,.81],rings[3][i],rings[3][(i+1)%profile.length],dark);
  m.quad([.302,.49,.42],[.309,.51,.68],[.307,.63,.72],[.293,.57,.43],chrome);
  for(let z of [.46,.69])cappedTube(m,[.302,.55,z],[.315,.55,z],.014,.014,dark,6);
 }else cappedTube(m,[.22,.50,.39],[.22,.55,.83],.075,.09,metal,16);
 cappedTube(m,[.22,.58,.81],[.22,.58,.84],.060,.055,chrome,16);
 cappedTube(m,[.22,.58,.84],[.22,.58,.845],.039,.039,black,14);
 // The 450's tank has broad shoulders and a deep, rising rear knee cut.
 if(isNew)sculptTank(m,[
  [-.60,.88,1.015,.13],[-.54,.83,1.08,.205],[-.43,.795,1.12,.247],
  [-.31,.79,1.115,.25],[-.19,.795,1.06,.219],[-.075,.81,.97,.168],[.035,.84,.925,.125]
 ],tankPaint);
 else loft(m,[[-.60,.99,.12,.09],[-.49,1.01,.21,.17],[-.29,1.01,.25,.19],[-.05,.99,.20,.15],[.12,.96,.12,.08]],paint,28);
 let capY=isNew?1.115:1.19;
 cappedTube(m,[0,capY,-.34],[0,capY+.016,-.34],.061,.061,metal,18);
 cappedTube(m,[0,capY+.016,-.34],[0,capY+.019,-.34],.042,.042,dark,14);
 for(let s of [-1,1]){
  if(!isNew)m.tube([s*.21,1.06,-.45],[s*.22,1.06,-.17],.012,.012,trim,6);
  if(isNew){
   let guard=[[s*.19,.80,-.46],[s*.29,.88,-.59],[s*.30,1.05,-.56],
              [s*.25,1.09,-.45],[s*.24,1.03,-.20],[s*.19,.83,-.16]];
   for(let j=0;j<guard.length-1;j++)m.tube(guard[j],guard[j+1],.023,.023,black,9);
   m.tube([s*.17,.74,-.23],[s*.16,.89,.14],.026,.026,dark,8);
   m.tube([s*.16,.89,.14],[s*.16,.70,.36],.025,.025,dark,8);
  }
 }
 loft(m,[[.035,.90,.12,.04],[.13,.885,.16,.055],[.27,.87,.19,.065],
         [.40,.89,.19,.071],[.50,.96,.17,.064],[.58,1.005,.16,.062],
         [.73,1.005,.15,.055],[.79,.975,.12,.038]],rubber,24);
 loft(m,[[.68,.95,.13,.04],[.83,.94,.17,.07],[.90,.91,.12,.045]],paint,16);
 m.box([0,.88,.88],[.22,.11,.07],red);m.box([0,.73,.89],[.19,.13,.025],color('#e1ddc7'));
 for(let s of [-1,1]){
  m.tube([s*.15,.87,.79],[s*.28,.87,.82],.018,.018,black);
  m.ball([s*.28,.87,.82],[.057,.037,.047],trim,12,6);
  m.tube([s*.16,.97,.80],[s*.16,1.00,.50],.018,.018,metal);
 }
 m.tube([-.16,1,.80],[.16,1,.80],.018,.018,metal);
 // Front mudguard, headlamp, windscreen and bars.
 loft(m,[[-1.10,.72,.055,.025],[-.98,.79,.12,.042],[-.82,.81,.13,.045],[-.63,.76,.10,.032]],paint,14);
 if(isNew)loft(m,[[-1.05,.94,.04,.025],[-.85,.99,.13,.04],[-.65,1.01,.14,.05]],paint,14);
 cappedTube(m,[0,1.03,-.58],[0,1.03,-.70],.145,.14,black,24);
 cappedTube(m,[0,1.03,-.70],[0,1.03,-.715],.133,.133,chrome,24);
 m.ball([0,1.03,-.721],[.119,.119,.027],matColor(color('#e3ddcb'),6),20,10);
 if(isNew){
  m.box([0,1.03,-.748],[.16,.018,.01],dark);m.box([0,1.03,-.749],[.018,.16,.01],dark);
  let glass=matColor(color('#53646a'),5);
  m.quad([-.16,1.12,-.67],[.16,1.12,-.67],[.12,1.39,-.64],[-.12,1.39,-.64],glass);
  for(let s of [-1,1]){
   m.tube([s*.16,1.12,-.67],[s*.12,1.39,-.64],.009,.006,black,7);
   m.quad([s*.12,1.14,-.68],[s*.19,1.08,-.59],[s*.15,.93,-.68],[s*.10,.95,-.72],paint);
  }
 }
 m.tube([-.28,1.14,-.48],[.28,1.14,-.48],.027,.027,metal,10);
 for(let s of [-1,1]){
  m.tube([s*.25,1.14,-.48],[s*.39,1.16,-.43],.026,.026,metal,9);
  cappedTube(m,[s*.38,1.16,-.43],[s*.53,1.16,-.40],.041,.041,rubber,12);
  m.box([s*.35,1.17,-.44],[.09,.09,.09],black);
  m.tube([s*.35,1.20,-.44],[s*.49,1.19,-.51],.012,.009,chrome);
  m.tube([s*.32,1.18,-.45],[s*.47,1.42,-.47],.014,.009,metal);
  m.ball([s*.48,1.43,-.47],[.09,.065,.025],black,14,7);
  m.ball([s*.48,1.43,-.448],[.078,.052,.012],color('#89a7b5'),14,7);
  m.tube([s*.11,1.01,-.60],[s*.22,1.01,-.61],.018,.018,metal);
  m.ball([s*.23,1.01,-.61],[.047,.038,.05],trim,10,5);
 }
 // Helmet, jacket panels, protective armour, gloves and boots.
 let cloth=color('#293941'),panel=color(variant?'#2f8594':'#b98339');
 m.ball([0,1.11,.19],[.20,.16,.18],cloth);
 m.ball([0,1.37,.04],[.25,.32,.17],cloth,18,10);
 m.ball([0,1.38,.19],[.17,.23,.08],panel,12,7);
 m.ball([0,1.38,.23],[.13,.18,.055],dark,12,7);
 for(let s of [-1,1]){
  m.ball([s*.22,1.51,.02],[.095,.095,.09],panel);
  m.tube([s*.22,1.5,.01],[s*.31,1.28,-.23],.084,.07,cloth);
  m.tube([s*.31,1.28,-.23],[s*.48,1.16,-.40],.07,.05,cloth);
  m.ball([s*.48,1.16,-.40],[.065,.058,.07],rubber);
  m.tube([s*.14,1.12,.22],[s*.25,.82,-.02],.105,.087,cloth);
  m.tube([s*.25,.82,-.02],[s*.23,.48,.17],.085,.062,cloth);
  m.box([s*.23,.46,.11],[.13,.13,.27],rubber);
 }
 m.ball([0,1.73,-.055],[.17,.195,.18],panel,24,12);
 let visor=matColor(color('#27353b'),5);
 m.ball([0,1.75,-.19],[.145,.083,.075],visor,18,8);
 for(let s of [-1,1]){
  m.quad([s*.155,1.80,-.055],[s*.166,1.79,-.12],[s*.134,1.70,-.21],[s*.158,1.71,-.075],visor);
  cappedTube(m,[s*.158,1.755,-.065],[s*.173,1.755,-.065],.025,.022,dark,10);
  m.ball([s*.31,1.28,-.23],[.075,.075,.075],dark,10,5);
  m.tube([s*.45,1.18,-.37],[s*.48,1.16,-.40],.058,.055,trim,8);
 }
 m.quad([-.11,1.84,-.10],[.11,1.84,-.10],[.12,1.80,-.25],[-.12,1.80,-.25],panel);
 m.box([0,1.91,-.04],[.035,.018,.23],dark);
 return upload(m);
}
const bikes={450:[bikeMesh(450),bikeMesh(450,1)],410:[bikeMesh(410),bikeMesh(410,1)]};
function flameMesh(variant){
 let m=new Mesh(),blue=color('#77caff'),white=color('#fff2a5'),orange=color('#ff7928'),tip=color('#ec4518');
 let rings=[];
 for(let j=0;j<4;j++){
  let z=[0,.12,.30,.48+variant*.055][j],r=[.048,.083,.059,.004][j];
  rings.push(Array.from({length:9},(_,i)=>{
   let a=i*Math.PI*2/9,rag=1+.22*Math.sin(i*4.7+variant*2+j);
   return [r*rag*Math.cos(a)+j*j*.004*Math.sin(variant+1),r*rag*Math.sin(a),z];
  }));
 }
 let colors=[blue,white,orange,tip];
 for(let j=0;j<3;j++)for(let i=0;i<9;i++){
  let k=(i+1)%9;
  m.tri(rings[j][i],rings[j+1][i],rings[j+1][k],[colors[j],colors[j+1],colors[j+1]]);
  m.tri(rings[j][i],rings[j+1][k],rings[j][k],[colors[j],colors[j+1],colors[j]]);
 }
 return upload(m);
}
const exhaustFlames=[0,1,2].map(flameMesh);
function lampMesh(p,size,col){
 let m=new Mesh();m.ball(p,size,color(col),12,6);return upload(m);
}
const brakeLamp=lampMesh([0,.88,.921],[.095,.045,.018],'#ff3321');
const turnLamps=[-1,1].map(s=>lampMesh([s*.28,.87,.87],[.048,.033,.022],'#ffb82e'));
