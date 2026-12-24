import * as pc from 'playcanvas';
// No photo texture, no game action/door. The generic labels and geometry are authored.
const palette={concrete:[.65,.69,.71],metal:[.26,.31,.33],dark:[.14,.18,.21],paving:[.62,.64,.65],pavingLight:[.64,.67,.66],pavingDark:[.48,.51,.53],tactile:[.85,.65,.22],glass:[.46,.65,.66],sign:[.08,.36,.58]};
const faces=[
  [[-1,-1,-1],[-1,1,-1],[1,1,-1],[1,-1,-1]],
  [[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],
  [[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]],
  [[1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1]],
  [[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]],
  [[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1]]
];
const meshData=()=>({positions:[],normals:[],uvs:[],indices:[]});
const sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function face(out,q,center) {
  let n=cross(sub(q[1],q[0]),sub(q[2],q[0])),c=q.reduce((a,v)=>a.map((x,i)=>x+v[i]/4),[0,0,0]);
  if(n.reduce((s,v,i)=>s+v*(c[i]-center[i]),0)<0){q=[q[0],q[3],q[2],q[1]];n=n.map(v=>-v);}
  const len=Math.hypot(...n),start=out.positions.length/3;out.positions.push(...q.flat());
  for(let i=0;i<4;i++)out.normals.push(...n.map(v=>v/len));
  out.uvs.push(0,0,0,1,1,1,1,0);out.indices.push(start,start+1,start+2,start,start+2,start+3);
}
export function createStationModel({app,plan}) {
  const root=new pc.Entity('AnimeStationExterior4'),materials=[],meshes=[];root.enabled=false;app.root.addChild(root);
  const device=app.graphicsDevice,position=(u,v,y)=>{let p=plan.at(u,v);return [p.x,y,-p.z];};
  let triangles=0,texture=null,destroyed=false;
  const render=(name,data,m)=>{
    const mesh=pc.createMesh(device,data.positions,{normals:data.normals,uvs:data.uvs,indices:data.indices}),one=new pc.Entity(name);
    meshes.push(mesh);triangles+=data.indices.length/3;
    one.addComponent('render',{type:'asset',meshInstances:[new pc.MeshInstance(mesh,m)],castShadows:false,receiveShadows:true});root.addChild(one);
  };
  const destroy=()=>{if(destroyed)return;destroyed=true;root.destroy();for(const mesh of meshes)if(!mesh.destroyed)mesh.destroy();for(const m of materials)m.destroy();texture?.destroy();};
  try{
    const groups=new Map();
    for(const b of plan.boxes){
      if(!groups.has(b.material))groups.set(b.material,meshData());
      for(const f of faces)face(groups.get(b.material),f.map(([x,y,z])=>position(b.u+x*b.w/2,b.v+z*b.d/2,b.y+y*b.h/2)),position(b.u,b.v,b.y));
    }
    for(const [key,data] of groups){const m=new pc.StandardMaterial();m.name='station-'+key;m.diffuse.set(...palette[key]);m.specular.set(.02,.02,.02);if(key==='glass'){m.opacity=.6;m.blendType=pc.BLEND_NORMAL;m.depthWrite=false;}m.update();materials.push(m);render('station4_'+key,data,m);}
    const sign=plan.boxes.find(b=>b.id==='nameboard'),v=sign.v+sign.d/2+.003,m=new pc.StandardMaterial();materials.push(m);m.useLighting=false;
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=128;const t=canvas.getContext('2d');t.fillStyle='#145c92';t.fillRect(0,0,1024,128);t.fillStyle='#ecd375';t.beginPath();t.arc(56,64,38,0,Math.PI*2);t.fill();t.fillStyle='#243f4d';t.font='700 42px system-ui';t.textAlign='center';t.fillText('4',56,78);t.textAlign='left';t.fillStyle='#fff';t.font='700 63px "Noto Sans CJK KR",sans-serif';t.fillText('인하대역',118,78);t.font='600 30px system-ui';t.fillText('Inha Univ. | Exit 4',605,66);
    texture=new pc.Texture(device,{width:1024,height:128,mipmaps:true});texture.setSource(canvas);m.diffuseMap=texture;m.diffuse.set(1,1,1);m.emissiveMap=texture;m.emissive.set(.65,.65,.65);m.cull=pc.CULLFACE_NONE;m.update();
    const data=meshData(),u=sign.w/2,y=sign.h/2;const q=[position(-u,v,sign.y-y),position(-u,v,sign.y+y),position(u,v,sign.y+y),position(u,v,sign.y-y)];
    face(data,q,position(0,v-.1,sign.y));// Canvas source and front-face winding both require reversal: actual browser confirmed U fix alone leaves text upside down.
    for(let i=0;i<data.uvs.length;i++)data.uvs[i]=1-data.uvs[i];render('station4_lettering',data,m);
    return Object.freeze({setActive(value){if(!destroyed)root.enabled=value===true;},status(){return {active:root.enabled===true,triangles,drawCalls:root.children.length,closed:true,navigation:false,provisional:true};},destroy});
  }catch(error){destroy();throw error;}
}
