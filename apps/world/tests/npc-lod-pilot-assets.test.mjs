import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const base=new URL('../assets/npcs/',import.meta.url);
const read=(p)=>{const b=readFileSync(new URL(p,base));assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(8),b.length);return [b,JSON.parse(b.subarray(20,20+b.readUInt32LE(12)))];};
const sha=b=>createHash('sha256').update(b).digest('hex');
for(const id of ['003','012','026'])test(id+' original near and both lightweight tiers',()=>{
 const manifest=JSON.parse(readFileSync(new URL('refresh-72/manifest.json',base)));
 const file='INKYUNG_NPC_'+id+'.glb';
 const row=manifest.find(r=>r.file===file);
 const [near,g]=read('refresh-72/'+file);
 assert.equal(sha(near),row.sha256);
 const tri=g=>g.meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+g.accessors[p.indices].count/3,0);
 let last=Infinity;
 for(const tier of ['mid','far']){
  const [b,s]=read('lod-pilot/'+id+'/'+tier+'.glb');
  assert.deepEqual(s.animations.map(a=>a.name).sort(),['Idle_Breathe','Walk_In_Place']);
  assert.equal(s.skins.length,1);assert.equal(s.skins[0].joints.length,20);
  assert.equal(s.meshes.flatMap(m=>m.primitives).length,1);
  assert.ok(b.length<near.length && b.length<last && tri(s)<tri(g));last=b.length;
  assert.ok(!s.materials.some(m=>m.pbrMetallicRoughness?.baseColorTexture));
 }
});
