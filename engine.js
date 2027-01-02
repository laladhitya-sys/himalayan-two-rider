/* Four-stroke exhaust pulses, intake turbulence and air rush. */
let audioCtx=null,exhaustBus=null,exhaustFilter=null,intakeGain=null,windGain=null,driveNode=null,audioMaster=null;
let muted=false,exhaustSamples=[],audioState={active:false,rpm:1350,gas:false},nextFire=0,audioTimer=null,fireIndex=0,cutStart=0,wasLimiting=false;
function makeExhaustSample(ctx,variant){
 const rate=ctx.sampleRate,buffer=ctx.createBuffer(1,Math.floor(rate*.085),rate),out=buffer.getChannelData(0);
 let low=0,previous=0,seed=137+variant*997;
 const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/2147483648-1};
 let modes=[105+variant*2,213+variant*3,370+variant*5,620+variant*7,1100+variant*13];
 for(let i=0;i<out.length;i++){
  let t=i/rate,n=rand();low+=.23*(n-low);
  let hiss=n-previous;previous=n;
  let attack=1-Math.exp(-t*4200);
  let body=0;
  for(let j=0;j<modes.length;j++){
   let decay=[64,77,95,135,190][j],amp=[.26,.23,.17,.115,.075][j];
   body+=amp*Math.sin(2*Math.PI*modes[j]*t+[.1,.45,1.2,2.1,.6][j])*Math.exp(-t*decay);
  }
  let burst=(low*1.5+hiss*.19)*Math.exp(-t*(variant<4?260:160));
  let pressure=.30*Math.exp(-t*490)-.13*Math.exp(-t*170);
  let fade=Math.min(1,(out.length-i)/(rate*.008));
  out[i]=(body+burst+pressure)*attack*fade;
 }
 return buffer;
}
const VOICES={450:{cyl:1,rev:1,pitch:1,gain:1,tone:820},410:{cyl:1,rev:1,pitch:.85,gain:1.05,tone:600},
 230:{cyl:1,rev:1.15,pitch:1.28,gain:.85,tone:1100},250:{cyl:4,rev:2,pitch:1.9,gain:.42,tone:1900},1000:{cyl:4,rev:1.75,pitch:1.35,gain:.6,tone:1500}};
