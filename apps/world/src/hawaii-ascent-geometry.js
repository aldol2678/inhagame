// Game-scale interpretation of the memorial. Fitted to the mapped lawn,
// not a survey of the artwork's individual bearings or elevations.
export const HAWAII_ASCENT=Object.freeze({x:-42.8,z:-23.3,radius:5.8,angle:-.48,seedColor:'#c2d2dc'});

export function ascentSeeds(park=HAWAII_ASCENT) {
 return [
  {ring:'inner',r:1.49,count:5,offset:.16,h:[6.25,6.55,6.4,6.68,6.3],w:.40},
  {ring:'outer',r:3.48,count:7,offset:0,h:[5.85,6.18,6.34,5.92,6.28,6.12,5.79],w:.44}
 ].flatMap(({ring,r,count,offset,h,w})=>Array.from({length:count},(_,i)=>{
  const a=park.angle+offset+i*2*Math.PI/count;
  return {ring,x:park.x+Math.cos(a)*r,z:park.z+Math.sin(a)*r,a,height:h[i],width:w,lean:ring==='inner'?.28:.45};
 }));
}

const profile=[[0,0],[.055,.48],[.15,.89],[.29,1],[.45,.92],[.62,.70],[.77,.46],[.9,.22],[1,0]];
function fillSeed(batch,color,s,y) {
 const sides=10;
 const ring=profile.map(([h,r],i)=>Array.from({length:sides},(_,j)=>{
  const phi=j*2*Math.PI/sides+s.a, dx=Math.cos(phi),dz=Math.sin(phi);
  const [h0,r0]=profile[Math.max(0,i-1)],[h1,r1]=profile[Math.min(profile.length-1,i+1)];
  const k=(r1-r0)*s.width/((h1-h0)*s.height),ln=Math.hypot(1,k);
  return {
   p:[s.x+Math.cos(s.a)*s.lean*h*h+dx*s.width*r,y+h*s.height,s.z+Math.sin(s.a)*s.lean*h*h+dz*s.width*r],
   n:r===0?[0,i===0?-1:1,0]:[dx/ln,-k/ln,dz/ln]
  };
 }));
 const tri=(a,b,c)=>batch.triangle(color,a.p,b.p,c.p,[a.n,b.n,c.n]);
 for(let i=1;i<ring.length;i++)for(let j=0;j<sides;j++){
  const k=(j+1)%sides,a=ring[i-1][j],b=ring[i-1][k],c=ring[i][k],d=ring[i][j];
  if(i>1)tri(a,c,b);
  if(i<ring.length-1)tri(a,d,c);
 }
}

export function fillHawaiiAscent(batch) {
 const p=HAWAII_ASCENT,n=42,y=.047;
 const polar=(r,i,height=y)=>[
  p.x+Math.cos(p.angle+i*2*Math.PI/n)*r,height,p.z+Math.sin(p.angle+i*2*Math.PI/n)*r
 ];
 const hub=[p.x,y,p.z];
 for(let i=0;i<n;i++){
  const j=i+1;
  // Inset paving only; the plaza surface stays practically flush with the lawn.
  batch.triangle(i%7===0?'#9f9e91':'#aaa89c',hub,polar(p.radius-.27,j),polar(p.radius-.27,i));
  batch.quad('#767c78',polar(p.radius-.27,i),polar(p.radius-.27,j),polar(p.radius,j),polar(p.radius,i));
 }
 batch.box('#41484b',[p.x,.24,p.z],[.97,.39,.86],p.angle*180/Math.PI);
 for(const s of ascentSeeds(p)){
  batch.box('#696e6a',[s.x,y+.057,s.z],[.55,.114,.55],s.a*180/Math.PI);
  fillSeed(batch,p.seedColor,s,y+.073);
 }
}
