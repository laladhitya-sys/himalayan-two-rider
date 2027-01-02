/* Physically inspired lighting, surface shading and a local directional shadow map. */
const SUN_DIR=unit([-.28,.26,-.93]);
const detailedScene=program(`
 attribute vec3 aP,aN,aC;
 uniform mat4 uVP,uModel,uLightVP;
 uniform vec3 uEye;
 uniform float uSurface,uTime;
 varying vec3 vC,vN,vP,vLocal;
 varying float vD;
 varying vec4 vLight;
 void main(){
  vec3 pos=aP;
  if(uSurface>3.5&&uSurface<4.5){
   pos.x+=.055*sin(aP.z*1.9+uTime*2.1+aP.y*2.);
   pos.z+=.025*sin(aP.x*2.+uTime*1.7);
  }
  vec4 p=uModel*vec4(pos,1.);
  vLocal=aP;vP=p.xyz;vN=mat3(uModel)*aN;vC=aC;
  vD=distance(p.xyz,uEye);vLight=uLightVP*p;
  gl_Position=uVP*p;
 }`,`
 precision highp float;
 varying vec3 vC,vN,vP,vLocal;
 varying float vD;
 varying vec4 vLight;
 uniform vec3 uEye,uSun,uLamp,uLampDir;
 uniform float uSurface,uTime,uShadowEnabled,uShadowTexel,uCockpit,uHighBeam,uFogLamps;
 uniform sampler2D uShadowMap,uDecal;
 uniform vec3 uGrade; uniform float uNight;
 float hash(vec2 p){
  vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
 }
 float noise2(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 vec3 aces(vec3 x){
  return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
 }
 float shadowAmount(vec3 n){
  if(uShadowEnabled<.5||uCockpit>.5)return 1.;
  vec3 q=vLight.xyz/vLight.w*.5+.5;
  if(q.x<.01||q.x>.99||q.y<.01||q.y>.99||q.z<0.||q.z>1.)return 1.;
  float bias=max(.00032,.0010*(1.-max(dot(n,uSun),0.)));
  float lit=0.;
  if(uShadowTexel>.0015){
   for(int x=-1;x<=1;x+=2)for(int y=-1;y<=1;y+=2){
    vec4 ds=texture2D(uShadowMap,q.xy+vec2(float(x),float(y))*uShadowTexel*.75);
    lit+=step(q.z-bias,dot(ds,vec4(1./16777216.,1./65536.,1./256.,1.)));
   }
   return lit*.25;
  }
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
   vec4 depthSample=texture2D(uShadowMap,q.xy+vec2(float(x),float(y))*uShadowTexel*1.35);
   float depth=dot(depthSample,vec4(1./16777216.,1./65536.,1./256.,1.));
   lit+=step(q.z-bias,depth);
  }
  return lit/9.;
 }
 void main(){
  if(uSurface>6.5){
   vec2 q=vec2((abs(vLocal.x)-.68)/.11,(vLocal.y+.10)/.061);
   float ridge=.05+.23*noise2(vec2(q.x*4.,q.x*2.+3.));
   vec3 sky=mix(vec3(.73,.65,.51),vec3(.34,.49,.62),clamp(q.y,0.,1.));
   vec3 land=mix(vec3(.24,.28,.24),vec3(.40,.39,.32),noise2(q*7.));
   gl_FragColor=vec4(mix(land,sky,smoothstep(ridge-.025,ridge+.025,q.y)),1.);return;
  }
  if(uSurface>5.5){gl_FragColor=vec4(vC*1.45,.88);return;}
  if(uSurface>2.5&&uSurface<3.5){
   float r=length(vec2(vLocal.x/.62,vLocal.z/1.35));
   gl_FragColor=vec4(.025,.035,.04,(1.-smoothstep(.45,1.,r))*.48);return;
  }
  vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;
  vec3 base=vC;float metallic=0.,rough=.72,coat=0.,tank=0.,emission=0.;
  if(base.r<-6.){base.r=-base.r-6.;emission=1.;rough=.19;}
  else if(base.r<-5.){base.r=-base.r-5.;metallic=.25;rough=.12;coat=1.;}
  else if(base.r<-3.){base.r=-base.r-3.;metallic=.24;rough=.15;coat=1.;tank=1.;}
  else if(base.r<0.){base.r=-base.r-1.;metallic=.24;rough=.15;coat=1.;}
  else if(base.g<0.){base.g=-base.g-1.;metallic=.86;rough=.22;}
  else if(base.b<0.){base.b=-base.b-1.;rough=.86;}
  base=max(base,vec3(0.));
  if(tank>.5&&abs(vLocal.x)>.105){
   float u=(.035-vLocal.z)/.55;
   if(vLocal.x<0.)u=1.-u;
   float v=(vLocal.y-.815)/.15;
   if(u>0.&&u<1.&&v>0.&&v<1.){
    vec4 decal=texture2D(uDecal,vec2(u,v));
    base=mix(base,decal.rgb,decal.a);metallic=mix(metallic,.45,decal.a);
   }
  }
  if(uSurface>4.5){
   vec2 p=vP.xz;
   float ripple=sin(p.y*3.+uTime*2.+noise2(p*.65)*5.)*.5+.5;
   base=mix(vec3(.20,.34,.37),vec3(.58,.68,.67),pow(ripple,12.)*.7);
   metallic=.25;rough=.17;
  }
  vec2 p=vP.xz;
  if(uSurface>1.5&&uSurface<2.5){
   float fade=1.-smoothstep(16.,75.,vD);
   float grain=hash(floor(p*95.))-.5;
   float grit=noise2(p*2.8)-.5;
   float damp=smoothstep(.59,.82,noise2(p*.085)*.7+noise2(p*.31)*.3);
   base*=1.+grit*.17+grain*.32*fade;
   if(dot(base,vec3(.333))>.48)base*=.89+.11*noise2(p*8.);
   n=normalize(n+vec3(grain*.12*fade,0.,(noise2(p*9.)-.5)*.12*fade));
   rough=mix(.90,.23,damp);metallic=damp*.12;
   base*=1.-damp*.19;
  }else if(uSurface>.5&&uSurface<1.5){
   vec2 strata=vec2(vP.x+vP.z*.41,vP.y*2.2);
   float rocky=1.-smoothstep(.65,.93,n.y);
   float grit=noise2(strata*.14)*.55+noise2(strata*.48)*.30+noise2(strata*1.7)*.15;
   float layers=sin(vP.y*.72+vP.x*.055+vP.z*.035+noise2(strata*.045)*9.);
   base*=1.+(grit-.5)*.50*rocky+layers*.065*rocky+(noise2(p*.37)-.5)*.16;
   float snowZone=smoothstep(15500.,22500.,-vP.z);
   float snowHeight=mix(1250.,450.,snowZone);
   float snowLine=smoothstep(snowHeight,snowHeight+55.,vP.y+noise2(p*.033)*25.+noise2(p*.13)*9.);
   float cover=snowLine*smoothstep(.40,.76,n.y+noise2(p*.075)*.10);
   base=mix(base,vec3(.86,.89,.89),cover);
  }
  if(uSurface<.5&&uCockpit<.5){float g=noise2(vLocal.xy*230.+vLocal.z*170.),w=noise2(vLocal.yz*38.+vLocal.x*21.);
   if(metallic<.1){base*=.86+.2*g+.14*w;n=normalize(n+(vec3(g,w,noise2(vLocal.zx*60.))-.5)*.28);}
   else{base*=.96+.08*g;rough+=.1*w;}
   base=mix(base,vec3(.24,.19,.13),(1.-smoothstep(.2,.75,vLocal.y))*w*.35);}
  vec3 V=normalize(uEye-vP),L=normalize(uSun),H=normalize(V+L);
  float nl=max(dot(n,L),0.),nv=max(dot(n,V),.001),nh=max(dot(n,H),0.);
  float vh=max(dot(V,H),0.),a=max(.045,rough*rough),a2=a*a;
  float den=nh*nh*(a2-1.)+1.;
  float D=a2/(3.14159*den*den);
  float k=(rough+1.)*(rough+1.)/8.;
  float G=nv/(nv*(1.-k)+k)*nl/(nl*(1.-k)+k);
  vec3 albedo=pow(clamp(base,0.,1.),vec3(2.2));
  vec3 F0=mix(vec3(.04),albedo,metallic);
  vec3 F=F0+(1.-F0)*pow(1.-vh,5.);
  vec3 spec=D*G*F/max(4.*nv*nl,.001);
  float sh=shadowAmount(n);
  if(uSurface>.5&&uSurface<1.5&&n.y>.55){float near=1.-smoothstep(20.,90.,vD);float patchy=noise2(p*.11);
    base=mix(base,base*vec3(1.22,1.02,.70),smoothstep(.5,.75,patchy));base*=1.+(noise2(p*7.)-.5)*.5*near+(noise2(p*1.3)-.5)*.25;albedo=pow(clamp(base,0.,1.),vec3(2.2));}
  if(uSurface>1.5&&uSurface<2.5){float crack=1.-smoothstep(.0,.025,abs(noise2(p*.9)-.5));base*=1.-.35*crack*step(.62,noise2(p*.07+4.));albedo=pow(clamp(base,0.,1.),vec3(2.2));}
  float cloud=1.;
  if(uSurface>.5&&uSurface<2.5)
   cloud=mix(.83,1.03,noise2(p*.004+vec2(uTime*.008,0.))*.7+.3);
  vec3 ambient=mix(vec3(.25,.22,.19),vec3(.43,.53,.68),n.y*.5+.5);
  vec3 sunColor=vec3(1.,.76,.49)*1.65;
  vec3 c=albedo*(1.-metallic)*ambient+
    ((1.-F)*(1.-metallic)*albedo/3.14159+spec)*sunColor*nl*sh*cloud*2.2;
  float fres=pow(1.-nv,5.);
  vec3 R=reflect(-V,n);
  vec3 env=mix(vec3(.20,.16,.12),vec3(.38,.49,.63),smoothstep(-.12,.19,R.y));
  env+=vec3(.48,.29,.12)*exp(-abs(R.y)*8.);
  env*=.82+.18*noise2(R.xz*9.);
  c+=env*mix(F0,vec3(.8),fres)*(.35+metallic*.65);
  c+=coat*env*(.09+.30*fres);
  c+=coat*vec3(1.,.83,.61)*pow(nh,110.)*sh*.8;
  if(uCockpit<.5){
   vec3 to=vP-uLamp;float dist=length(to);
   if(dist<65.&&dist>.12){
    vec3 ray=to/dist;float facing=dot(ray,uLampDir);
    float cone=smoothstep(mix(.982,.950,uHighBeam),mix(.996,.990,uHighBeam),facing);
    float fall=max(dot(n,-ray),0.)/(1.+dist*dist*.018);
    c+=albedo*vec3(1.,.86,.66)*cone*fall*mix(3.,12.,uHighBeam);
    float flatSpread=1.-smoothstep(.06,.21,abs(ray.y-uLampDir.y+.025));
    float fogCone=smoothstep(.88,.97,facing)*flatSpread;
    c+=albedo*vec3(1.,.74,.37)*fogCone*fall*uFogLamps*7.;
   }
  }
  c+=emission*albedo*1.2;
  float highMist=smoothstep(130.,600.,vP.y);
  float mistDrift=.72+.28*noise2(p*.012+vec2(uTime*.025,0.));
  float fog=1.-exp(-vD*vD*(.00000058+highMist*mistDrift*.0000011));
  vec3 fogColor=mix(vec3(.64,.49,.34),vec3(.58,.66,.70),highMist*.75);
  c=mix(c,fogColor,clamp(fog,0.,.94));
  c=aces(c*1.15);
  if(emission<.5){vec3 q=vP-uLamp;float l=length(q);float beam=smoothstep(.90,.985,dot(q/l,uLampDir))/(1.+l*l*.003);c=c*uGrade+albedo*vec3(1.,.9,.7)*beam*uNight*5.;}else c*=1.+uNight;
  gl_FragColor=vec4(pow(c,vec3(1./2.2)),1.);
 }`);

