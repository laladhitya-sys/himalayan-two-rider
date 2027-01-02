/* Procedural world and WebGL renderer. Coordinates are in metres. */
'use strict';
const $=id=>document.getElementById(id), canvas=$('world');
const gl=canvas.getContext('webgl',{antialias:true,alpha:false,powerPreference:'high-performance'});
if(!gl){document.body.innerHTML='<div style="padding:40px;color:#16252b">This game needs WebGL. Enable hardware acceleration in your browser.</div>';throw Error('WebGL unavailable')}
const V=(x,y,z)=>[x,y,z], add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], unit=a=>mul(a,1/(Math.hypot(...a)||1));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), mix=(a,b,t)=>a+(b-a)*t, smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
let seed=82461;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function hash(x,y){let h=Math.imul(x,374761393)+Math.imul(y,668265263);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295}
function noise(x,y){let a=Math.floor(x),b=Math.floor(y),u=smooth(x-a),v=smooth(y-b);return mix(mix(hash(a,b),hash(a+1,b),u),mix(hash(a,b+1),hash(a+1,b+1),u),v)}
function fb(x,y){return noise(x,y)*.55+noise(x*2.1+13,y*2.1)*.27+noise(x*4.3,y*4.3+9)*.13+noise(x*8.7,y*8.7)*.05}
const END=24000;
const routeD=d=>d/10;
const hairpins=[[13900,390],[18000,-410],[21200,390]];
const bridgeSites=[7100,8900,11000,15300,18600];
const tunnelSites=[14380,20250],tunnelLength=280;
const elevationProfile=[[0,0],[1600,4],[4200,15],[7300,50],[10500,220],[13000,380],
 [16000,425],[19000,550],[21500,710],[24000,480]];
