'use strict';
const fs=require('node:fs'),path=require('node:path'),dir=__dirname;
const read=f=>fs.readFileSync(path.join(dir,f),'utf8');
let html=read('index.html').replace('<link rel="stylesheet" href="style.css">','<style>'+read('style.css')+'</style>');
for(let f of ['game.js','atmosphere.js','detail.js','models.js','world.js','physics.js','engine.js','speedfx.js','cockpit.js','features.js','ride.js'])html=html.replace('<script src="'+f+'"></script>','<script>'+read(f).replace(/<\/script/gi,'<\\/script')+'</script>');
fs.writeFileSync(path.join(dir,'Himalayan Expeditions.html'),html);
console.log('Created Himalayan Expeditions.html for offline solo play.');
