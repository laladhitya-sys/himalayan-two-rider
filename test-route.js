'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
let source=fs.readFileSync(__dirname+'/game.js','utf8');
let terrain=source.slice(source.indexOf('const clamp='),source.indexOf('function color('));
let route=vm.runInNewContext(terrain+';({END,hairpins,center,base,ground,roadHeading: d=>Math.atan(roadSlope(d))})',{Math});
assert.equal(route.END,24000);assert.equal(route.hairpins.length,3);
for(let [d] of route.hairpins){
 let approach=route.roadHeading(d-70),exit=route.roadHeading(d+70);
 assert.ok(Math.abs(approach-exit)>2.1,'Each switchback turns through more than 120 degrees');
 assert.ok(Math.abs(route.ground(route.center(d),d)-route.base(d))<.01,'Road stays on the valley floor');
}
console.log('Passed: expanded route and three mountain switchbacks.');
