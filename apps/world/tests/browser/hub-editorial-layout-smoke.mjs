// Offline CSS regression: real hub HTML, styles, art, hub.js and editorial.js.
// Account/backend scripts are deliberately stubbed; this does not test authentication.
// Run: node apps/world/tests/browser/hub-editorial-layout-smoke.mjs
// Optional: CHROMIUM_PATH, PLAYWRIGHT_MODULE, EVIDENCE_DIR, CAPTURE_BASELINE=1.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = process.env.WORLD_ROOT || fileURLToPath(new URL('../../', import.meta.url));
const games=JSON.parse(await readFile(resolve(root,'data/game-catalog.json'),'utf8')).games.filter(g=>g.id!=='campus');
const playable=games.filter(g=>g.status==='playable');
const simulations=games.filter(g=>g.platform.genre==='시뮬레이션');
const output = resolve(process.env.EVIDENCE_DIR || 'hub-editorial-layout-evidence');
await mkdir(output, { recursive: true });
const server = createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    const path = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!path.startsWith(root)) throw new Error('invalid path');
    const types = { '.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.mjs':'text/javascript', '.svg':'image/svg+xml', '.webp':'image/webp', '.png':'image/png', '.json':'application/json' };
    res.setHeader('Content-Type', types[extname(path)] || 'application/octet-stream');
    res.end(await readFile(path));
  } catch { res.writeHead(404); res.end(); }
});
let browser;
const results = [];
try {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(), headless:true, args:['--no-sandbox'] });
  for (const width of [320,390,700,768,1440]) {
    const page = await browser.newPage({ viewport:{width,height:1000}, deviceScaleFactor:1 });
    await page.route('**/*', route => {
      const request = route.request(), url = new URL(request.url());
      if (url.origin !== origin) return route.abort();
      if (request.resourceType() === 'script' && !['/game-catalog.js','/hub.js','/hub-editorial.js','/hub-renewal.js'].includes(url.pathname)) return route.fulfill({ contentType:'text/javascript',body:'' });
      return route.continue();
    });
    await page.goto(origin, {waitUntil:'networkidle'});
    await page.screenshot({path:resolve(output,`home-${width}.png`),fullPage:true});
    const metrics = await page.evaluate(() => {
      const el = s => document.querySelector(s);
      const box = s => {const b=el(s).getBoundingClientRect();return {x:b.x,y:b.y,width:b.width,height:b.height,right:b.right,bottom:b.bottom};};
      const style = s => getComputedStyle(el(s));
      const overlap = (a,b) => a.x<b.right && a.right>b.x && a.y<b.bottom && a.bottom>b.y;
      const art=box('.renewal-home .hero-media'),copy=box('.renewal-home .hero-content'),note=box('.renewal-home .hero-vignette');
      return { viewport:innerWidth, documentWidth:document.documentElement.scrollWidth, hero:box('.renewal-home .hero'),art,copy,note,
        artCopyOverlap:overlap(art,copy), noteCopyOverlap:overlap(note,copy), bodyBackground:style('body').backgroundColor,
        headerBackground:style('.header').backgroundColor,mainWidth:box('.main').width,
        overlay:getComputedStyle(el('.renewal-home .hero'),'::before').content,
        display:style('.renewal-home .hero').display,
        infoCards:[...document.querySelectorAll('.editorial-info-grid > *')].map(a=>({
          display:getComputedStyle(a).display, direction:getComputedStyle(a).flexDirection,
          decoration:getComputedStyle(a).textDecorationLine,
          children:[...a.children].map(c=>{const b=c.getBoundingClientRect();return {top:b.top,bottom:b.bottom};})})),
        gameCards:[...document.querySelectorAll('.portal-game')].map(a=>{
          const b=a.getBoundingClientRect(),cta=a.querySelector('.portal-game-link')?.getBoundingClientRect();
          const mascot=a.querySelector('.portal-official-mascot');
          return {width:b.width, height:b.height, x:b.x, ctaHeight:cta?.height ?? null,
            bodyFont:parseFloat(getComputedStyle(a.querySelector('.portal-card-body p')).fontSize),
            mascotSrc:mascot?.getAttribute('src'), mascotLoaded:!!mascot?.naturalWidth};}),
        controls:[...document.querySelectorAll('.portal-cta-row a')].map(a=>{const b=a.getBoundingClientRect();const hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return {text:a.textContent.trim(),hit:hit===a || a.contains(hit)};}) };
    });
    const heroImage=page.locator('.hero-media img');
    await heroImage.evaluate(i=>i.decode());
    metrics.sectionNavHeight=await page.locator('.renewal-section-nav').evaluate(e=>e.getBoundingClientRect().height);
    metrics.heroImageLoaded=await heroImage.evaluate(i=>i.naturalWidth>0);
    metrics.heroImageMobile=await heroImage.evaluate(i=>i.currentSrc.includes('hero-campus-mobile.webp'));
    await page.locator('[data-world-time="night"]').click();
    metrics.nightMode=await page.locator('#world-vista-img').evaluate(i=>i.src.includes('world-night.webp'));
    await page.locator('[data-world-time="day"]').click();
    metrics.dayMode=await page.locator('#world-vista-img').evaluate(i=>i.src.includes('world-day.webp'));
    const trigger=page.locator('[data-modal-title]').first();
    await trigger.click();
    metrics.dialogOpened=await page.locator('#preview-dialog').evaluate(d=>d.open && !!d.querySelector('#dialog-title').textContent);
    const dialogLaunch=page.locator('#preview-dialog .dialog-foot a');
    metrics.dialogCampusHref=await dialogLaunch.getAttribute('href');
    try { await dialogLaunch.click({trial:true,timeout:1500}); metrics.dialogCampusClickable=true; }
    catch {metrics.dialogCampusClickable=false;}
    await page.locator('#dialog-close').click();
    metrics.dialogClosed=await page.locator('#preview-dialog').evaluate(d=>!d.open);
    metrics.dialogFocusRestored=await trigger.evaluate(e=>e===document.activeElement);
    // Capture the previously missed lower-page sections after scrolling and loading lazy art.
    for(const [name,selector] of [['arcade','#game-cards'],['discover','.editorial-discover-more'],['news','.portal-info']]) {
      if(name==='arcade' && games.length===0) continue;
      const section=page.locator(selector); await section.scrollIntoViewIfNeeded();
      await page.waitForFunction(()=>[...document.querySelectorAll('.portal-poster img')].filter(i=>{
        const r=i.getBoundingClientRect();return r.top<innerHeight && r.bottom>0;
      }).every(i=>i.complete && i.naturalWidth>0));
      await section.screenshot({path:resolve(output,`${name}-${width}.png`)});
    }
    metrics.gameCards=await page.locator('.portal-game').evaluateAll(cards=>cards.map(a=>{
      const b=a.getBoundingClientRect(),cta=a.querySelector('.portal-game-link')?.getBoundingClientRect(),mascot=a.querySelector('.portal-official-mascot');
      return {width:b.width,height:b.height,x:b.x,ctaHeight:cta?.height ?? null,bodyFont:parseFloat(getComputedStyle(a.querySelector('.portal-card-body p')).fontSize),mascotSrc:mascot?.getAttribute('src'),mascotLoaded:!!mascot?.naturalWidth};
    }));
    // Exercise the editorial filter after the catalog has replaced fallback cards.
    await page.locator('[data-arcade-filter="simulation"]').click();
    metrics.filteredMascots=await page.locator('.portal-game:not([hidden]) .portal-official-mascot').count();
    await page.locator('[data-arcade-filter="all"]').click();
    await page.locator('#editorial-game-search').fill('검색결과없음12345');
    metrics.searchEmpty=await page.locator('.portal-game:not([hidden])').count();
    await page.locator('#editorial-game-search').fill('');
    metrics.restoredMascots=await page.locator('.portal-game:not([hidden]) .portal-official-mascot').count();
    for(const card of await page.locator('.portal-game').all()) {
      await card.scrollIntoViewIfNeeded();
      await page.screenshot({path:resolve(output,`game-${await card.getAttribute('data-game-id')}-${width}.png`)});
    }
    // Scroll each CTA into view and check real pointer targeting without following external links.
    metrics.campusLaunchHrefs=await page.locator('.hero-actions .btn-primary, .cta-actions .btn-primary').evaluateAll(links=>links.map(a=>a.getAttribute('href')));
    metrics.ctaClickable=[];
    for (const selector of ['.hero-actions .btn-primary','.hero-actions .btn-secondary','.cta-actions .btn-primary']) {
      const locator=page.locator(selector); await locator.scrollIntoViewIfNeeded();
      try { await locator.click({trial:true,timeout:1500}); metrics.ctaClickable.push(true); }
      catch {metrics.ctaClickable.push(false);}
    }
    metrics.gameCtaClickable=[];
    for(const locator of await page.locator('.portal-game-link').all()) {
      await locator.scrollIntoViewIfNeeded();
      try { await locator.click({trial:true,timeout:1500});metrics.gameCtaClickable.push(true); }
      catch { metrics.gameCtaClickable.push(false); }
    }
    metrics.panels={};
    for (const panel of ['ranking','friends','messages','account','settings']) {
      await page.goto(origin+'/#'+panel,{waitUntil:'networkidle'});
      metrics.panels[panel]=await page.evaluate(p=>({visible:!document.querySelector(`[data-view="${p}"]`).hidden,body:getComputedStyle(document.body).backgroundColor,header:getComputedStyle(document.querySelector('.header')).backgroundColor,main:getComputedStyle(document.querySelector('.main')).padding,overflow:document.documentElement.scrollWidth>innerWidth}),panel);
    }
    metrics.publicPages={};
    for(const name of ['privacy','support','updates']){
      await page.goto(origin+'/'+name+'.html',{waitUntil:'networkidle'});
      metrics.publicPages[name]=await page.evaluate(()=>({title:document.title,overflow:document.documentElement.scrollWidth>innerWidth,heading:document.querySelector('h1')?.textContent.trim()}));
      await page.screenshot({path:resolve(output,`${name}-${width}.png`),fullPage:true});
    }
    results.push(metrics); await page.close();
  }
  await writeFile(resolve(output,'metrics.json'),JSON.stringify(results,null,2));
  if (!process.env.CAPTURE_BASELINE) for (const r of results) {
    assert.equal(r.documentWidth,r.viewport,'no horizontal overflow');
    assert.equal(r.infoCards.length,4);
    for(const card of r.infoCards){
      assert.equal(card.display,'flex','shortcut anchors and button keep flex layout');
      assert.equal(card.direction,'column');
      assert.equal(card.decoration,'none','cards are not styled as inline text links');
      for(let i=1;i<card.children.length;i++) assert.ok(card.children[i].top>=card.children[i-1].bottom,'shortcut text rows remain separate');
    }
    assert.equal(r.gameCards.length,games.length);
    assert.equal(r.filteredMascots,simulations.length,'simulation filter follows genre');
    assert.equal(r.restoredMascots,games.length,'all filter restores all official mascots');
    assert.equal(r.gameCtaClickable.length,playable.length);
    assert.ok(r.gameCtaClickable.every(Boolean),'all four game links accept pointer clicks');
    for(const card of r.gameCards){
      if(card.ctaHeight!==null) assert.ok(card.ctaHeight>=44,'play CTA has a comfortable touch target');
      assert.equal(card.mascotSrc,'/campus/icons/icon-512.png');
      assert.equal(card.mascotLoaded,true,'official public mascot loads');
      if(r.viewport<=700){assert.ok(card.width>=r.viewport-32,'mobile game card fills available width');assert.ok(card.bodyFont>=14);}
    }
    if(r.viewport<=700) assert.ok(r.gameCards.every(c=>c.x===r.gameCards[0]?.x),'mobile games use one column');
    else if(r.gameCards.length>1) assert.ok(r.gameCards[1].x>r.gameCards[0].x,'larger screens retain multiple columns');
    assert.equal(r.bodyBackground,'rgb(11, 17, 30)','renewed home theme');
    assert.equal(r.headerBackground,'rgba(11, 17, 30, 0.98)','renewed home header');
    assert.ok(r.art.x<=r.hero.x+1 && r.art.right>=r.hero.right-1,'hero image fills hero');
    assert.ok(r.copy.x>=r.hero.x-1 && r.copy.right<=r.hero.right+1,'hero copy stays inside hero');
    assert.equal(r.ctaClickable.length,3);
    assert.ok(r.ctaClickable.every(Boolean),'hero links and bottom launch accept pointer clicks');
    assert.deepEqual(r.campusLaunchHrefs,['/campus/?lobby=1','/campus/?lobby=1']);
    assert.equal(r.dialogCampusHref,'/campus/?lobby=1');
    assert.ok(r.dialogCampusClickable,'open preview launch accepts pointer clicks');
    assert.ok(r.heroImageLoaded,'responsive hero image loads');
    assert.equal(r.heroImageMobile,r.viewport<=768);
    if(r.viewport<=768) assert.ok(r.sectionNavHeight<=90,'section navigation remains compact');
    assert.equal(r.searchEmpty,0,'search hides non-matching games');
    assert.ok(r.nightMode && r.dayMode && r.dialogOpened && r.dialogClosed && r.dialogFocusRestored);
    for(const p of Object.values(r.panels)){assert.equal(p.visible,true);assert.equal(p.overflow,false);}
    for(const p of Object.values(r.publicPages)){assert.ok(p.heading);assert.equal(p.overflow,false,'public page has no horizontal overflow');}
  }
  console.log(JSON.stringify({mode:process.env.CAPTURE_BASELINE?'baseline':'assertions passed',output,viewports:results.map(r=>r.viewport)}));
} finally {
  try { await browser?.close(); }
  finally { if (server.listening) await new Promise(r=>server.close(r)); }
}
