/* Camera-space cockpit geometry, rendered after the world. */
function makeCockpit(which){
 let m=new Mesh(),mirrors=new Mesh(),black=color('#20262a'),rubber=color('#30363a'),metal=color('#aab5b9'),
 dark=color('#465158'),paint=color('#d4d6c7'),glove=color('#333c42'),sleeve=color('#32414a'),face=color('#17262d');
 m.ball([0,-.79,-.89],[.27,.25,.32],paint,20,10);
 m.ball([0,-.585,-.96],[.065,.022,.07],metal,14,6);
 m.tube([0,-.60,-1.03],[0,-.38,-1.04],.055,.05,dark,10);
 m.tube([-.12,-.47,-1.02],[.12,-.47,-1.02],.04,.04,metal,10);
 for(let s of [-1,1]){
  m.tube([s*.08,-.46,-1.03],[s*.27,-.43,-1.02],.026,.026,metal,10);
  m.tube([s*.27,-.43,-1.02],[s*.43,-.43,-.98],.026,.026,metal,10);
  m.tube([s*.40,-.43,-.98],[s*.56,-.43,-.98],.044,.044,rubber,12);
  for(let j=0;j<6;j++)m.tube([s*(.41+j*.025),-.43,-.98],[s*(.415+j*.025),-.43,-.98],.047,.047,black,10);
  m.box([s*.35,-.40,-.99],[.095,.095,.10],black);
  m.box([s*.35,-.345,-.99],[.035,.018,.035],color(s>0?'#bf3c31':'#c3a04a'));
  // Switch housings, bar ends, hoses and mirror mounts.
  m.tube([s*.54,-.43,-.98],[s*.58,-.43,-.98],.045,.041,dark,12);
  m.box([s*.34,-.40,-.985],[.083,.105,.105],black);
  m.box([s*.34,-.355,-.94],[.043,.022,.025],color(s>0?'#bd4439':'#d09c43'));
  m.box([s*.34,-.409,-.929],[.035,.024,.018],dark);
  m.ball([s*.34,-.44,-.925],[.018,.013,.009],metal,10,5);
  m.tube([s*.28,-.43,-1.03],[s*.19,-.56,-1.12],.009,.009,black,7);
  m.tube([s*.19,-.56,-1.12],[s*.10,-.65,-1.03],.009,.009,black,7);
  m.tube([s*.29,-.39,-1.02],[s*.29,-.35,-1.02],.023,.023,metal,10);
  m.tube([s*.32,-.39,-1.01],[s*.64,-.13,-1.18],.013,.009,metal,8);
  m.ball([s*.68,-.10,-1.18],[.125,.075,.034],black,18,8);
  mirrors.ball([s*.68,-.10,-1.15],[.110,.061,.018],color('#88aabd'),18,8);
  m.tube([s*.75,-.80,-.58],[s*.51,-.49,-.89],.105,.073,sleeve,12);
  m.tube([s*.51,-.49,-.89],[s*.48,-.43,-.96],.071,.063,glove,12);
  m.ball([s*.48,-.43,-.96],[.082,.068,.09],glove,14,7);
  for(let j=0;j<4;j++)m.ball([s*(.425+j*.032),-.389,-.97],[.018,.025,.037],dark,8,5);
 }
 // Front brake fluid reservoir, master cylinder and throttle cable.
 m.box([.27,-.345,-1.035],[.085,.075,.095],dark);
 m.box([.27,-.305,-1.035],[.092,.014,.10],black);
 m.box([.27,-.34,-.984],[.041,.022,.006],color('#a28d63'));
 for(let x of [.238,.302])m.ball([x,-.295,-1.035],[.008,.004,.008],metal,8,4);
 m.tube([.30,-.38,-1.04],[.15,-.55,-1.11],.012,.012,black,8);
 m.box([-.27,-.375,-1.025],[.067,.06,.075],dark);
 for(let x of [-.11,.11]){
  m.box([x,-.445,-1.02],[.052,.065,.074],dark);
  for(let z of [-1.044,-.998])m.tube([x,-.414,z],[x,-.405,z],.012,.012,metal,6);
 }
 m.box([0,-.43,-1.04],[.082,.028,.065],black);
 m.tube([0,-.415,-1.04],[0,-.40,-1.04],.018,.018,metal,10);
 function disk(x,y,z,r,col){
  for(let i=0;i<40;i++){let a=i*2*Math.PI/40,b=(i+1)*2*Math.PI/40;
   m.tri([x,y,z],[x+r*Math.cos(a),y+r*Math.sin(a),z],[x+r*Math.cos(b),y+r*Math.sin(b),z],col)}
 }
 for(let x of which===450?[0]:[-.105,.105]){
  let y=-.33,z=-1.025,r=which===450?.13:.089;
  m.tube([x,y,z-.04],[x,y,z],r,r,metal,40);disk(x,y,z+.002,r,metal);disk(x,y,z+.004,r*.89,face);
  for(let i=0;i<=20;i++){
   let a=(-2.35+i*4.7/20),dx=Math.sin(a),dy=Math.cos(a),r1=r*(i%5===0?.63:.72),r2=r*.82;
   m.tube([x+dx*r1,y+dy*r1,z+.007],[x+dx*r2,y+dy*r2,z+.007],.0025,.0025,i>17?color('#d35e43'):paint,5);
  }
  disk(x,y,z+.009,.012,metal);
 }
 m.box([0,-.435,-1.015],[.11,.044,.025],face);
 for(let j=-1;j<=1;j++)m.ball([j*.028,-.43,-.999],[.008,.008,.004],color(['#82b98d','#e8b75c','#c56548'][j+1]),8,4);
 let needle=new Mesh();needle.quad([-.004,0,0],[.004,0,0],[.001,.062,0],[-.001,.062,0],color('#ed7545'));
 let levers=[-1,1].map(s=>{
  let l=new Mesh();
  l.tube([0,0,0],[s*.075,-.005,-.035],.012,.011,metal,8);
  l.tube([s*.075,-.005,-.035],[s*.19,-.015,-.025],.011,.008,metal,8);
  l.ball([s*.19,-.015,-.025],[.016,.016,.016],metal,10,5);
  return upload(l);
 });
 return {body:upload(m),mirrors:upload(mirrors),needle:upload(needle),levers};
}
const cockpits={450:makeCockpit(450),410:makeCockpit(410)};
const dashLights=[-1,1,0].map(s=>{
 let m=new Mesh();m.ball([s*.065,-.435,-.988],[.009,.009,.005],color(s===0?'#69b9fa':'#70d990'),8,4);return upload(m);
});
function digitMesh(d){
 let m=new Mesh(),c=color('#a8dfc8'),segments=['abcdef','bc','abged','abgcd','fgbc','afgcd','afgecd','abc','abcdefg','abfgcd'][d];
 let bars={a:[0,.032,.035,.006],g:[0,0,.035,.006],d:[0,-.032,.035,.006],
  f:[-.019,.016,.006,.027],b:[.019,.016,.006,.027],e:[-.019,-.016,.006,.027],c:[.019,-.016,.006,.027]};
 for(let k of segments){let [x,y,w,h]=bars[k];m.box([x,y,0],[w,h,.002],c)}
 return upload(m);
}
const digits=Array.from({length:10},(_,i)=>digitMesh(i));
function drawCockpit(aspect,rpm,velocity,lean,which,braking,shifting,signal,highBeam){
 let cockpit=cockpits[which]||cockpits[450];
 gl.clear(gl.DEPTH_BUFFER_BIT);
 gl.uniformMatrix4fv(su.vp,false,proj(aspect));gl.uniform3fv(su.eye,[0,0,0]);
 // The rider's head moves less than the machine.
 let roll=-lean*.22,mat=model(0,0,0,0,roll);
 draw(cockpit.body,mat);
 draw(cockpit.mirrors,mat,7);
 for(let [i,s] of [-1,1].entries()){
  let x=s*.37,y=-.38,z=-1.085;
  let leverMat=mm(mat,model(x,y,z,s*(s>0&&braking||s<0&&shifting?-.45:0)));
  draw(cockpit.levers[i],leverMat);
 }
 if(which===450){
  let speedDigits=String(Math.min(999,Math.round(velocity))).padStart(3,'0'),c=Math.cos(roll),s=Math.sin(roll);
  for(let i=0;i<3;i++){
   let x=(i-1)*.048,y=-.31;
   draw(digits[+speedDigits[i]],model(x*c-y*s,x*s+y*c,-1.012,0,roll));
  }
 }
 for(let [x,value] of (which===450?[]:[[-.105,velocity/180],[.105,(rpm-1350)/6550]])){
  let a=2.35-clamp(value,0,1)*4.7,px=x*Math.cos(roll)+.33*Math.sin(roll),py=x*Math.sin(roll)-.33*Math.cos(roll);
  draw(cockpit.needle,model(px,py,-1.012,0,a+roll));
 }
 if(signal&&Math.floor(performance.now()/400)%2===0)draw(dashLights[signal<0?0:1],mat);
 if(highBeam)draw(dashLights[2],mat);
}
