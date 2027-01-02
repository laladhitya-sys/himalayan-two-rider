'use strict';
const assert=require('node:assert/strict'),{spawn}=require('node:child_process');
const port=18912,base='http://127.0.0.1:'+port;
const native=process.env.TEST_NATIVE==='1';
const child=spawn(native?__dirname+'/Himalayan Server for Two.exe':process.execPath,native?['--no-browser','--local','--port='+port]:['server.js'],{cwd:__dirname,env:{...process.env,HOST:'127.0.0.1',PORT:String(port)},stdio:['ignore','pipe','pipe']});
const timeout=setTimeout(()=>{console.error('Test timed out');child.kill();process.exitCode=1},12000);
async function post(path,data){let r=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});let j=await r.json();assert.equal(r.status,200,JSON.stringify(j));return j}
async function run(){
 await new Promise((resolve,reject)=>{child.stdout.once('data',resolve);child.once('error',reject);child.once('exit',c=>reject(Error('Server exited '+c)))});
 let page=await fetch(base);assert.equal(page.status,200);assert.match(await page.text(),/Himalayan Expeditions/);
 if(!native){let health=await fetch(base+'/health');assert.equal(health.status,200);assert.equal((await health.json()).ok,true)}
 let a=await post('/api/create',{bike:450,d:19000}),b=await post('/api/join',{code:a.code,bike:410});
 let full=await fetch(base+'/api/join',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:a.code})});assert.equal(full.status,409);
 assert.match(a.code,/^[A-Z0-9]{6}$/);assert.equal(a.d,19000);assert.equal(b.code,a.code);assert.notEqual(b.off,0);
 await post('/api/state',{token:b.token,d:123,off:1.7,speed:12,bike:410,heading:.32,lean:.55,wheelAngle:-1.2});
 let ctrl=new AbortController(),events=await fetch(base+'/api/events?token='+a.token,{signal:ctrl.signal});
 let reader=events.body.getReader(),text='';
 while(!text.includes('data: ')){let {value,done}=await reader.read();if(done)throw Error('Event stream closed');text+=new TextDecoder().decode(value)}
 let match=text.match(/data: (.+)/);assert.ok(match);let peers=JSON.parse(match[1]);assert.equal(peers[0].d,123);assert.equal(peers[0].bike,410);assert.equal(peers[0].heading,.32);assert.equal(peers[0].lean,.55);assert.ok(Math.abs(peers[0].wheelAngle+1.2)<1e-6);
 ctrl.abort();await post('/api/leave',{token:b.token});await post('/api/leave',{token:a.token});
 console.log('Passed: page, room creation, join, rider synchronization and leave.');
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{clearTimeout(timeout);child.kill()});
