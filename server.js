'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const port=Number(process.env.PORT)||8080, maxRiders=2, rooms=new Map(),sessions=new Map();
const maxRooms=32, admissionLimit=120;
let admissionWindow=Date.now(),admissions=0;
function allowAdmission(){
 let now=Date.now();if(now-admissionWindow>=60000){admissionWindow=now;admissions=0}
 return ++admissions<=admissionLimit;
}
const files=new Map([['/','index.html'],['/index.html','index.html'],['/style.css','style.css'],...['game.js','atmosphere.js','detail.js','models.js','world.js','physics.js','engine.js','speedfx.js','cockpit.js','features.js','ride.js'].map(f=>['/'+f,f])]);
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8'};
function json(res,status,data){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
function body(req){return new Promise((resolve,reject)=>{let s='';req.on('data',c=>{s+=c;if(s.length>4096){reject(Error('Request too large'));req.destroy()}});req.on('end',()=>{try{resolve(JSON.parse(s||'{}'))}catch{reject(Error('Invalid JSON'))}});req.on('error',reject)})}
function code(){const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let c;do{c=Array.from(crypto.randomBytes(6),b=>alphabet[b%alphabet.length]).join('')}while(rooms.has(c));return c}
function remove(token){let p=sessions.get(token);if(!p)return; sessions.delete(token);let r=rooms.get(p.room);if(!r)return;r.players.delete(token);for(let res of p.streams)res.end();if(!r.players.size)rooms.delete(p.room)}
function addPlayer(r,bike,start=0){let token=crypto.randomBytes(24).toString('hex'),first=r.players.values().next().value;
 let p={id:crypto.randomBytes(6).toString('hex'),room:r.code,bike:bike===410?410:450,d:first?Math.max(0,first.d-5):Number.isFinite(start)?Math.max(0,Math.min(24000,start)):0,off:first?(r.players.size%2?1.7:-1.7):0,speed:0,updated:Date.now(),streams:new Set()};
 r.players.set(token,p);sessions.set(token,p);return {code:r.code,token,d:p.d,off:p.off}}
function snapshot(p){return {id:p.id,bike:p.bike,d:p.d,off:p.off,speed:p.speed,heading:p.heading,lean:p.lean,wheelAngle:p.wheelAngle}}
function sendRoom(r){for(let p of r.players.values()){let others=[...r.players.values()].filter(q=>q!==p).map(snapshot),msg='data: '+JSON.stringify(others)+'\n\n';for(let res of p.streams){if(!res.destroyed)res.write(msg)}}}
const server=http.createServer(async(req,res)=>{
 try{
  let url=new URL(req.url,'http://localhost');
  if(req.method==='GET'&&url.pathname==='/health')return json(res,200,{ok:true});
  if(req.method==='GET'&&url.pathname==='/api/events'){
   let p=sessions.get(url.searchParams.get('token'));if(!p)return json(res,404,{error:'Room session expired'});
   res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive','X-Accel-Buffering':'no'});res.write(': connected\n\n');p.streams.add(res);p.updated=Date.now();req.on('close',()=>{p.streams.delete(res)});return;
  }
  if(req.method==='POST'&&url.pathname.startsWith('/api/')){
   if(!String(req.headers['content-type']||'').toLowerCase().startsWith('application/json'))return json(res,415,{error:'JSON required'});
   if((url.pathname==='/api/create'||url.pathname==='/api/join')&&!allowAdmission())return json(res,429,{error:'Too many attempts. Try again in a minute.'});
   let b=await body(req);
   if(url.pathname==='/api/create'){if(rooms.size>=maxRooms)return json(res,503,{error:'Server is full. Try again later.'});let c=code(),r={code:c,players:new Map()};rooms.set(c,r);return json(res,200,addPlayer(r,b.bike,b.d))}
   if(url.pathname==='/api/join'){let r=rooms.get(String(b.code||'').toUpperCase());if(!r)return json(res,404,{error:'Ride code not found'});if(r.players.size>=maxRiders)return json(res,409,{error:'This ride already has two riders'});return json(res,200,addPlayer(r,b.bike))}
   if(url.pathname==='/api/leave'){remove(b.token);return json(res,200,{ok:true})}
   if(url.pathname==='/api/state'){let p=sessions.get(b.token);if(!p)return json(res,404,{error:'Session expired'});
    for(let [key,max,min] of [['d',24000,0],['off',18,-18],['speed',40,0]])if(Number.isFinite(b[key]))p[key]=Math.max(min,Math.min(max,b[key]));
    if(Number.isFinite(b.heading))p.heading=Math.max(-Math.PI,Math.min(Math.PI,b.heading));
    if(Number.isFinite(b.lean))p.lean=Math.max(-.95,Math.min(.95,b.lean));
    if(Number.isFinite(b.wheelAngle))p.wheelAngle=Math.atan2(Math.sin(b.wheelAngle),Math.cos(b.wheelAngle));
    p.bike=b.bike===410?410:450;p.updated=Date.now();return json(res,200,{ok:true})}
   return json(res,404,{error:'Unknown endpoint'});
  }
  if(req.method==='GET'&&files.has(url.pathname)){let file=files.get(url.pathname);res.writeHead(200,{'Content-Type':mime[path.extname(file)],'Cache-Control':'no-cache'});return fs.createReadStream(path.join(__dirname,file)).pipe(res)}
  res.writeHead(404);res.end('Not found');
 }catch(e){if(!res.headersSent)json(res,400,{error:e.message});else res.end()}
});
setInterval(()=>{for(let r of rooms.values())sendRoom(r)},100);
setInterval(()=>{for(let [t,p] of sessions)if(Date.now()-p.updated>30000)remove(t)},10000);
server.listen(port,process.env.HOST||'0.0.0.0',()=>console.log('Himalayan Expeditions is running at http://localhost:'+port));
