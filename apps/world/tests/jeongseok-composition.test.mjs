import test from 'node:test';
import assert from 'node:assert/strict';
import {LIBRARY_APPROACHES, LIBRARY_FORECOURT_BEDS, roadviewGroundHeight} from '../src/roadview-layout.js';
import {fillLibraryApproaches} from '../src/jeongseok-entry-geometry.js';
import {fillPhotoLibraryRoof,PHOTO_HALL_LIBRARY_COLORS} from '../src/photo-hall-library-geometry.js';
import {LIBRARY_FRONT,LIBRARY_ROOF_PARTS} from '../src/basic-campus.js';
import {polygonOverlap} from '../src/polygon-collision.js';

function capture(fn){
  const faces=[];
  fn({box(){},tube(){},triangle:(c,...ps)=>faces.push([c,...ps]),quad:(c,...ps)=>faces.push([c,...ps])});
  return faces;
}
test('granite plaza runs continuously from the road edge across the center and both stair feet',()=>{
  const f=LIBRARY_APPROACHES[0].frame;
  const surfaces=capture(b=>fillLibraryApproaches(b,[LIBRARY_APPROACHES[0]])).filter(([color])=>color==='#aea698');
  for(const u of [-7,-5,-2,0,2,5,7])for(const v of [8.15,8.8,9.8,10.7,11.35]){
    const p=f.at(f.length/2+u,v);
    assert.ok(roadviewGroundHeight(p.x,p.z)<.025,`no grass bank ridge under the stone apron at ${u}/${v}`);
    assert.ok(surfaces.some(([, ...ps])=>polygonOverlap(p.x,p.z,ps.map(([x,,z])=>({x,z})),.00001)),`no apron gap at ${u}/${v}`);
  }
  assert.ok(LIBRARY_FORECOURT_BEDS.every(b=>b.v<7 && Math.abs(b.center)>1.75));
});
test('the entry canopy has a deep curved soffit rising toward the front face',()=>{
  const part=LIBRARY_ROOF_PARTS.find(p=>p.id==='library_entry_canopy');
  const p=LIBRARY_FRONT.at(0,0),a=LIBRARY_FRONT.at(0,1);
  const panels=capture(b=>fillPhotoLibraryRoof(b,part)).filter(([c])=>c===PHOTO_HALL_LIBRARY_COLORS.soffit);
  const vertices=panels.flatMap(f=>f.slice(1)).map(([x,y,z])=>({d:(x-p.x)*(a.x-p.x)+(z-p.z)*(a.z-p.z),y}));
  assert.ok(vertices.some(q=>q.d>1.1&&q.d<1.8&&q.y<4.08));
  assert.ok(vertices.some(q=>q.d>2.30&&q.y>4.28));
  assert.ok(vertices.every(q=>q.y>3.7));
});
