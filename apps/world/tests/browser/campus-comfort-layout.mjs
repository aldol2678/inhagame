// Static geometry regression on release markup and CSS. The game smoke test owns live input.
// Short landscape layouts also exercise extra 44px side and 22px bottom clearances.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';
import { resolve, join } from 'node:path';
const b=await chromium.launch({executablePath:process.env.WORLD_SMOKE_EXECUTABLE});
const root=resolve(process.env.CAMPUS_WALK_BUILD || 'dist-cloudflare-live');
const files=JSON.parse(fs.readFileSync(new URL('../../release/cloudflare-live/reference.json', import.meta.url))).files;
const html=fs.readFileSync(root+'/campus/index.html','utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'').replace('</head>',
  ['campus-comfort','campus-ui','campus-controls','campus-apps','campus-activities','campus-community'].map(n=>'<link rel="stylesheet" href="/src/ui/'+n+'.css">').join('')+'</head>');
const results=[];
try{
for(const [w,h] of [[320,568],[360,800],[390,844],[568,320],[844,390],[1366,768],[683,384]]){
 const mobile=w!==1366&&w!==683;
 const p=await b.newPage({viewport:{width:w,height:h},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
 await p.route('**/*',r=>{
  const file=new URL(r.request().url()).pathname.slice(1);
  if(new URL(r.request().url()).origin!=='http://127.0.0.1:9898')return r.abort();
  if(file==='')return r.fulfill({contentType:'text/html',body:html});
  if (Object.hasOwn(files,file))return r.fulfill({path:join(root,file)});
  return r.abort();
 });
 await p.goto('http://127.0.0.1:9898/');
 await p.evaluate(()=>{
  const doc=document, by=id=>doc.getElementById(id);
  for (const el of [...doc.body.children]) if (!el.matches('.campus-topbar,.social-cluster,#campus-map-credit,#nav-guidance,#joystick,#jump,#run,#descend,#context-action,#transport-action,#minimap')) el.remove();
  const body=doc.body;
  for(const attr of [...body.attributes]) body.removeAttribute(attr.name);
  body.dataset.campusUi='phone';body.dataset.space='campus';
  doc.documentElement.dataset.campusWalk='1';
  body.style.background='#718c91';
  by('phone-toggle').textContent='인하폰';by('zone').textContent='인하대학교 정문·남쪽 진입로';
  by('minimap').hidden=false;by('minimap').dataset.minimapState='ACTIVE';
  by('nav-guidance').hidden=false;by('nav-guidance').dataset.status='ACTIVE';by('nav-guidance').dataset.walkAction='pause';
  by('nav-guidance-title').textContent='정석학술정보관 국제회의장';
  by('nav-guidance-detail').textContent='왼쪽 길로 1,024 m';
  by('nav-guidance-cancel').insertAdjacentHTML('beforebegin','<button id="campus-walk-action">정지</button>');
  by('context-action').hidden=by('transport-action').hidden=false;
  by('context-action').textContent='대화하기';
  by('transport-action').textContent='탑승';
  doc.querySelector('.social-cluster').insertAdjacentHTML('afterbegin','<button id="campus-social" aria-expanded="false">소셜</button>');
  for (const id of ['nearby-toggle','emote-toggle']) by(id).hidden=true;
  doc.body.insertAdjacentHTML('beforeend','<button id="campus-cycle">다음 · 정석학술정보관 들어가기</button>');
 });
 const cases=await p.evaluate((mobile)=>{
   const by=id=>document.getElementById(id),body=document.body,html=document.documentElement, results=[];
   if (!mobile) {
     by('context-action').dataset.shortcut='F';
     by('transport-action').dataset.shortcut='M';
   }
   for(const inset of (mobile&&innerWidth>innerHeight?[false,true]:[false]))for(const right of [false,true])for(const large of [false,true])for(const text of [false,true])for(const flight of [false,true])
   for(const context of [true,false]){
    // When only the mount is available the base HUD uses a different adjacent selector.
    by('context-action').hidden=!context;
    by('campus-cycle').hidden=!context;
    if(inset&&mobile){
     // Exercise both a bottom gesture bar and a side cutout.
     body.style.setProperty('--ls-edge-l','44px');
     body.style.setProperty('--ls-edge-r','44px');
     body.style.setProperty('--ls-bottom','22px');
    }
    html.toggleAttribute('data-walk-large',large);
    html.toggleAttribute('data-walk-text',text);
    body.classList.toggle('joystick-right',right);
    body.dataset.movementState=flight?'MOUNT_FLIGHT':'ON_FOOT';
    by('jump').setAttribute('aria-label',flight?'상승':'점프');
    by('descend').hidden=!flight;
    by('transport-action').textContent=flight?'내리기':'탑승';
    const ids=['campus-walk-action','nav-guidance-cancel','campus-map-credit','minimap','transport-action',...(context?['context-action','campus-cycle']:[]),'campus-social','chat-toggle','phone-toggle',...(flight && (mobile||innerWidth<700)?['descend']:[]),...(mobile?['run','jump','joystick']:[])];
    const boxes={}, errors=[];
    if(flight&&innerWidth>=700&&!mobile&&getComputedStyle(by('descend')).display!=='none')errors.push('desktop descend');
    const guide=by('nav-guidance').getBoundingClientRect(), map=by('minimap').getBoundingClientRect();
    if(guide.right>map.left+1 && guide.bottom>map.top+1) errors.push('guidance+map');
    if(by('nav-guidance-title').clientWidth<22)errors.push('title hidden');
    for(const id of ids){
      const e=by(id);
      const {x,y,width:w,height:h}=e.getBoundingClientRect();
      boxes[id]=[x,y,w,h].map(n=>Math.round(n*10)/10);
      if(w===0||h===0)errors.push(id+' hidden');
      if(x<-.1||y<-.1||x+w>innerWidth+1||y+h>innerHeight+1)errors.push(id+' clipped');
      if(['campus-walk-action','nav-guidance-cancel','run','jump','descend','transport-action','context-action'].includes(id) && (w<44||h<44)) errors.push(id+' too small');
      for(const [key,[l,t,a,b]] of Object.entries(boxes))if(key!==id&&Math.min(x+w,l+a)-Math.max(x,l)>1&&Math.min(y+h,t+b)-Math.max(y,t)>1)errors.push(id+'+'+key);
    }
    results.push({size:[innerWidth,innerHeight],inset,right,large,text,flight,context,boxes,errors});
   }
   return results;
 },mobile);
 results.push(...cases);
 console.log(w,cases.filter(c=>c.errors.length).length,[...new Set(cases.flatMap(c=>c.errors))]);
 if(process.env.CAMPUS_WALK_SHOTS) await p.screenshot({path:process.env.CAMPUS_WALK_SHOTS+'-layout-'+w+'.png'});
 await p.close();
}
}finally{await b.close()}
if (process.env.CAMPUS_LAYOUT_REPORT) fs.writeFileSync(process.env.CAMPUS_LAYOUT_REPORT,JSON.stringify(results,null,1));
console.log(results.length,'layout combinations');
assert.ok(results.every(c=>!c.errors.length));
