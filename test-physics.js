'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
let context={Math,clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),mix:(a,b,t)=>a+(b-a)*t,
 smooth:t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)},center:d=>.012*d*d,base:()=>0,roadScale:()=>1,END:2400};
let {rideStep,roadHeading,shiftGear}=vm.runInNewContext(fs.readFileSync(__dirname+'/physics.js','utf8')+'\n;({rideStep,roadHeading,shiftGear})',context);
function state(){return {d:0,off:0,speed:20,steer:0,heading:0,lean:0,rpm:1350,gear:1,shiftTime:0,yawRate:0}}
function simulate(s,input,seconds){for(let i=0;i<seconds*120;i++)rideStep(s,input,1/120,450)}
let straight=state();simulate(straight,{},.7);
assert.equal(straight.heading,0);assert.ok(straight.off< -1,'A bend must not steer the bike automatically');
let right=state();simulate(right,{right:true,gas:true},.5);assert.ok(right.lean>.5&&right.heading>0,'Right input banks and turns right');
let left=state();simulate(left,{left:true,gas:true},.5);assert.ok(left.lean<-.5&&left.heading<0,'Left input banks and turns left');
let bank=right.lean;simulate(right,{gas:true},.9);assert.ok(Math.abs(right.lean)<Math.abs(bank)*.2,'Lean recovers when released');
let brake=state();simulate(brake,{brake:true},1);assert.ok(brake.speed<11,'Braking reduces speed');
assert.ok(roadHeading(20)>0);
let shifted=state();shifted.speed=6;
assert.equal(shiftGear(shifted,1),true);assert.equal(shifted.gear,2);
assert.equal(shiftGear(shifted,-1),false,'Shift lockout prevents repeated shifts');
shifted.shiftTime=0;shifted.speed=20;
assert.equal(shiftGear(shifted,-1),false,'Unsafe downshifts are rejected');
let neutral=state();neutral.speed=0;assert.equal(shiftGear(neutral,-1),true);
simulate(neutral,{gas:true},.5);assert.equal(neutral.speed,0);assert.ok(neutral.rpm>4000);
simulate(neutral,{gas:true},2);assert.ok(neutral.rpm>7400&&neutral.rpm<8200,'Neutral revs reach the limiter');
simulate(neutral,{},1);assert.ok(neutral.rpm<1700&&!neutral.limiter,'Releasing the throttle drops the revs');
let lower=state();lower.gear=1;lower.speed=(7800-1350)/530;
rideStep(lower,{gas:true},1/120,450);assert.equal(lower.limiter,true,'First gear limits at redline');
let top=state();top.gear=6;top.speed=39;
rideStep(top,{gas:true},1/120,450);assert.equal(top.limiter,false,'Top gear has no ignition cut');
let rolling=state();rolling.gear=3;rideStep(rolling,{gas:true},1/120,450);
assert.ok(rolling.wheelAngle<0,'Wheels rotate with travel');
let low=state(),high=state();low.speed=high.speed=3;high.gear=6;
simulate(low,{gas:true},.5);simulate(high,{gas:true},.5);
assert.ok(low.speed-high.speed>1,'A tall gear pulls slowly at low RPM');
let straightContext={...context,center:()=>0};
let drivetrain=vm.runInNewContext(fs.readFileSync(__dirname+'/physics.js','utf8')+'\n;({rideStep,shiftGear})',straightContext);
let run=state();run.speed=0;
for(let i=0;i<60*120;i++){
 if(run.gear<6&&run.rpm>6800&&run.shiftTime<=0)drivetrain.shiftGear(run,1);
 drivetrain.rideStep(run,{gas:true},1/120,450);
}
assert.equal(run.gear,6,'A rider can shift through all six gears');
assert.ok(run.speed>32,'Correct shifts reach high road speed');
console.log('Passed: steering, lean, braking, shifting, neutral revs, redline and wheel rotation.');
