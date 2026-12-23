// Historical entrance vocabulary, newly authored procedural geometry only.
// The photo is a reference, never a shipped texture or a 2026 surveyed plan.
import { LIBRARY_FRONT, LIBRARY_ROOF_PARTS } from './basic-campus.js';
import { LIBRARY_ENTRY_HEIGHT, LIBRARY_FORECOURT } from './library-route-layout.js';
import { LIBRARY_APPROACHES, LIBRARY_FRONT_CHEEKS, LIBRARY_FORECOURT_BEDS, roadviewGroundHeight, LIBRARY_BALCONY_HALF, LIBRARY_BALCONY_LIP, librarySideRailStart } from './roadview-layout.js';

export const JEONGSEOK_ENTRY_EVIDENCE = Object.freeze({
  source: 'https://tong.visitkorea.or.kr/cms/resource/21/1577421_image2_1.jpg',
  sourceClass: 'HISTORICAL', observed: 'paired revolving entrances, flanking glazed doors, two stone piers, grey panel soffit',
  dimensions: 'GAME_ADAPTATION', currentSurvey: false,
  basement: 'UNKNOWN_LOCATION_NO_EXTERIOR_ROUTE', movingDoorPhysics: false
});

export const JEONGSEOK_ENTRY_LAYOUT = Object.freeze({
  floor: LIBRARY_ENTRY_HEIGHT, doorHeight: 1.24,
  openingHalfWidth: 2.70, facadeV: .725, facadeDepth: .04,
  revolvingCenters: Object.freeze([-.86, .86]), revolvingRadius: .51, revolvingV: .69,
  ordinaryCenters: Object.freeze([-2.0, 2.0]), ordinaryWidth: .80, ordinaryV: .80, ordinaryFrameV: .85,
  pierCenters: Object.freeze([-3.32, 3.32]), pierWidth: .50, pierV: .62,
  // Existing return at (-2.6,1.05), entry at (0,.45) and reader at (0,1)
  // retain their clear landing. No collider, trigger or authority is created.
  clearancePoints: Object.freeze([Object.freeze({u:-2.6,v:1.05}),Object.freeze({u:0,v:.45}),Object.freeze({u:0,v:1})])
});

export const JEONGSEOK_ENTRY_COLORS = Object.freeze({
  stone:'#d5d3c7', joint:'#a7aaa2', metal:'#aeb8b4', darkMetal:'#505b5b',
  glass:'#396773', lightGlass:'#548d99', paving:'#c9c8ba', tactile:'#c2aa63', panel:'#b4b4a8'
});

const point=(u,y,v)=>{const p=LIBRARY_FRONT.at(u,v);return [p.x,y,p.z];};
const box=(b,c,u,y,v,w,h,d,angle=0)=>b.box(c,point(u,y,v),[w,h,d],LIBRARY_FRONT.yaw+angle);

function ring(b,c,u,y,v,r,width,height){
  const n=24,at=(a,rad,h)=>point(u+Math.cos(a)*rad,h,v+Math.sin(a)*rad);
  for(let i=0;i<n;i++){
    const a=i/n*Math.PI*2,z=(i+1)/n*Math.PI*2,lo=y-height/2,hi=y+height/2;
    b.quad(c,at(a,r,lo),at(a,r,hi),at(z,r,hi),at(z,r,lo));
    b.quad(c,at(a,r-width,lo),at(z,r-width,lo),at(z,r-width,hi),at(a,r-width,hi));
    b.quad(c,at(a,r,hi),at(a,r-width,hi),at(z,r-width,hi),at(z,r,hi));
    b.quad(c,at(a,r,lo),at(z,r,lo),at(z,r-width,lo),at(a,r-width,lo));
  }
}

