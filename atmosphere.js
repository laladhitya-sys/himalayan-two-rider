/* Directional sky dome with moving cloud layers and a warm horizon. */
const atmosphere=program(`
 attribute vec2 a;varying vec2 uv;
 void main(){uv=a;gl_Position=vec4(a,.9999,1.);}
`,`
 precision highp float;
 varying vec2 uv;
 uniform vec3 uRight,uUp,uForward,uEye,uSun;
 uniform float uAspect,uTime,uTanFov;
 uniform vec3 uGrade;
 float h(vec2 p){
  vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
 }
 float n(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);
 }
 float fbm(vec2 p){
  float v=0.,a=.52;mat2 r=mat2(.8,-.6,.6,.8);
  for(int i=0;i<5;i++){v+=a*n(p);p=r*p*2.04+vec2(7.1,13.4);a*=.49;}
  return v;
 }
 vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
 void main(){
  vec3 ray=normalize(uForward+uRight*uv.x*uAspect*uTanFov+uUp*uv.y*uTanFov);
  float y=ray.y,s=max(dot(ray,uSun),0.);
  float towards=pow(s,7.);
  vec3 horizon=mix(vec3(.52,.62,.68),vec3(1.25,.68,.30),.48+.52*towards);
  vec3 zenith=vec3(.14,.28,.49);
  vec3 col=mix(horizon,zenith,pow(clamp(y*1.25,0.,1.),.55));
  col+=vec3(1.,.58,.24)*(.42*pow(s,28.)+.40*pow(s,140.));
  col+=vec3(1.,.80,.49)*smoothstep(.9993,.9997,s)*3.;
  if(y>0.){
   vec2 p=ray.xz/max(y+.085,.085)*.72+uEye.xz*.0007+vec2(uTime*.025,uTime*.009);
   float broad=fbm(p*.55+vec2(12.,3.)),detail=fbm(p*1.8+vec2(broad*.75));
   float field=broad*.7+detail*.3;
   float density=smoothstep(.46,.71,field)*smoothstep(.012,.16,y);
   float edge=clamp((n(p*3.+.13)-n(p*3.-.13))*1.8,-.25,.25);
   vec3 cloud=mix(vec3(.49,.53,.57),vec3(1.05,.81,.54),clamp(towards*.65+edge+.3,0.,1.));
   col=mix(col,cloud,density*.84);
   float wisps=smoothstep(.62,.84,fbm(ray.xz/max(y+.11,.11)*1.9+vec2(uTime*.006,21.)));
   col=mix(col,vec3(1.,.88,.71),wisps*smoothstep(.15,.55,y)*.24);
  }
  col=mix(col,horizon,1.-smoothstep(-.12,.035,y));
  gl_FragColor=vec4(pow(aces(col),vec3(1./2.2))*uGrade,1.);
 }`);
