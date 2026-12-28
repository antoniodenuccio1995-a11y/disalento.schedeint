// Inquadratura delle foto: trascinare la copertina e le foto della galleria, zoom e "Centra" nel pannello rapido, PDF, telefono
const {chromium}=require('playwright');const {open,apriTutto}=require('./harness');const fs=require('fs');const path=require('path');const {execFileSync}=require('child_process');
const file=process.argv[2],out=process.argv[3];fs.mkdirSync(out,{recursive:true});
async function immagini(page){
  const list=await page.evaluate(()=>{const mk=(w,h,label)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');
      const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#3a6ea5');gr.addColorStop(.5,'#f2e6cf');gr.addColorStop(1,'#5b3b26');g.fillStyle=gr;g.fillRect(0,0,w,h);
      g.fillStyle='#c0392b';g.fillRect(w*.42,h*.42,w*.16,h*.16);g.fillStyle='#111';g.font=`${Math.round(h*.06)}px sans-serif`;g.fillText(label,20,h*.08);return c.toDataURL('image/jpeg',.9).split(',')[1]};
    return [mk(1200,1600,'copertina verticale'),mk(1600,1000,'oggi'),mk(1200,800,'progetto')]});
  return list.map((b,i)=>({name:['copertina','oggi','progetto'][i]+'.jpg',mimeType:'image/jpeg',buffer:Buffer.from(b,'base64')}));
}
const stato=p=>p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('scheda-investimento-v2')||'{}');return{pos:s.fotoPos,zoom:s.fotoZoom,g0:s.galleria&&s.galleria[0].pos,gz0:s.galleria&&s.galleria[0].zoom}});
async function trascina(p,sel,dx,dy){const b=await p.locator(sel).first().boundingBox();const x=b.x+b.width/2,y=b.y+b.height/2;
  await p.mouse.move(x,y);await p.mouse.down();for(let k=1;k<=8;k++)await p.mouse.move(x+dx*k/8,y+dy*k/8);await p.mouse.up();await p.waitForTimeout(500)}