/** Static, replaceable entrance modules. Four display wings are a game choice. */
export function fillJeongseokEntry(batch,tier='BASE'){
  if(!['BASE','NEAR','DETAIL'].includes(tier))return batch;
  const l=JEONGSEOK_ENTRY_LAYOUT,c=JEONGSEOK_ENTRY_COLORS,y=l.floor,h=l.doorHeight;
  if(tier==='BASE'){
    // Closed glazed vestibule: opaque game glass, not a new traversable portal.
    // The original curtain-wall triangles remain untouched behind this separate depth.
    // Keep a real gap from that wall and both canonical entry/reader capsule positions.
    box(batch,c.glass,0,y+.78,l.facadeV,5.40,1.56,l.facadeDepth);
    box(batch,c.metal,0,y+h+.09,.80,5.42,.17,.18);
    const canopy=LIBRARY_ROOF_PARTS.find(part=>part.id==='library_entry_canopy');
    const pierTop=y+2.06,canopyBottom=canopy.y-canopy.height/2;
    for(const u of l.pierCenters){
      box(batch,c.stone,u,y+1.03,l.pierV,l.pierWidth,2.06,.52);
      // The narrow support is in front of the old glass and touches both pier and soffit.
      box(batch,c.stone,u,(pierTop+canopyBottom)/2,l.pierV,.20,canopyBottom-pierTop,.20);
    }
    for(const u of l.ordinaryCenters){
      box(batch,c.lightGlass,u,y+h/2,l.ordinaryV,l.ordinaryWidth,h,.05);
      for(const side of [-1,1])box(batch,c.metal,u+side*l.ordinaryWidth/2,y+h/2,l.ordinaryFrameV,.035,h,.055);
      box(batch,c.metal,u,y+h,l.ordinaryFrameV,l.ordinaryWidth,.035,.055);
      box(batch,c.metal,u,y+.025,l.ordinaryFrameV,l.ordinaryWidth,.035,.055);
    }
    for(const u of l.revolvingCenters){
      ring(batch,c.metal,u,y+.045,l.revolvingV,l.revolvingRadius,.055,.055);
      ring(batch,c.metal,u,y+h,l.revolvingV,l.revolvingRadius,.07,.13);
      box(batch,c.metal,u,y+h/2,l.revolvingV,.045,h,.045);
      // Open front view and dark rear glazing make the round enclosures legible without
      // transparency sorting or a new material/light producer. The rotor never moves.
      for(const angle of [-45,45])box(batch,c.lightGlass,u,y+h/2,l.revolvingV,l.revolvingRadius*1.83,h-.10,.025,angle);
      for(const side of [-1,1])box(batch,c.metal,u+side*l.revolvingRadius,y+h/2,l.revolvingV,.033,h,.033);
    }
  }
  if(tier==='NEAR'){
    for(const u of l.ordinaryCenters){
      box(batch,c.metal,u+.12,y+.60,.905,.025,.35,.03);
      for(const yy of [.44,.76])box(batch,c.darkMetal,u+.12,y+yy,.88,.04,.025,.06);
    }
    for(const u of l.revolvingCenters)for(const angle of [-45,45]){
      box(batch,c.metal,u,y+.56,l.revolvingV,l.revolvingRadius*1.83,.025,.03,angle);
    }
    // Thin tile joints and a tactile warning line stay on the existing landing surface.
    for(let u=-3.75;u<=3.76;u+=.75)box(batch,c.joint,u,y+.004,.72,.008,.006,1.30);
    box(batch,c.joint,0,y+.005,.72,7.50,.006,.008);
    box(batch,c.tactile,0,y+.008,1.25,5.9,.012,.10);
    for(let u=-2.90;u<=2.91;u+=.10)box(batch,c.panel,u,y+.016,1.25,.025,.012,.055);
  }
  if(tier==='DETAIL'){
    for(const u of l.pierCenters)for(const yy of [.52,1.04,1.56])
      box(batch,c.joint,u,y+yy,l.pierV+.263,l.pierWidth,.009,.004);
    // A single unlettered sign band marks the architectural strip only.
    // It does not reproduce the library name, a logo or the foreground sculpture.
    box(batch,c.tactile,0,y+h+.10,.912,2.80,.025,.007);
  }
  return batch;
}