let sunShadow=null;
function initSunShadow(){
 let size=(devicePixelRatio>1.5||matchMedia('(pointer:coarse)').matches)?512:1024;
 let texture=gl.createTexture(),fb=gl.createFramebuffer(),depth=gl.createRenderbuffer();
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
 gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
 gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,size,size);
 gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
 let ready=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 if(!ready)return {ready:false,size,texture};
 let prog=program(`
  attribute vec3 aP;uniform mat4 uLightVP,uModel;
  void main(){gl_Position=uLightVP*uModel*vec4(aP,1.);}
 `,`
  precision highp float;
  void main(){
   vec4 enc=fract(gl_FragCoord.z*vec4(16777216.,65536.,256.,1.));
   enc-=enc.xxyz*vec4(0.,1./256.,1./256.,1./256.);
   gl_FragColor=enc;
  }`);
 return {ready,size,texture,fb,depth,prog,position:gl.getAttribLocation(prog,'aP'),
  vp:gl.getUniformLocation(prog,'uLightVP'),model:gl.getUniformLocation(prog,'uModel')};
}
function renderSunShadow(target,casters){
 if(!sunShadow)sunShadow=initSunShadow();
 let s=sunShadow,half=26,near=1,far=190;
 let ortho=[1/half,0,0,0,0,1/half,0,0,0,0,-2/(far-near),0,0,0,-(far+near)/(far-near),1];
 let lightVP=mm(ortho,view(add(target,mul(SUN_DIR,92)),target));
 s.matrix=lightVP;
 if(!s.ready)return;
 gl.bindFramebuffer(gl.FRAMEBUFFER,s.fb);gl.viewport(0,0,s.size,s.size);
 gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.depthMask(true);
 gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.useProgram(s.prog);gl.uniformMatrix4fv(s.vp,false,lightVP);
 let caster=(mesh,mat=identity)=>{
  if(!mesh||!mesh.count)return;
  gl.uniformMatrix4fv(s.model,false,mat);gl.bindBuffer(gl.ARRAY_BUFFER,mesh.p);
  gl.enableVertexAttribArray(s.position);gl.vertexAttribPointer(s.position,3,gl.FLOAT,false,0,0);
  gl.drawArrays(gl.TRIANGLES,0,mesh.count);
 };
 casters(caster);
 gl.disableVertexAttribArray(s.position);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,s.texture);
}
function bindSunLighting(uniforms,lamp,lampDir,tankTexture,high=false,fog=false){
 let s=sunShadow;
 gl.uniformMatrix4fv(uniforms.light,false,s?s.matrix:identity);
 gl.uniform3fv(uniforms.sun,SUN_DIR);gl.uniform3fv(uniforms.lamp,lamp);gl.uniform3fv(uniforms.lampDir,lampDir);
 gl.uniform1f(uniforms.shadowEnabled,s&&s.ready?1:0);
 gl.uniform1f(uniforms.texel,s?1/s.size:1);
 gl.uniform1f(uniforms.high,high?1:0);gl.uniform1f(uniforms.fog,fog?1:0);
 gl.uniform1i(uniforms.shadowMap,0);gl.uniform1i(uniforms.decal,1);
 gl.activeTexture(gl.TEXTURE0);if(s)gl.bindTexture(gl.TEXTURE_2D,s.texture);
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tankTexture);
 gl.activeTexture(gl.TEXTURE0);
}