(async()=>{const b=await chromium.launch();const errs=[];
  const ctx=await b.newContext({viewport:{width:1440,height:950},acceptDownloads:true});const p=await ctx.newPage();p.on('pageerror',e=>{errs.push(e.message);console.log('PAGEERR',e.message)});
  await open(p,file);await apriTutto(p);
  const imgs=await immagini(p);const pick=async(sel,f)=>{const [fc]=await Promise.all([p.waitForEvent('filechooser'),p.click(sel)]);await fc.setFiles(f);await p.waitForTimeout(500)};
  await pick('[data-slot="cover"] [data-img-pick]',[imgs[0]]);await pick('[data-slot="gal"][data-i="0"] [data-img-pick]',[imgs[1]]);await pick('[data-slot="gal"][data-i="1"] [data-img-pick]',[imgs[2]]);
  await p.click('#cats [data-cat="casa"]');await p.evaluate(()=>window.scrollTo(0,0));await p.waitForTimeout(300);
  console.log('cornici:',await p.locator('#stage [data-ph]').count(),'| stato iniziale',JSON.stringify(await stato(p)));
  // 1. trascinare la copertina verso il basso: si vede di più la parte alta (Y diminuisce); il pannello non si apre
  await trascina(p,'#stage [data-ph="cover"]',0,60);
  console.log('dopo trascinamento copertina:',JSON.stringify(await stato(p)),'| pannello aperto:',await p.isVisible('#qp'));
  await p.locator('#stage [data-b="foto"]').screenshot({path:path.join(out,'copertina-spostata.png')});
  // 2. clic senza muovere: si apre il pannello con la cornice e lo zoom
  await p.click('#stage [data-ph="cover"]');await p.waitForTimeout(300);
  console.log('pannello:',await p.isVisible('#qp'),'| cornice:',await p.locator('#qp .qframe').count(),'| zoom:',await p.locator('#qp [data-fz="cover"]').count());
  await p.evaluate(()=>{const r=document.querySelector('#qp [data-fz="cover"]');r.value='2';r.dispatchEvent(new Event('input',{bubbles:true}))});await p.waitForTimeout(500);
  console.log('zoom 2:',JSON.stringify(await stato(p)),'| background-size copertina:',await p.evaluate(()=>document.querySelector('#stage [data-ph="cover"]').style.backgroundSize));
  await trascina(p,'#qp .qframe',-80,0);console.log('trascinata nella cornice del pannello:',JSON.stringify(await stato(p)));
  await p.screenshot({path:path.join(out,'pannello-zoom.png')});
  // 3. PDF con lo zoom
  const pdf=async n=>{const [d]=await Promise.all([p.waitForEvent('download',{timeout:60000}),p.click('#bPdf')]);const f=path.join(out,n);await d.saveAs(f);await p.waitForFunction(()=>!document.getElementById('bPdf').disabled);return f};
  await p.keyboard.press('Escape');const pz=await pdf('zoom.pdf');
  // 4. Centra: posizione al centro, zoom 1
  await p.click('#stage [data-ph="cover"]');await p.waitForTimeout(200);await p.click('#qp [data-fcen="cover"]');await p.waitForTimeout(500);
  console.log('centra:',JSON.stringify(await stato(p)),'| background-size:',JSON.stringify(await p.evaluate(()=>document.querySelector('#stage [data-ph="cover"]').style.backgroundSize)));
  await p.keyboard.press('Escape');const pc=await pdf('centro.pdf');
  let diff='pdftoppm non disponibile';
  try{for(const [f,n] of [[pz,'zoom'],[pc,'centro']])execFileSync('pdftoppm',['-r','60','-f','1','-l','1','-png',f,path.join(out,'pdf-'+n)]);
    const a=fs.readFileSync(path.join(out,'pdf-zoom-1.png')),c=fs.readFileSync(path.join(out,'pdf-centro-1.png'));diff=a.equals(c)?'UGUALI (lo zoom non arriva nel PDF)':'diverse (lo zoom arriva nel PDF)'}catch(e){diff='errore: '+e.message}
  console.log('pagina 1 del PDF con zoom e al centro:',diff);
  // 5. galleria: trascinare la prima foto in orizzontale
  await p.locator('#stage [data-ph="gal"][data-i="0"]').scrollIntoViewIfNeeded();await trascina(p,'#stage [data-ph="gal"][data-i="0"]',70,0);
  console.log('galleria dopo trascinamento:',JSON.stringify(await stato(p)),'| pannello aperto:',await p.isVisible('#qp'));
  // 6. preset della copertina dall'editor
  await p.click('[data-fpre="50% 20%"]');await p.waitForTimeout(400);console.log('preset parte alta:',JSON.stringify(await stato(p)));
  // 7. la scheda resta in 3 pagine
  console.log('pagine:',await p.textContent('#pgInfo'));
  // 8. vista web: la copertina usa la stessa inquadratura
  await p.click('#vWeb');await p.waitForTimeout(500);console.log('vista web copertina:',await p.evaluate(()=>document.querySelector('#web .w-hero .bg').style.backgroundPosition));await p.click('#vA4');
  // 9. telefono: trascinare sulla scheda fa scorrere la pagina, la cornice nel pannello sposta la foto
  const saved=await p.evaluate(()=>localStorage.getItem('scheda-investimento-v2'));
  const M=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});const m=await M.newPage();m.on('pageerror',e=>{errs.push(e.message);console.log('PAGEERR m',e.message)});
  await open(m,file,{init:`try{if(!sessionStorage.getItem('x')){localStorage.setItem('scheda-investimento-v2',${JSON.stringify(saved)});sessionStorage.setItem('x',1)}}catch(e){}`});
  await m.tap('#tPv');await m.waitForTimeout(400);const cdp=await M.newCDPSession(m);
  const tocco=async(x,y,dx,dy)=>{await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});for(let k=1;k<=6;k++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx*k/6,y:y+dy*k/6}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await m.waitForTimeout(500)};
  const prima=JSON.stringify(await stato(m));const cb=await m.locator('#stage [data-ph="cover"]').boundingBox();
  await tocco(cb.x+cb.width/2,cb.y+cb.height/2,0,-40);console.log('telefono, scorrimento sulla copertina: posizione invariata',JSON.stringify(await stato(m))===prima);
  await m.tap('#stage [data-ph="cover"]');await m.waitForTimeout(400);const qb=await m.locator('#qp .qframe').boundingBox();
  console.log('telefono, pannello con la cornice:',!!qb);if(qb){await tocco(qb.x+qb.width/2,qb.y+qb.height/2,0,30);console.log('telefono, trascinata nella cornice:',JSON.stringify(await stato(m)))}
  await m.screenshot({path:path.join(out,'telefono-pannello.png')});
  console.log('ERRORS',errs.length);await b.close()})();