function fillLibraryBalcony(batch,t){
  const edge=LIBRARY_BALCONY_LIP,y=t.height;
  const point=(u,out,yy)=>{const p=t.frame.at(u,out);return [p.x,yy,p.z];};
  const side=(q,yy)=>point(q.u,q.out,yy);
  const courseColors=['#beb7a8','#c1bbac','#bfb9aa','#c3bdae','#c4beaf'];
  for(let i=1;i<edge.length;i++){
    const l=edge[i-1],r=edge[i];
    const a=point(l.u,t.landing,y),b=side(l,y),c=side(r,y),d=point(r.u,t.landing,y);
    // End wedges have one shared corner, not a zero-area triangle.
    if(i===1)batch.triangle('#d8d2c3',a,c,d);
    else if(i===edge.length-1)batch.triangle('#d8d2c3',a,b,c);
    else batch.quad('#d8d2c3',a,b,c,d);
    for(let row=0;row<5;row++){
      const lo=y*row/5,hi=y*(row+1)/5-.016;
      const wall=(color,a,b)=>batch.quad(color,side(l,a),side(r,a),side(r,b),side(l,b));
      wall(courseColors[(row+i%3)%5],lo,hi);
      wall('#aaa395',hi,y*(row+1)/5);
    }
    for(const offset of [.16,.34,.52])batch.tube('#c3cbc9',side(l,y+offset),side(r,y+offset),offset===.52?.026:.015,6);
    if(i%2===1||i===edge.length-1)batch.tube('#b1bcb9',side(l,y),side(l,y+.55),.024,6);
    if(i===edge.length-1)batch.tube('#b1bcb9',side(r,y),side(r,y+.55),.024,6);
  }

}

// Front photograph: a low, open portico runs from each side of the
// curved entrance canopy to the adjacent wing. Keep this lower than the
// central canopy and leave the existing circulation line in front of its piers.
function fillLibraryCoveredConnections(box,t){
  const center=t.frame.length/2,top=t.height+1.75;
  for(const side of [-1,1]){
    const u=d=>center+side*d;
    const inner=3.52,outer=center-.20,length=outer-inner;
    const middle=u((inner+outer)/2);
    box('#e3dfd1',middle,.74,top+.105,length,1.66,.21);
    box('#f0ebde',middle,1.59,top+.176,length,.055,.068);
    box('#b9b4a8',middle,1.51,top+.015,length,.13,.075);
    for(const col of [4.28,5.96,7.52]){
      box('#d2cdc0',u(col),.35,(t.height+top)/2,.32,.36,top-t.height);
      box('#bdb8ac',u(col),.35,t.height+.055,.38,.42,.11);
      box('#ccc6b8',u(col),.35,top-.075,.38,.42,.15);
    }
    // Flush joints at the change from the curved deck to the existing landing.
    // Keep the outermost strip free of visual overlays where the older side path meets it.
    for(const d of [3.98,5.12,6.26,7.40])
      box('#ada99c',u(d),1.195,t.height+.006,.014,.36,.008);
  }
}

function fillLibraryCheeks(batch,box,t){
  const shades=['#beb7a8','#bbb5a7','#c2bdaf'];
  for(const c of LIBRARY_FRONT_CHEEKS){
    const length=c.v1-c.v0,middle=(c.v0+c.v1)/2,width=c.u1-c.u0,center=(c.u0+c.u1)/2;
    box('#aba497',center,middle,c.height/2,width,length,c.height);
    const courses=Math.max(2,Math.ceil(c.height/.29));
    const h=c.height/courses;
    for(let row=0;row<courses;row++){
      const y=(row+.5)*h,stagger=row%2*.29;
      for(let v=c.v0-.58+stagger;v<c.v1;v+=.58){
        const a=Math.max(c.v0,v+.013),b=Math.min(c.v1,v+.567);
        if(b-a<.025)continue;
        const stone=shades[(row+Math.round((v-c.v0)/.58)+3)%3];
        for(const side of [-1,1])
          box(stone,center+side*(width/2+.007),(a+b)/2,y,.015,b-a,h-.028);
      }
    }
    box('#d0c9ba',center,middle,c.height-.025,width+.036,length,.05);
    if(c.rail===null)continue;
    const p=(out,y)=>{const pos=t.frame.at(c.rail,out);return [pos.x,c.height+y,pos.z];};
    const from=c.v0+.05,to=c.v1-.05,n=Math.ceil((to-from)/.86);
    for(const y of [.14,.28,.44])batch.tube('#bfc9c6',p(from,y),p(to,y),.020,6);
    for(let i=0;i<=n;i++){
      const out=from+(to-from)*i/n;
      batch.tube('#b3bfbc',p(out,0),p(out,.46),.023,6);
    }
  }
}

