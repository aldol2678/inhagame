// TypeScript source is authoritative for the explicit allow-list below.
// Compile into a disposable directory, never overwrite arbitrary source files.
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const here=dirname(fileURLToPath(import.meta.url));
const source=join(here,'../src');
const modules=['navigation/route-solver','navigation/navigation-state','navigation/player-auto-move','navigation/navigation-hud','navigation/auto-move-hud','navigation/world-auto-move','navigation/world-map-navigation','life/world-daily-clients','life/world-life-panels','life/world-fishing-bindings','rooms/world-room-session-bindings','rooms/world-housing-panels','rooms/world-region-bindings','rooms/world-furniture-scene-bindings','runtime/world-frame-stages','boot/world-startup-modes','boot/world-boot-bindings','inventory/world-commerce-panel-bindings','social/world-social-panels','runtime/world-debug-status','runtime/world-frame-readbacks','environment/world-environment-scene','photo/world-photo-bindings','runtime/world-npc-startup','online/world-online-bindings','world-scale'];
const mode=process.argv[2];
if(!['--check','--write'].includes(mode))throw Error('Use --check or --write');
const out=mkdtempSync(join(tmpdir(),'inha-ts-'));
try{
 const tsc=join(here,'node_modules/typescript/bin/tsc');
 execFileSync(process.execPath,[tsc,'-p',join(here,'tsconfig.json'),'--noEmit'],{stdio:'inherit'});
 execFileSync(process.execPath,[tsc,'--strict','--target','ES2022','--module','ES2022','--moduleResolution','Bundler','--noEmitOnError','--verbatimModuleSyntax','--rootDir',source,'--outDir',out,...modules.map(m=>join(source,m+'.ts'))],{stdio:'inherit'});
 for(const mod of modules){
   const output=readFileSync(join(out,mod+'.js'));
   const runtime=join(source,mod+'.js');
   if(mode==='--write')writeFileSync(runtime,output);
   else if(!readFileSync(runtime).equals(output))throw Error('Stale generated JS: '+mod+'; run npm run emit');
 }
 console.log('PASS: strict types and '+modules.length+' generated JS files '+(mode==='--write'?'written':'match'));
}finally{rmSync(out,{recursive:true,force:true});}