function scheduleExhaust(){
 if(!audioCtx||!exhaustBus)return;
 let ctx=audioCtx,now=ctx.currentTime,s=audioState;
 if(!s.active||muted||ctx.state!=='running'){nextFire=0;return}
 if(nextFire<now+.008||nextFire>now+.18)nextFire=now+.012;
 while(nextFire<now+.095){
  const voice=VOICES[s.cc]||VOICES[450];
  let firingRate=Math.max(10,s.rpm*voice.rev*voice.cyl/120),interval=1/firingRate;
  // Ignition cuts leave short gaps at the limiter.
  let cut=s.limiter&&((nextFire-cutStart)%.065)<.028;
  if(!cut){
   let src=ctx.createBufferSource(),gain=ctx.createGain();
   let variant=(fireIndex++*5+Math.floor(Math.random()*4))%4+(s.gas?4:0);
   src.buffer=exhaustSamples[variant];
   src.playbackRate.value=voice.pitch*(.97+Math.random()*.06);
   let load=s.gas?1:.48;
   gain.gain.value=(.72+Math.random()*.13)*load*voice.gain;
   src.connect(gain);gain.connect(exhaustBus);
   src.onended=()=>{src.disconnect();gain.disconnect()};
   src.start(nextFire);
  }
  nextFire+=interval*(1+(Math.random()-.5)*(s.rpm<2500?.035:.012));
 }
}
function audioStart(){
 try{
  if(audioCtx){if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});return}
  let Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
  let ctx=audioCtx=new Audio();
  exhaustSamples=Array.from({length:8},(_,i)=>makeExhaustSample(ctx,i));
  exhaustBus=ctx.createGain();exhaustBus.gain.value=.62;
  exhaustFilter=ctx.createBiquadFilter();exhaustFilter.type='lowpass';exhaustFilter.Q.value=.72;
  driveNode=ctx.createWaveShaper();let curve=new Float32Array(1024);
  for(let i=0;i<curve.length;i++)curve[i]=Math.tanh((i*2/(curve.length-1)-1)*1.8);
  driveNode.curve=curve;driveNode.oversample='2x';
  let highpass=ctx.createBiquadFilter();highpass.type='highpass';highpass.frequency.value=72;highpass.Q.value=.65;
  exhaustBus.connect(highpass);highpass.connect(exhaustFilter);exhaustFilter.connect(driveNode);
  let noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),data=noise.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  let src=ctx.createBufferSource();src.buffer=noise;src.loop=true;
  let intake=ctx.createBiquadFilter();intake.type='bandpass';intake.frequency.value=740;intake.Q.value=.7;
  intakeGain=ctx.createGain();intakeGain.gain.value=0;src.connect(intake);intake.connect(intakeGain);
  let wind=ctx.createBiquadFilter();wind.type='lowpass';wind.frequency.value=850;
  windGain=ctx.createGain();windGain.gain.value=0;src.connect(wind);wind.connect(windGain);
  let compressor=ctx.createDynamicsCompressor();compressor.threshold.value=-15;compressor.ratio.value=3.5;compressor.attack.value=.004;compressor.release.value=.13;
  for(let node of [driveNode,intakeGain,windGain])node.connect(compressor);
  compressor.connect(ctx.destination);audioMaster=compressor;src.start();
  audioTimer=setInterval(scheduleExhaust,25);
  if(ctx.state==='suspended')ctx.resume().catch(()=>{});
 }catch(e){console.warn('Audio unavailable',e)}
}
function makeBackfireBuffer(ctx,variant=0){
 let rate=ctx.sampleRate,buf=ctx.createBuffer(1,Math.floor(rate*.7),rate),data=buf.getChannelData(0);
 let low=0,mid=0,seed=743+variant*593;
 for(let i=0;i<data.length;i++){
  let t=i/rate;seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  let n=seed/2147483648-1;low+=.035*(n-low);mid+=.23*(n-mid);
  let attack=1-Math.exp(-t*6500),pressure=Math.sin(2*Math.PI*(62+variant*6)*t)*Math.exp(-t*24);
  let crack=(n-mid)*Math.exp(-t*190),body=mid*Math.exp(-t*58);
  let ring=Math.sin(2*Math.PI*(175+variant*13)*t)*Math.exp(-t*43);
  let boom=Math.sin(2*Math.PI*(48+variant*4)*t*(1-.35*t))*Math.exp(-t*8);
  data[i]=attack*Math.tanh(3.2*(1.3*boom+.9*crack+body+low*2.6*Math.exp(-t*9)+.3*pressure+.1*ring))*Math.min(1,(data.length-i)/(rate*.05));
 }
 return buf;
}
let backfireBuffers=null;
function playBackfire(rpm){
 if(!audioCtx||!audioMaster||muted)return;
 let ctx=audioCtx;if(!backfireBuffers)backfireBuffers=Array.from({length:4},(_,i)=>makeBackfireBuffer(ctx,i));
 let now=ctx.currentTime+.015,count=rpm>6000?3:1+(Math.random()<.6?1:0);
 for(let i=0;i<count;i++){
  let src=ctx.createBufferSource(),gain=ctx.createGain();src.buffer=backfireBuffers[Math.floor(Math.random()*4)];
  src.playbackRate.value=.88+Math.random()*.21;
  gain.gain.value=(1.05+Math.random()*.22)*(1-i*.23);src.connect(gain);gain.connect(audioMaster);
  src.onended=()=>{src.disconnect();gain.disconnect()};src.start(now+i*.065+Math.random()*.018);
 }
}
function audioUpdate(s,active,gas){
 if(!audioCtx||!exhaustBus)return;
 let t=audioCtx.currentTime,on=active&&!muted?1:0,rpm=s.rpm||1350;
 if(s.limiter&&!wasLimiting)cutStart=t;
 wasLimiting=!!s.limiter;
 audioState={cc:s.cc,active:!!on,rpm,gas,limiter:!!s.limiter};
 const set=(p,v,rate=.05)=>p.setTargetAtTime(v,t,rate);
 let exhaustLevel=.42+Math.min(rpm/7900,1)*.25+(gas?.13:0);
 set(exhaustBus.gain,on*(s.shiftTime>0?.18:exhaustLevel),.025);
 set(exhaustFilter.frequency,(VOICES[s.cc]||VOICES[450]).tone+rpm*(gas?.36:.16),.045);
 set(intakeGain.gain,on*(gas?.018+rpm/7900*.045:.006),.045);
 set(windGain.gain,on*Math.min(2,Math.pow(s.speed/39,2))*.055,.10);
}