function fillLibraryForecourt(batch,t){
  const at=(u,v)=>t.frame.at(t.frame.length/2+u,v);
  const point=(u,v,offset)=>{const p=at(u,v);return [p.x,roadviewGroundHeight(p.x,p.z)+offset,p.z];};
  const tile=(color,a,b,c,d,offset)=>{
    const corners=[point(a,c,offset),point(b,c,offset),point(b,d,offset),point(a,d,offset)];
    const [p,q,r]=corners;
    if((q[2]-p[2])*(r[0]-p[0])-(q[0]-p[0])*(r[2]-p[2])<0)corners.reverse();
    batch.quad(color,...corners);
  };
  const colors=['#c5bcb0','#c9c1b5','#c7beb1'];
  const pavement=(u0,u1,v0,v1,columns,rows)=>{
    for(let i=0;i<columns;i++){
      const left=u0+(u1-u0)*i/columns,right=u0+(u1-u0)*(i+1)/columns;
      for(let row=0;row<rows;row++){
        const mix=(v,w,t)=>v+(w-v)*t;
        const start=row/rows,end=(row+1)/rows;
        const corner=(u,t,offset)=>point(u,mix(v0(u),v1(u),t),offset);
        const draw=(c,a,b,d,e,h)=>{
          const corners=[corner(a,d,h),corner(b,d,h),corner(b,e,h),corner(a,e,h)], [p,q,r]=corners;
          if((q[2]-p[2])*(r[0]-p[0])-(q[0]-p[0])*(r[2]-p[2])<0)corners.reverse();
          batch.quad(c,...corners);
        };
        draw('#aea698',left,right,start,end,.046);
        const inset=.012,margin=.013;
        const focus=(left+right)/2;
        const color=Math.abs(focus)<.77?'#d0c6b5':colors[(i+2*row+(i*row)%2)%3];
        draw(color,left+inset,right-inset,start+margin,end-margin,.058);
      }
    }
  };
  // Real frontage reads as one paved apron. Continue the same grid between
  // flights to the toe of the curved wall, with the central walk one shade lighter.
  const {stairToe:toe,halfWidth:outer,roadEdge}=LIBRARY_FORECOURT,half=LIBRARY_BALCONY_HALF;
  const groundEdge=u=>{
    const ratio=(u+half)/(2*half)*(LIBRARY_BALCONY_LIP.length-1);
    const i=Math.min(LIBRARY_BALCONY_LIP.length-2,Math.floor(ratio));
    const a=LIBRARY_BALCONY_LIP[i],b=LIBRARY_BALCONY_LIP[i+1];
    return a.out+(b.out-a.out)*(ratio-i)+.005;
  };
  pavement(-half,half,groundEdge,()=>toe+.035,16,13);
  pavement(-outer,outer,()=>toe+.035,()=>11.51,24,13);
  // Rose is a narrow road-side trim, not three separate paths.
  tile('#b39c8d',-outer,outer,11.51,11.70,.058);
  tile('#d0c6b5',-outer,outer,11.70,roadEdge,.053);
  for(const bed of LIBRARY_FORECOURT_BEDS){
    const rim=bed.polygon.map(p=>[p.x,bed.maxY,p.z]);
    const center=at(bed.center,bed.v),inner=rim.map(([x,y,z])=>[center.x+(x-center.x)*.88,y-.045,center.z+(z-center.z)*.82]);
    const inside=[center.x,bed.maxY-.045,center.z];
    for(let i=0;i<rim.length;i++){
      const j=(i+1)%rim.length;
      const a=rim[i],b=rim[j],lo=[a[0],bed.ground[i]-.02,a[2]],hi=[b[0],bed.ground[j]-.02,b[2]];
      batch.quad('#a59d8d',lo,hi,b,a);
      batch.quad('#d2c9b6',a,b,inner[j],inner[i]);
      batch.triangle('#665441',inside,inner[i],inner[j]);
    }
    const shrubs=['#476446','#5a704a','#708057'];
    for(let i=0;i<10;i++){
      const p=at(bed.center+(i-4.5)*.152,bed.v+Math.sin(i*2.4)*.088);
      const y=bed.maxY-.06,r=.13+(i%3)*.023;
      const top=[p.x,y+.21+(i%3)*.045,p.z];
      const ring=Array.from({length:6},(_,j)=>[p.x+r*Math.cos(j*Math.PI/3),y+.075,p.z+r*Math.sin(j*Math.PI/3)]);
      for(let j=0;j<6;j++)batch.triangle(shrubs[(i+j%2)%3],top,ring[(j+1)%6],ring[j]);
      if(i%5===0)batch.tube(i%4?'#d4a8af':'#d8c195',top,[top[0],top[1]+.029,top[2]],.047,6);
    }
  }
}

