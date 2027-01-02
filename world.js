const rock=color('#756d61'), grass=color('#687d50'), sand=color('#9a815f'), snow=color('#e0e5df'), pine=color('#315847'), bark=color('#66503c'), asphalt=color('#41494b'), white=color('#ddd7c4'), steel=color('#999f9c');
function terrainColor(x,d,y){let n=fb(x/34+7,d/37),high=y-base(d),dry=smooth((d-13500)/8000);let g=grass.map((v,i)=>mix(v,sand[i],dry*.48));let c=g.map((v,i)=>mix(v,rock[i],smooth((high-45)/95)));return tint(c,.80+n*.40)}
function tp(x,d){return [x,ground(x,d),-d]}
function tn(x,d){return unit([ground(x-1,d)-ground(x+1,d),2,ground(x,d+1)-ground(x,d-1)])}
const letters={
 A:'01110/10001/10001/11111/10001/10001/10001',B:'11110/10001/10001/11110/10001/10001/11110',
 C:'01111/10000/10000/10000/10000/10000/01111',D:'11110/10001/10001/10001/10001/10001/11110',
 E:'11111/10000/10000/11110/10000/10000/11111',G:'01111/10000/10000/10111/10001/10001/01111',
 H:'10001/10001/10001/11111/10001/10001/10001',I:'11111/00100/00100/00100/00100/00100/11111',
 J:'00111/00010/00010/00010/10010/10010/01100',K:'10001/10010/10100/11000/10100/10010/10001',
 L:'10000/10000/10000/10000/10000/10000/11111',M:'10001/11011/10101/10101/10001/10001/10001',
 N:'10001/11001/10101/10011/10001/10001/10001',R:'11110/10001/10001/11110/10100/10010/10001',
 S:'01111/10000/10000/01110/00001/00001/11110',T:'11111/00100/00100/00100/00100/00100/00100',
 U:'10001/10001/10001/10001/10001/10001/01110',Y:'10001/10001/01010/00100/00100/00100/00100'
};
letters.O='01110/10001/10001/10001/10001/10001/01110';
letters.P='11110/10001/10001/11110/10000/10000/10000';
function placeSign(m,d,name){
 let x=center(d)+8.8*roadScale(d),y=base(d),z=-d,px=.055,w=name.length*6*px+.30;
 m.tube([x-w*.32,y,z],[x-w*.32,y+2.4,z],.055,.055,steel,6);
 m.tube([x+w*.32,y,z],[x+w*.32,y+2.4,z],.055,.055,steel,6);
 m.box([x,y+2.2,z],[w,.80,.10],color('#265c51'));
 let left=x-(name.length*6-1)*px/2;
 for(let j=0;j<name.length;j++){let rows=(letters[name[j]]||'').split('/');for(let r=0;r<rows.length;r++)for(let c=0;c<5;c++)if(rows[r][c]==='1')
  m.box([left+(j*6+c)*px,y+2.2+(3-r)*px,z+.062],[px*.88,px*.88,.015],white);
 }
}
function flags(m,d){
 let x=center(d),y=base(d),z=-d,cols=['#3e75ae','#e4e1cf','#b54438','#46915c','#dcae43'].map(color);
 for(let side of [-1,1])m.tube([x+side*6,y,z],[x+side*6,y+5.8,z],.075,.055,bark,7);
 for(let i=0;i<24;i++){
  let a=-6+i*.5,b=a+.5,ya=y+5.8-.75*Math.sin((a+6)/12*Math.PI),yb=y+5.8-.75*Math.sin((b+6)/12*Math.PI);
  m.tube([x+a,ya,z],[x+b,yb,z],.018,.018,bark,4);
  if(i%2===0)m.quad([x+a,ya,z],[x+b,yb,z],[x+b-.03,yb-.42,z+.05],[x+a+.03,ya-.42,z+.05],cols[(i/2)%5]);
 }
}
const chunks=[];
function createWorldChunk(start){
 let savedSeed=seed;seed=(Math.imul(start+160,2654435761)^82461)>>>0;
 let moving=new Mesh(),waterMesh=new Mesh(),landform=new Mesh();
 let m=new Mesh(),xs=[];
 for(let x=-1296;x< -480;x+=16)xs.push(x);
 for(let x=-480;x<480;x+=8)xs.push(x);
 for(let x=480;x<=1296;x+=16)xs.push(x);
 // Cache the height field and its border samples for smooth, continuous normals.
 let rows=[],pad=15;
 for(let d=start-pad*8;d<=start+328;d+=8)rows.push(xs.map(x=>ground(x,d)));
 function sample(x,j){
  let lo=0,hi=xs.length-1;
  while(hi-lo>1){let mid=(lo+hi)>>1;if(xs[mid]>x)hi=mid;else lo=mid}
  return mix(rows[j][lo],rows[j][hi],clamp((x-xs[lo])/(xs[hi]-xs[lo]),0,1));
 }
 let vert=(i,j)=>{
  let x=xs[i],d=start+(j-pad)*8,y=rows[j][i],l=Math.max(0,i-1),r=Math.min(xs.length-1,i+1);
  let cavity=clamp((rows[j][l]+rows[j][r]+rows[j+1][i]+rows[j-1][i]-4*y)/22,0,1);
  let shade=0;
  for(let k of [1,2,4,8,14])shade=Math.max(shade,smooth((sample(x-.45/.38*8*k,j-k)-y-.82/.38*8*k+2)/12));
  return {p:[x,y,-d],n:unit([(rows[j][l]-rows[j][r])/(xs[r]-xs[l]),1,(rows[j+1][i]-rows[j-1][i])/16]),c:tint(terrainColor(x,d,y),(1-cavity*.18)*(1-shade*.24))};
 };
 let prev=xs.map((_,i)=>vert(i,pad));
 for(let j=pad+1;j<=pad+40;j++){
  let next=xs.map((_,i)=>vert(i,j));
  for(let i=0;i<xs.length-1;i++){
   let a=prev[i],b=prev[i+1],c=next[i+1],e=next[i];
   m.tri(a.p,b.p,c.p,[a.c,b.c,c.c],[a.n,b.n,c.n]);m.tri(a.p,c.p,e.p,[a.c,c.c,e.c],[a.n,c.n,e.n]);
  }
  prev=next;
 }
 let road=new Mesh();
 function rp(d,off,up){return [center(d)+off*roadScale(d),base(d)+up,-d]}
 function strip(d,e,l,r,h,col){road.quad(rp(d,l,h),rp(d,r,h),rp(e,r,h),rp(e,l,h),col)}
 for(let d=start;d<start+320;d+=4){
  strip(d,d+4,-5.7,5.7,.14,tint(sand,.86));
  strip(d,d+4,-4.25,4.25,.20,asphalt);
  strip(d,d+4,-4.02,-3.89,.225,white);strip(d,d+4,3.89,4.02,.225,white);
  if(((d-start)/4)%3===0)strip(d,d+2.3,-.075,.075,.23,white);
  if(location.hash!=="#umling"&&d>=0&&d<1700){strip(d,d+4,-8.6,-5.9,.28,color('#918a79'));strip(d,d+4,5.9,8.6,.28,color('#918a79'))}
 }
 // Broken, slightly wandering rubber deposits follow the road surface.
 for(let d=start+7;d<start+275;d+=31+rand()*38){
  if(d<0||d>END-35)continue;
  let lane=(rand()<.5?-1:1)*(.8+rand()*1.5),len=9+rand()*23;
  for(let j=0;j<len-2;j+=2){
   let a=d+j,b=a+2,off=lane+.07*Math.sin(j*.31),next=lane+.07*Math.sin((j+2)*.31);
   let w=.025+.035*Math.sin(j/len*Math.PI),co=tint(asphalt,.70+rand()*.13);
   road.quad(rp(a,off-w,.214),rp(a,off+w,.214),rp(b,next+w,.214),rp(b,next-w,.214),co);
  }
 }
 let props=new Mesh();
 for(let d=start+4;d<start+320;d+=8){
  if(d<0||d>END+100)continue;
  for(let side of [-1,1]){
   let x=center(d)+side*5.1*roadScale(d),y=base(d),z=-d;
   if(d>180&&Math.floor(d/8)%2===0){props.box([x,y+.48,z],[.13,.95,.13],white);props.box([x,y+.77,z],[.15,.22,.15],color('#353c3e'))}
   if(d>380&&(side===1||routeD(d)>1050)){
    let xx=center(d+8)+side*5.1*roadScale(d+8),yy=base(d+8),zz=-d-8;
    let profile=[[0,.53],[-side*.055,.60],[side*.035,.68],[-side*.055,.76],[0,.82]];
    for(let k=0;k<profile.length-1;k++){
     let [a,b]=profile[k],[c,e]=profile[k+1];
     props.quad([x+a,y+b,z],[xx+a,yy+b,zz],[xx+c,yy+e,zz],[x+c,y+e,z],steel);
    }
    props.box([x,y+.39,z],[.10,.78,.13],steel);
    if(Math.floor(d/8)%4===0)props.box([x-side*.065,y+.72,z],[.035,.09,.11],color('#dfc18b'));
   }
  }
 }
 for(let k=0;k<180;k++){
  let d=start+rand()*320;if(d<0||d>END+150)continue;
  let side=rand()<.5?-1:1,dist=9+Math.pow(rand(),1.5)*155,x=center(d)+side*dist,y=ground(x,d)-.3,z=-d;
  if(d>12000&&rand()<.58)continue;
  if(d<12000&&dist>14&&rand()>(d/18000)){
   let h=3+rand()*6,co=tint(pine,.8+rand()*.5);
   props.tube([x,y,z],[x,y+h*.65,z],h*.032,h*.018,bark,5);
   // Irregular branch tiers give the conifers a broken, natural outline.
   for(let j=0;j<5;j++){
    let yy=y+h*(.24+j*.14),r=h*(.25-j*.039),top=[x+Math.sin(d+j)*r*.12,yy+h*.30,z];
    let edge=[];
    for(let i=0;i<10;i++){
     let a=i*Math.PI/5+j*.53,rr=r*(i%2?.70:1.03)*(.83+rand()*.28);
     edge.push([x+Math.cos(a)*rr,yy+(i%2?.10:-.05)*r,z+Math.sin(a)*rr]);
    }
    for(let i=0;i<10;i++)props.tri(edge[i],edge[(i+1)%10],top,tint(co,.86+rand()*.24));
   }
  }else{
   let s=.3+rand()*1.9;props.ball([x,y+.12,z],[s,s*(.45+rand()*.5),s*.75],tint(rock,.8+rand()*.5),5,3);
  }
 }
 // Exposed bedrock and scree in the high valleys.
 if(start+320>6500){
  function outcrop(x,d,size){
   let y=ground(x,d)-size*.57,z=-d,points=[],middle=[],tops=[],stretch=.55+rand()*.48;
   for(let j=0;j<7;j++){let a=j*Math.PI*2/7,r=size*(.56+rand()*.58);
    points.push([x+Math.cos(a)*r,y,z+Math.sin(a)*r*stretch]);
    middle.push([x+Math.cos(a)*r*.91+size*.06,y+size*(.45+rand()*.26),z+Math.sin(a)*r*stretch*.91]);
    tops.push([x+Math.cos(a)*r*.49+size*.22,y+size*(.82+rand()*.42),z+Math.sin(a)*r*stretch*.49]);
   }
   let tip=[x+size*.28,y+size*1.16,z-size*.07],co=tint(rock,.83+rand()*.28);
   for(let j=0;j<7;j++){let k=(j+1)%7;
    props.quad(points[j],points[k],middle[k],middle[j],tint(co,.86));
    props.tri(middle[j],middle[k],tops[k],co);props.tri(middle[j],tops[k],tops[j],co);props.tri(tops[j],tops[k],tip,co)}
  }
  for(let d=Math.max(6500,start+10);d<Math.min(END+100,start+320);d+=28)for(let side of [-1,1]){
   let x=center(d)+side*(45+rand()*175),size=2+rand()*5;
   outcrop(x,d,size);
   for(let k=0;k<3;k++)outcrop(x+(rand()-.5)*size*3,d+(rand()-.5)*size*3,.6+rand()*size*.42);
  }
  // Long, tilted slabs break up the exposed slopes above the road.
  for(let d=Math.max(6500,start+20);d<Math.min(END,start+320);d+=55)for(let side of [-1,1]){
   let x=center(d)+side*(90+rand()*210),size=5+rand()*9;
   for(let k=0;k<4;k++){
    let xx=x+side*k*size*.68,dd=d+k*size*.42,y=ground(xx,dd)-size*.63,z=-dd;
    let a=[xx-size*.48,y,z-size*.72],b=[xx+size*.44,y,z-size*.65],
        c=[xx+size*.48,y,z+size*.74],e=[xx-size*.42,y,z+size*.65];
    let u=[xx+side*size*.26,y+size*(.9+rand()*.35),z-size*.48],
        v=[xx+side*size*.30,y+size*(.8+rand()*.3),z+size*.40];
    let col=tint(rock,.9+rand()*.22);
    props.quad(a,b,u,u,col);props.quad(b,c,v,u,tint(col,.92));
    props.quad(c,e,v,v,col);props.quad(e,a,u,v,tint(col,1.08));
   }
  }
 }
 if(location.hash!=="#umling"&&start<=1700&&start+320>0){
  for(let d=Math.max(8,start+8);d<Math.min(1700,start+320);d+=17)for(let side of [-1,1]){
   let x=center(d)+side*(15+rand()*7),y=base(d),z=-d,h=5+rand()*11,w=5+rand()*4;
   let wall=color(['#ab8d75','#bb9d82','#998a79','#c2aa91'][Math.floor(rand()*4)]);
   props.box([x,y+h/2,z],[w,h,8],wall);props.box([x,y+h+.15,z],[w+.4,.3,8.4],rock);
   for(let yy=2;yy<h-1;yy+=2.4)for(let zz=-2.6;zz<=2.7;zz+=2.6)props.box([x-side*(w/2+.025),y+yy,z+zz],[.06,1.15,1.5],color('#435b64'));
   for(let yy=2;yy<h-1;yy+=2.4){
    props.box([x,y+yy-.70,z],[w+.12,.12,8.12],tint(wall,.83));
    for(let xx=-w/2+1;xx<w/2-.4;xx+=1.7)props.box([x+xx,y+yy,z+4.03],[1.05,1.18,.06],color('#49616a'));
   }
   props.box([x,y+h+.55,z],[w*.45,.8,3],tint(wall,.85));
   let lx=center(d)+side*7.7;
   props.tube([lx,y,z],[lx,y+5.6,z],.095,.065,steel,7);
   props.tube([lx,y+5.6,z],[lx-side*1.15,y+5.9,z],.06,.05,steel,6);
   props.box([lx-side*1.18,y+5.87,z],[.62,.13,.27],white);
   if(Math.floor(d/17)%2===0){
    let tx=center(d)+side*11.5,ty=base(d);
    props.tube([tx,ty,z],[tx,ty+3.5,z],.16,.09,bark,7);
    props.ball([tx,ty+4.2,z],[1.05,1.25,1.05],color('#557449'),10,6);
    for(let j=0;j<6;j++){let a=j*Math.PI/3,dx=Math.cos(a)*.85,dz=Math.sin(a)*.85,yy=ty+3.3+(j%2)*.6;
     props.tube([tx,ty+2.5,z],[tx+dx,yy,z+dz],.07,.035,bark,5);
     props.ball([tx+dx,yy,z+dz],[.78,.90,.78],color(j%2?'#637e4b':'#4d7046'),8,5);
    }
   }
  }
 }
 for(let [r,name] of [[160,'NORTH DELHI'],[420,'CHANDIGARH'],[730,'BILASPUR'],[1050,'MANALI'],[1300,'KEYLONG'],[1600,'JISPA'],[1900,'SARCHU'],[2400,'LEH']]){
  let d=r*10;
  if(d>=start&&d<start+320)placeSign(props,d,name);
 }
 for(let d of [14200,18700,22200])if(d>=start&&d<start+320)flags(moving,d);
 // Match the actual terrain triangles so plants stay rooted on slopes.
 function plantY(x,d){
  let j=pad+Math.floor((d-start)/8),v=(d-start)/8-Math.floor((d-start)/8);
  let lo=0,hi=xs.length-1;
  while(hi-lo>1){let mid=(lo+hi)>>1;if(xs[mid]>x)hi=mid;else lo=mid}
  let u=clamp((x-xs[lo])/(xs[hi]-xs[lo]),0,1);
  let a=rows[j][lo],b=rows[j][hi],c=rows[j+1][hi],e=rows[j+1][lo];
  return u>=v?a+(b-a)*u+(c-b)*v:a+(c-e)*u+(e-a)*v;
 }
 // Patchy meadow grasses, herbs and low alpine plants extend into the valley.
 for(let k=0;k<2200;k++){
  let d=start+rand()*320;if(d<0||d>=END)continue;
  let side=rand()<.5?-1:1,near=k<1800;
  let offset=k<1100?7.2+rand()*28:near?25+Math.pow(rand(),1.35)*65:85+rand()*155;
  if(d<1700&&offset<27)continue;
  if(d>6000&&d<16600&&Math.abs(side*offset-33)<7)continue;
  let x=center(d)+side*offset*roadScale(d);
  if(Math.abs(x)>470||noise(x*.055,d*.055)<.24)continue;
  let y=plantY(x,d)-.045,z=-d,h=.19+rand()*.52;
  let dry=smooth((routeD(d)-750)/1000);
  let co=grass.map((v,i)=>mix(v,sand[i],dry*.75));
  let blades=near?4+Math.floor(rand()*3):3;
  for(let j=0;j<blades;j++){
   let a=j*2.399+rand()*.6,dx=Math.cos(a),dz=Math.sin(a);
   let bx=x+dx*.045,bz=z+dz*.045,hh=h*(.65+rand()*.55);
   let left=[bx-dz*.023,y,bz+dx*.023],right=[bx+dz*.023,y,bz-dx*.023];
   let tip=[bx+dx*hh*.42+.035,y+hh,bz+dz*hh*.42];
   moving.tri(left,right,tip,[tint(co,.58),tint(co,.64),tint(co,.95+rand()*.28)]);
  }
  if(near&&k%14===0&&offset>13){
   let shrub=tint(co,.75);
   for(let j=0;j<3;j++){
    let dx=(rand()-.5)*.65,dz=(rand()-.5)*.65;
    props.ball([x+dx,y+.16,z+dz],[.24,.22+rand()*.18,.26],shrub,6,3);
   }
  }
  if(near&&k%19===0&&dry<.78){
   let bloom=color(k%2?'#e1b957':'#a68cce'),top=y+h*.85;
   for(let j=0;j<5;j++){
    let a=j*Math.PI*2/5,b=a+.8;
    moving.tri([x,top-.025,z],[x+Math.cos(a)*.07,top,z+Math.sin(a)*.07],
     [x+Math.cos(b)*.07,top,z+Math.sin(b)*.07],bloom);
   }
  }
 }
 if(start<=16000&&start+320>6000){
  let water=color('#558b95'),foam=color('#a3b8b3');
  for(let d=Math.max(6000,start);d<Math.min(16600,start+320);d+=4){
   let rx=v=>center(v)+33+4*Math.sin(v/65),wy=(xx,v)=>ground(xx,v)+.85;
   let x=rx(d),xx=rx(d+4),a=[x-3,wy(x-3,d),-d],b=[x+3,wy(x+3,d),-d],c=[xx+3,wy(xx+3,d+4),-d-4],e=[xx-3,wy(xx-3,d+4),-d-4];
   waterMesh.quad(a,b,c,e,tint(water,.9+rand()*.18));
   if(rand()<.30){let s=.2+rand()*.55;props.ball([x,wy(x,d)+.02,-d],[s*1.5,.025,s*.24],foam,6,3)}
  }
 }
 if(start<=END-20&&start+320>END-20){
  let d=END-20,x=center(d),y=base(d),z=-d;
  for(let side of [-1,1]){props.box([x+side*6.5,y+2.8,z],[1.6,5.6,2.1],rock);props.box([x+side*6.5,y+5.5,z],[2.0,.4,2.4],sand)}
  props.box([x,y+6,z],[15,1.1,2.4],rock);props.box([x,y+6.65,z],[15.8,.25,2.7],sand);
 }
 addLandmarks(props,waterMesh,start,landform);
 let result={start,terrain:upload(m),road:upload(road),props:upload(props),moving:upload(moving),water:upload(waterMesh),landform:upload(landform)};
 seed=savedSeed;return result;
}
// Keep the nearby terrain on the GPU as the expedition advances.
function ensureWorld(d){
 let current=Math.floor((d+160)/320)*320-160;
 for(let i=chunks.length-1;i>=0;i--){
  let ch=chunks[i];
  if(ch.start<current-640||ch.start>current+1920){
   for(let mesh of [ch.terrain,ch.road,ch.props,ch.moving,ch.water,ch.landform])for(let key of ['p','n','c'])gl.deleteBuffer(mesh[key]);
   chunks.splice(i,1);
  }
 }
 let wanted=[current,current+320,current-320,current+640,current+960,current+1280,current+1600];
 let missing=wanted.find(v=>v>=-160&&v<END+160&&!chunks.some(ch=>ch.start===v));
 if(missing!==undefined)chunks.push(createWorldChunk(missing));
}
function wheelMesh(){
 let m=new Mesh(),rubber=matColor(color('#242729'),3),tread=matColor(color('#323537'),3),
     metal=matColor(color('#a4a9a6'),2),dark=matColor(color('#41494a'),2),rim=matColor(color('#b08b52'),2);
 m.ring([0,0,0],.317,.063,rubber,64,12);m.ring([0,0,0],.264,.016,rim,56,7);
 m.tube([-.12,0,0],[.12,0,0],.073,.073,dark,12);
 m.tube([-.04,0,0],[.04,0,0],.11,.11,metal,12);
 // Perforated brake rotor and its carrier.
 m.ring([-.075,0,0],.166,.017,metal,32,5);
 for(let i=0;i<12;i++){
  let a=i*Math.PI/6;
  m.tube([-.075,Math.cos(a+.13)*.095,Math.sin(a+.13)*.095],
         [-.075,Math.cos(a)*.158,Math.sin(a)*.158],.012,.011,dark,5);
 }
 for(let i=0;i<36;i++){let a=i*Math.PI/18,side=i%2?1:-1;
  m.tube([side*.033,Math.cos(a+side*.22)*.072,Math.sin(a+side*.22)*.072],
         [side*.013,Math.cos(a)*.255,Math.sin(a)*.255],.0045,.0045,metal,5);
 }
 // Knobby tread and a valve make rotation visible at low speeds.
 for(let i=0;i<42;i++)for(let side of [-1,1]){
  let a=i*Math.PI/21,b=a+side*.055;
  m.tube([side*.009,Math.cos(a)*.378,Math.sin(a)*.378],
         [side*.052,Math.cos(b)*.357,Math.sin(b)*.357],.004,.004,tread,5);
 }
 m.tube([0,.18,0],[0,.23,0],.012,.012,color('#d8a23e'),6);
 return upload(m);
}
const wheel=wheelMesh();
