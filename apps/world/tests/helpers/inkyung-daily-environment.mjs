import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
// This helper also ships in the static build, alongside the engine and without node_modules.
const engine=process.env.PLAYCANVAS_TEST_MODULE
 ? pathToFileURL(resolve(process.env.PLAYCANVAS_TEST_MODULE))
 : new URL('../../vendor/playcanvas/2.22.4/playcanvas.min.mjs',import.meta.url);
registerHooks({resolve(specifier,context,next){
 return specifier==='playcanvas'?{url:engine.href,shortCircuit:true}:next(specifier,context);
}});
export class Element {
 constructor(tag){this.tagName=tag;this.children=[];this.events={};this.style={};this.attrs={};this.hidden=false;this.textContent='';this.isConnected=true;}
 append(...nodes){nodes.forEach(n=>this.appendChild(n));}
 appendChild(n){n.parentNode=this;this.children.push(n);return n;}
 remove(){this.isConnected=false;if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(n=>n!==this);}
 setAttribute(k,v){this.attrs[k]=String(v);}
 getAttribute(k){return this.attrs[k]??null;}
 removeAttribute(k){delete this.attrs[k];}
 addEventListener(k,v){(this.events[k]??=new Set()).add(v);}
 removeEventListener(k,v){this.events[k]?.delete(v);}
 fire(k,e={}){for(const f of this.events[k]??[])f({target:this,preventDefault(){},stopPropagation(){},...e});}
 focus(options){this.ownerDocument.activeElement=this;this.focusOptions=options;}
 getBoundingClientRect(){return {width:800,height:600,x:0,y:0};}
}
export function fakeDocument(){
 const d=new Element('document');
 d.createElement=tag=>{const e=new Element(tag);e.ownerDocument=d;return e};
 d.createElementNS=(ns,tag)=>Object.assign(d.createElement(tag),{namespaceURI:ns});
 d.createTextNode=text=>Object.assign(d.createElement('#text'),{nodeType:3,textContent:text});
 d.head=d.createElement('head');d.body=d.createElement('body');
 d.getElementById=id=>{const find=n=>n.id===id?n:n.children.map(find).find(Boolean);return find(d.body)||find(d.head)};
 return d;
}
export async function realEngine(){
 globalThis.window=globalThis.window??new Element('window');
 globalThis.document=fakeDocument();
 globalThis.HTMLImageElement=class {constructor(){this.width=this.height=this.naturalWidth=this.naturalHeight=512}set src(v){queueMicrotask(()=>this.onload?.())}};
 globalThis.Image=HTMLImageElement;globalThis.HTMLVideoElement=class {};globalThis.HTMLCanvasElement=class {};globalThis.ImageBitmap=class {};
 const pc=await import('playcanvas');
 // Resolve the requested GLB without aliasing the current and fallback models.
 const assets=new URL('../../assets/npcs/',import.meta.url),models=[];
 const fetchArrayBuffer=pc.Asset.fetchArrayBuffer;
 pc.Asset.fetchArrayBuffer=(url,cb)=>{
  try{
   const file=new URL(url);
   if(!file.href.startsWith(assets.href)||!file.pathname.endsWith('.glb'))throw new Error('Expected a local NPC model');
   const b=readFileSync(file);
   models.push(file.href.slice(assets.href.length));
   queueMicrotask(()=>cb(null,b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)));
  }catch(error){queueMicrotask(()=>cb(error))}
 };
 const canvas=new Element('canvas');canvas.width=800;canvas.height=600;
 const app=new pc.Application(canvas,{graphicsDevice:new pc.NullGraphicsDevice(canvas)});
 app.once('destroy',()=>{pc.Asset.fetchArrayBuffer=fetchArrayBuffer});
 const root=new pc.Entity('Canonical campus');root.setLocalScale(1,1,-1);app.root.addChild(root);
 return {pc,app,root,models,document:globalThis.document};
}
export const waitReady=async layer=>{for(let i=0;i<100&&layer.status().loading;i++)await new Promise(r=>setTimeout(r,10));};