// Shared game stair geometry; no engine import, route or collider mutation.
export function fillLibraryApproaches(batch, approaches = LIBRARY_APPROACHES) {
  for (const t of approaches) {
    const stone='#d5d3c7', rail='#aeb8b4';
    const box=(color,u,out,y,w,d,h)=>{const p=t.frame.at(u,out);batch.box(color,[p.x,y,p.z],[w,h,d],t.frame.yaw);};
    const width=t.frame.length-2*t.inset,center=t.frame.length/2;
    box(stone,center,t.landing/2,t.height/2,width,t.landing,t.height);
    // Outward tread i agrees exactly with libraryStairHeight's floor() intervals.
    const run=t.run/t.steps;
    const front=t.id==='library_front',flightWidth=(width-2*LIBRARY_BALCONY_HALF)/2;
    if(front){fillLibraryBalcony(batch,t);fillLibraryCoveredConnections(box,t);}
    for(let i=0;i<t.steps;i++){
      const top=t.height*(1-i/t.steps);
      const out=t.landing+(i+.5)*run;
      if(front)for(const sign of [-1,1])box(stone,center+sign*(LIBRARY_BALCONY_HALF+flightWidth/2),out,top/2,flightWidth,run,top);
      else box(stone,center,out,top/2,width,run,top);
    }
    if(front){fillLibraryCheeks(batch,box,t);fillLibraryForecourt(batch,t);continue;}
    for(const side of [0,1]){
      const u=side?t.frame.length-t.inset/2:t.inset/2;
      box(stone,u,(t.landing+t.run)/2,t.height/2,t.inset,t.landing+t.run,t.height);
      const begin=librarySideRailStart(t,side),end=t.landing+t.run;
      const innerU=side?t.frame.length-t.inset+.06:t.inset-.06;
      const p=(out,y)=>{const p=t.frame.at(innerU,out);return [p.x,y,p.z];};
      for(const y of [t.height+.22,t.height+.43])batch.tube(rail,p(begin,y),p(end,y),.025,6);
      const count=Math.ceil((end-begin)/1.1);
      for(let i=0;i<=count;i++){
        const out=begin+(end-begin)*i/count;
        batch.tube(rail,p(out,t.height),p(out,t.height+.45),.025,6);
      }
    }
  }
  return batch;
}
