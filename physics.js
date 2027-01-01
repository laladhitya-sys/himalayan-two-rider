/* Simplified single-track motorcycle dynamics. Heading is measured from north. */
const roadHeading=d=>Math.atan((center(d+.1)-center(d-.1))/.2);
const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
const gearRatios=[0,530,370,280,220,180,155];
function shiftGear(s,direction){
 if(s.shiftTime>0)return false;
 let next=clamp(s.gear+direction,0,6);
 if(next===s.gear)return false;
 // Prevent a downshift from mechanically over-revving the engine.
 if(next>0&&1350+s.speed*gearRatios[next]>7900)return false;
 s.gear=next;s.shiftTime=.22;return true;
}
function rideStep(s,input,dt,cc){
 let remaining=clamp(dt,0,.05),crashed=false;
 while(remaining>0){
  let h=Math.min(remaining,1/120);remaining-=h;
  let v=s.speed,gas=input.gas?1:0,brake=input.brake?1:0;
  let direction=(input.right?1:0)-(input.left?1:0);
  s.steer=mix(s.steer,direction,1-Math.exp(-h*8));
  let offroad=s.offroad=Math.abs(s.off)>4.35;
  let coupledRpm=1350+v*gearRatios[s.gear];
  // The lower gears and neutral use a pulsed ignition cut at the redline.
  let limitRpm=s.gear===0?(s.rpm||1350):coupledRpm;
  s.limiter=!!(gas&&!brake&&s.gear<6&&(limitRpm>=7700||(s.limiter&&limitRpm>7350)));
  s.cutPhase=((s.cutPhase||0)+h)%.065;
  let cut=s.limiter&&s.cutPhase<.028;
  let power=s.gear===6?clamp((8500-coupledRpm)/1100,0,1):cut?0:1;
  let torque=clamp(1-Math.abs(coupledRpm-5100)/10500,.55,1);
  let drive=s.gear>0&&s.shiftTime<=0?(cc===450?6.8:5.8)*torque*power:0;
  let acceleration=brake?-10.5:gas?drive-.075*v-.0018*v*v:-.65-.025*v;
  if(offroad)acceleration-=1.8+v*.32;
  if(s.shiftTime>0){s.shiftTime=Math.max(0,s.shiftTime-h);if(gas&&!brake)acceleration-=3}
  v=s.speed=clamp(v+acceleration*h,0,cc===450?39:33);
  let speedFactor=smooth(v/5),maxLean=cc===450?.88:.80;
  let target=s.steer*maxLean*speedFactor*(offroad?.78:1);
  s.lean=mix(s.lean,target,1-Math.exp(-h*(cc===450?4.8:4.1)));
  // At road speeds, lateral acceleration comes from the lean angle.
  // At parking speeds, the steering geometry supplies the turn instead.
  let low=1-smooth((v-2)/5);
  let yawRate=mix(9.81*Math.tan(s.lean)/Math.max(v,2),
                  v*Math.tan(s.steer*.52)/1.65,low);
  if(offroad)yawRate*=.78;
  s.yawRate=yawRate;
  s.heading=wrapAngle(s.heading+yawRate*h);
  // Advance along the road's local tangent and measure offset across it.
  let tangent=roadHeading(s.d),scale=1/Math.cos(tangent);
  let curvature=wrapAngle(roadHeading(s.d+.5)-roadHeading(s.d-.5))/scale;
  let relative=wrapAngle(s.heading-tangent);
  s.d=clamp(s.d+v*Math.cos(relative)*h/(scale*Math.max(.3,1-curvature*s.off)),0,END);
  s.off+=v*Math.sin(relative)*h;
  if(Math.abs(s.off)>15){
   s.off=Math.sign(s.off)*10;s.speed=0;s.lean=0;s.steer=0;s.yawRate=0;
   s.heading=roadHeading(s.d);crashed=true;break;
  }
  let desired=s.gear===0?(gas&&!brake?(cut?7100:8150):1350):1350+v*gearRatios[s.gear];
  let response=s.gear===0?(desired>(s.rpm||1350)?7:4):12;
  s.rpm=mix(s.rpm||1350,clamp(desired,1350,8150),1-Math.exp(-h*response));
  s.wheelAngle=wrapAngle((s.wheelAngle||0)-v*h/.38);
 }
 return crashed;
}
