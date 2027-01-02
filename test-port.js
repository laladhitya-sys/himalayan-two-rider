'use strict';
const assert=require('node:assert/strict'),net=require('node:net'),{spawn}=require('node:child_process');
async function run(){
 const occupied=net.createServer();
 await new Promise((resolve,reject)=>occupied.once('error',reject).listen(0,'127.0.0.1',resolve));
 const first=occupied.address().port;
 const child=spawn(__dirname+'/Himalayan Server.exe',['--local','--no-browser','--port='+first],{stdio:['ignore','pipe','pipe']});
 try{
  let output='';
  const port=await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('Server did not start')),10000);
   child.stdout.on('data',chunk=>{
    output+=chunk;let match=output.match(/server is running at http:\/\/localhost:(\d+)/);
    if(match){clearTimeout(timer);resolve(+match[1])}
   });
   child.once('error',e=>{clearTimeout(timer);reject(e)});
   child.once('exit',code=>{clearTimeout(timer);reject(Error('Server exited '+code+': '+output))});
  });
  assert.ok(port>first&&port<=first+19,'Server should choose another port');
  assert.match(output,/unavailable/);
  const response=await fetch('http://127.0.0.1:'+port);
  assert.equal(response.status,200);assert.match(await response.text(),/Himalayan Expeditions/);
  console.log('Passed: occupied port '+first+' automatically switched to '+port+'.');
 }finally{child.kill();occupied.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