function center(d){
 let x=23*Math.sin(d/105)+42*Math.sin(d/245)+9*Math.sin(d/43)*smooth(d/350)
      +18*Math.sin(d/36)*smooth((d-8000)/4200)+7*Math.sin(d/18)*smooth((d-15000)/3500);
 for(let [at,amplitude] of hairpins){let t=(d-at)/100;if(Math.abs(t)<5)x+=amplitude*Math.exp(-t*t)}
 return x;
}
function roadSlope(d){return (center(d+.1)-center(d-.1))/.2}
function roadScale(d){return Math.hypot(1,roadSlope(d))}
function base(d){
 let k=0;while(k<elevationProfile.length-2&&d>elevationProfile[k+1][0])k++;
 let [a,h]=elevationProfile[k],[b,j]=elevationProfile[k+1];
 return mix(h,j,smooth((d-a)/(b-a)))+1.2*Math.sin(d/61)*smooth(d/300);
}
function ground(x,d){
 let side=Math.abs(x-center(d))/roadScale(d),rise=mix(.24,1,smooth((routeD(d)-130)/650));
 let wx=x+38*(noise(x/230+4,d/230)-.5),wd=d+48*(noise(x/210,d/210+9)-.5);
 let broad=fb(wx/290+11,wd/340+3);
 let fold=2*noise(wx/175+8,wd/205+4)-1;
 let ridge=clamp((1-Math.sqrt(fold*fold+.065))/.745,0,1);
 let spur=1-Math.abs(2*noise(wx/65+17,wd/79+2)-1);
 let crag=1-Math.abs(2*noise(wx/26+3,wd/33+12)-1);
 let splinter=1-Math.abs(2*noise(wx/13+31,wd/19+6)-1);
 let channel=1-Math.abs(2*noise(wx/105+21,wd/24+8)-1);
 let erosion=Math.pow(channel,4)*smooth((side-65)/135)*14;
 let mountain=32+150*Math.pow(broad,1.5)+87*ridge*ridge+28*ridge*spur*spur+12*ridge*spur*crag+5*ridge*crag*splinter-erosion;
 let flank=smooth((side-32)/295);
 let farRange=smooth((d-END-160)/350)*(75+125*ridge*ridge+35*spur*ridge);
 let y=base(d)+mountain*flank*rise+farRange+(fb(x/24,d/28)-.5)*7*smooth((side-13)/45);
 // Transverse river beds pass below the road at the bridge sites.
 for(let at of bridgeSites){let along=Math.abs(d-at);if(along<30&&Math.abs(x-center(d))<115){
  let cut=(1-smooth((along-12)/18))*(1-smooth((Math.abs(x-center(d))-80)/35));
  y-=4.8*cut;
 }}
 return y;
}
function color(hex){let n=parseInt(hex.replace('#',''),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]}
function tint(c,k){return c.map(v=>clamp(v*k,0,1))}
class Mesh{
 constructor(){this.p=[];this.n=[];this.c=[]}
 tri(a,b,c,col,ns){let n=unit(cross(sub(b,a),sub(c,a)));[a,b,c].forEach((p,i)=>{this.p.push(...p);this.n.push(...(ns?ns[i]:n));this.c.push(...(Array.isArray(col[0])?col[i]:col))})}
 quad(a,b,c,d,col){this.tri(a,b,c,col);this.tri(a,c,d,col)}
 box(p,s,col){let [x,y,z]=p,[a,b,c]=s.map(v=>v/2);let q=[[x-a,y-b,z-c],[x+a,y-b,z-c],[x+a,y+b,z-c],[x-a,y+b,z-c],[x-a,y-b,z+c],[x+a,y-b,z+c],[x+a,y+b,z+c],[x-a,y+b,z+c]];for(let f of [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2],[0,1,5,4]])this.quad(...f.map(i=>q[i]),col)}
 tube(a,b,r,s,col,n=8){let axis=unit(sub(b,a)),u=unit(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0])),v=cross(axis,u);for(let i=0;i<n;i++){let t=i*2*Math.PI/n,t2=(i+1)*2*Math.PI/n;let e=add(mul(u,Math.cos(t)),mul(v,Math.sin(t))),f=add(mul(u,Math.cos(t2)),mul(v,Math.sin(t2)));this.quad(add(a,mul(e,r)),add(a,mul(f,r)),add(b,mul(f,s)),add(b,mul(e,s)),col)}}
 ball(p,s,col,n=10,m=6){let point=(i,j)=>{let t=i*2*Math.PI/n,h=-Math.PI/2+j*Math.PI/m;return [p[0]+s[0]*Math.cos(h)*Math.cos(t),p[1]+s[1]*Math.sin(h),p[2]+s[2]*Math.cos(h)*Math.sin(t)]};let normal=q=>unit(q.map((v,k)=>(v-p[k])/(s[k]*s[k])));for(let j=0;j<m;j++)for(let i=0;i<n;i++){let a=point(i,j),b=point(i,j+1),c=point(i+1,j+1),d=point(i+1,j);this.tri(a,b,c,col,[normal(a),normal(b),normal(c)]);this.tri(a,c,d,col,[normal(a),normal(c),normal(d)])}}
 ring(p,r,t,col,n=24,m=6){let point=(i,j)=>{let a=i*2*Math.PI/n,b=j*2*Math.PI/m;return [p[0]+t*Math.sin(b),p[1]+(r+t*Math.cos(b))*Math.cos(a),p[2]+(r+t*Math.cos(b))*Math.sin(a)]};for(let i=0;i<n;i++)for(let j=0;j<m;j++)this.quad(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),col)}
}
function shader(type,src){let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
function program(v,f){let p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,v));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,f));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p}
const scene=program(
'attribute vec3 aP; attribute vec3 aN; attribute vec3 aC; uniform mat4 uVP; uniform mat4 uModel; uniform vec3 uEye; varying vec3 vC; varying vec3 vN; varying float vD; varying vec3 vP; void main(){vec4 p=uModel*vec4(aP,1.);vP=p.xyz;vN=mat3(uModel)*aN;vC=aC;vD=distance(p.xyz,uEye);gl_Position=uVP*p;}',
'precision mediump float; varying vec3 vC; varying vec3 vN; varying float vD; varying vec3 vP; void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;float sun=max(dot(n,normalize(vec3(-.45,.82,.38))),0.);float sky=.48+.14*max(n.y,0.);vec3 c=vC*(sky+sun*.55);float fog=1.-exp(-vD*vD*.00000062);c=mix(c,vec3(.68,.79,.84),clamp(fog,0.,.92));gl_FragColor=vec4(c,1.);}'
);
const sky=program('attribute vec2 a; varying vec2 uv; void main(){uv=a;gl_Position=vec4(a, .9999,1.);}',
'precision mediump float; varying vec2 uv; uniform float aspect; uniform float shift; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*4375.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);} void main(){float y=uv.y;vec3 c=mix(vec3(.71,.81,.85),vec3(.22,.48,.69),smoothstep(-.12,1.0,y));vec2 p=vec2(uv.x*aspect*2.+shift,uv.y*5.);float cloud=n(p)*.55+n(p*2.1)*.28+n(p*4.3)*.17;float a=smoothstep(.58,.82,cloud)*smoothstep(.0,.55,y)*.42;c=mix(c,vec3(.93,.93,.88),a);float sun=exp(-length((uv-vec2(.66,.67))*vec2(aspect,1.))*15.);c+=vec3(1.,.78,.42)*sun*.6;gl_FragColor=vec4(c,1.);}'
);
function upload(m){let o={count:m.p.length/3};for(let [k,arr] of [['p',m.p],['n',m.n],['c',m.c]]){o[k]=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,o[k]);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.STATIC_DRAW)}return o}
const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
function model(x,y,z,yaw=0,roll=0){let c=Math.cos(yaw),s=Math.sin(yaw),r=Math.cos(roll),t=Math.sin(roll);return [c*r,t,-s*r,0,-c*t,r,s*t,0,s,0,c,0,x,y,z,1]}
function mm(a,b){let o=Array(16).fill(0);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o}
function view(eye,target){let z=unit(sub(eye,target)),x=unit(cross([0,1,0],z)),y=cross(z,x);return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]}
function proj(aspect,fov=65){let f=1/Math.tan(fov*Math.PI/360),near=.12,far=2400;return [f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0]}

