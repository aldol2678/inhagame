import { journalName } from './campus-journal.js';

// Original vector scenery drawn entirely with canvas paths. The preview and file
// use the same four fixed plates, independent of the game canvas and DOM images.
const ink = '#123a49', paper = '#fff8e6', orange = '#ce4d2e';
function tools(c) {
  function box(x,y,w,h,color) { c.fillStyle=color; c.fillRect(x,y,w,h); }
  function disc(x,y,r,color,ry=r) {
    c.fillStyle=color; c.beginPath(); c.ellipse(x,y,r,ry,0,0,Math.PI*2); c.fill();
  }
  function stroke(color,width,...points) {
    c.beginPath(); c.moveTo(points[0],points[1]);
    for (let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
    if (width) { c.lineWidth=width; c.strokeStyle=color; c.stroke(); }
    else { c.closePath(); c.fillStyle=color; c.fill(); }
  }
  const poly = (color,...p) => stroke(color,0,...p);
  function wash(y,end,a,b) {
    const g=c.createLinearGradient(0,y,0,end);
    g.addColorStop(0,a); g.addColorStop(1,b);
    box(0,y,540,end-y,g);
  }
  function text(value,x,y,size,color,align='left',max=490) {
    c.fillStyle=color; c.textAlign=align;
    c.font='bold '+size+'px system-ui, "Noto Sans CJK KR", sans-serif';
    c.fillText(value,x,y,max);
  }
  return {box,disc,stroke,poly,wash,text};
}

const foliage = [
  ['#164650','#207169','#569356'], ['#b8492f','#eb7937','#ffb441'],
  ['#91752f','#daa833','#ffda61'], ['#17494a','#428557','#9cb64a']
];
function scenery(c,id,t) {
  const {box,disc,stroke,poly,wash,text}=t;
  const lake=id==='poi.inkyung-pond', gate=id==='poi.main-gate', clock=id==='poi.building-5';
  wash(0,287,lake?'#3a618b':clock?'#2167a2':gate?'#3388ac':'#186b94',lake?'#ffae78':'#ffedc3');
  disc(lake?176:396,lake?172:117,lake?48:34,'#ffdf95');
  function cloud(x,y,r) {
    for(const [dx,dy,size] of [[0,0,1],[-.75,.37,.61],[.95,.28,.75],[1.73,.57,.43]]) {
      disc(x+dx*r,y+dy*r,r*size,'#fff4d7');
    }
    disc(x+.18*r,y+r*.82,r*2.65,'#fff4d7',r*.24);
  }
  cloud(66,108,38); cloud(485,153,47); cloud(180,168,16);
  for(const [x,y,r] of [[284,87,10],[314,77,7],[266,65,5]]) {
    stroke(ink,2,x-r,y-4,x,y,x+r,y-5);
  }
  poly('#6e9f9a',0,280,0,230,92,201,190,234,351,173,487,214,540,183,540,300);
  for(let i=0;i<25;i++) {
    const x=22*i, y=162+(i*43)%71;
    box(x,y,18,110,'#93b7b2');
    box(x,y,5,110,'#bcd3c7');
  }
  function tree(x,y,r,i) {
    const [shade,leaf,light]=foliage[i%4];
    disc(x,y-r*1.4,r,shade,r*1.16);
    disc(x-r*.4,y-r*1.74,r*.83,leaf);
    disc(x+r*.36,y-r*2.04,r*.62,leaf);
    disc(x-r*.12,y-r*2.25,r*.62,light);
    disc(x-r*.74,y-r*1.95,r*.36,light);
    poly(ink,x-r*.10,y,x,y-r*1.92,x+r*.09,y);
    stroke(ink,r*.075,x,y-r,x+r*.49,y-r*1.62);
    stroke(ink,r*.06,x,y-r*1.32,x-r*.49,y-r*1.8);
  }
  for(let i=0;i<30;i++) tree(19*i,285,17+(i*17)%20,i);
  function hall(x,y,s) {
    c.save(); c.translate(x,y); c.scale(s,s);
    box(-213,-136,426,136,'#ecd4ae');
    for(const u of [-206,160]) {
      box(u,-126,46,126,'#488296');
      for(let i=1;i<4;i++) box(u+11.5*i,-126,1.5,126,'#f8ebcc');
    }
    box(-155,-139,310,139,'#809fa0');
    for(let i=0;i<5;i++) {
      box(-154,-110+i*23,308,13,'#265573');
      box(-212,-99+i*23,424,2,'#ffe3bc');
    }
    for(let i=-4;i<=4;i++) {
      box(i*37-6,-123,13,123,'#b7a38a'); box(i*37-7,-123,9,123,paper);
    }
    box(-165,-145,330,24,paper);
    box(-162,-121,324,6,'#18384a77');
    for(const i of [-1,0,1]) {
      const top=-175+Math.abs(i)*6;
      box(i*23,top,1.6,35,ink); box(i*23+1,top,20,13,[ink,paper,orange][i+1]);
    }
    disc(11,-169,3,orange);
    c.restore();
  }
  if(lake) {
    wash(277,419,'#ffba77','#247285');
    poly('#38878b',0,274,174,274,24,354,0,382);
    poly('#377b80',540,276,272,276,344,325,540,402);
    poly('#ffe4a1',163,277,188,277,232,404,116,404);
    for(let i=0;i<95;i++) {
      const x=(i*103)%540, y=280+(i*29)%123;
      box(x,y,12+(i*37)%52,1+i%3,['#f3b17a','#fff0b9','#26727c','#559494'][i%4]);
    }
    poly('#224d4a',540,275,305,277,274,312,540,347);
    for(let i=0;i<7;i++) tree(527-i*27,310-i*4,20+i%3*5,i);
    for(const x of [306,338,410,456]) {
      box(x,226,9,99,'#913f2b'); box(x+1,226,3,99,'#ffb461');
    }
    for(let i=0;i<17;i++) box(305+10*i,288,3,30,ink);
    box(296,286,176,5,'#cc6933'); box(287,314,193,13,ink); box(287,314,193,4,'#ffc175');
    poly(ink,263,226,327,204,382,165,437,204,501,226,479,239,288,239);
    poly('#2b596a',263,226,327,204,382,165,348,226);
    stroke('#ffdf88',3,263,226,501,226); disc(382,165,5,ink);
    for(let i=0;i<2;i++){
      const x=222+i*36,y=349+i*12;
      disc(x,y,13,paper,6); disc(x+8,y-7,5,ink); box(x+12,y-7,5,2,'#ffc168');
      disc(x-1,y+10,18,'#fff1c6',1);
    }
    tree(27,336,69,1); tree(76,302,32,2);
  } else {
    wash(266,426,'#9cae56','#2c7060');
    if(clock) {
      box(20,180,500,122,paper);
      for(let i=0;i<13;i++) {
        const x=41+i*38;
        disc(x,203,14,'#327689'); box(x-14,203,28,94,'#327689');
        box(x-1,189,2,108,'#b1d6c7');
      }
      for(let i=0;i<3;i++) box(20,218+i*25,500,9,paper);
      box(290,91,74,211,'#a2b6aa'); box(301,91,63,211,'#fff1d1');
      box(313,148,39,154,ink);
      for(let i=0;i<7;i++) box(313,163+i*20,39,2,'#c9d2bc');
      disc(332,119,21,ink); disc(332,119,18,paper);
      stroke(ink,3,322,112,332,119,343,107);
    } else if(gate) hall(270,265,.54);
    else hall(270,293,1.04);
    const top=gate?265:302;
    poly('#f8cb87',226,top,314,top,500,425,40,425);
    if(!gate && !clock) {
      for(let i=0;i<9;i++) box(151-i*8,293+i*7,238+16*i,4,'#8d7861');
    } else if(gate) {
      poly('#67777b',244,top,296,top,457,425,83,425);
      for(let i=0;i<7;i++) {
        const x=180+i*29;
        poly(paper,x,360,x+15,360,x+(i-3)*5+15,380,x+(i-3)*5,380);
      }
      for(const x of [136,404]) {
        box(x,182,5,145,ink); stroke(ink,4,x-22,205,x+2,179,x+26,205);
        for(const j of [-22,26]) disc(x+j,206,8,'#fff9c6');
      }
    }
    for(const dir of [-1,1]) {
      for(let i=0;i<5;i++) tree(270+dir*(97+i*39),top+19+i*11,18+i*12,(dir+2+i)%4);
    }
    if(gate) {
      for(const x of [-10,375]) {
        box(x,300,176,52,'#edd2a1'); box(x,307,176,35,ink);
        text('I N H A',x+88,331,17,paper,'center');
      }
    }
  }
  for(let i=0;i<26;i++) {
    const x=i%2 ? (i*57)%136 : 540-(i*53)%123;
    disc(x,391+i%7*4,15+(i*41)%31,foliage[i%4][i%3]);
  }
}

export function paintPostcard(canvas, visits, cover, fullSize=false) {
  if (!visits.length || new Set(visits).size!==visits.length ||
      !visits.includes(cover) || !visits.every(id=>journalName(id))) return false;
  const scale=fullSize ? 2 : 1;
  canvas.width=540*scale; canvas.height=675*scale;
  const c=canvas.getContext('2d');
  if (!c) return false;
  c.scale(scale,scale);
  const t=tools(c), {box,disc,text,stroke}=t;
  box(0,0,540,675,paper);
  c.save();
  c.beginPath(); c.rect(18,18,504,385); c.clip();
  try { scenery(c,cover,t); }
  catch {
    // Basic illustrated cover for a partial drawing API.
    box(18,18,504,385,'#90c9c8'); box(18,263,504,140,'#488a83');
    box(206,148,128,115,'#ffdd91'); box(177,263,186,6,paper);
  } finally { c.restore(); }
  text('I N H A   W O R L D     /     C A M P U S   W A L K',34,440,12,'#34695e');
  text(journalName(cover),32,505,53,ink,'left',330);
  c.save(); c.translate(450,470); c.rotate(-.16);
  disc(0,0,49,orange); disc(0,0,46,paper); disc(0,0,41,orange); disc(0,0,40,paper);
  text('INHA',0,-11,12,orange,'center'); text('산책',0,15,22,orange,'center');
  disc(0,26,2,orange); c.restore();
  c.setLineDash([5,5]); stroke('#adab92',1.5,30,531,510,531); c.setLineDash([]);
  text('걸어온 길',34,563,17,ink);
  const dx=476/visits.length;
  if (visits.length>1) stroke('#8ca69b',2,32+dx/2,598,508-dx/2,598);
  visits.forEach((id,i)=>{
    const x=32+dx*(i+.5);
    disc(x,598,19,id===cover?orange:ink);
    text(String(i+1),x,604,17,paper,'center');
    text(journalName(id),x,646,21,ink,'center',dx-6);
  });
  return true;
}
