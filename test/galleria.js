// Foto della galleria: trascinare e ingrandire anche con le stesse proporzioni della cornice e anche le foto intere ("Non ritagliare")
const {chromium}=require('playwright');const {open,apriTutto}=require('./harness');
(async()=>{const b=await chromium.launch();const errs=[];const p=await (await b.newContext({viewport:{width:1440,height:950}})).newPage();p.on('pageerror',e=>{errs.push(e.message);console.log('PAGEERR',e.message)});
  await open(p,process.argv[2]);await apriTutto(p);
  const mk=async(w,h)=>Buffer.from(await p.evaluate(([w,h])=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');const gr=g.createLinearGradient(0,0,w,h);gr.addColorStop(0,'#2a6');gr.addColorStop(1,'#a52');g.fillStyle=gr;g.fillRect(0,0,w,h);return c.toDataURL('image/jpeg',.9).split(',')[1]},[w,h]),'base64');
  for(const [i,w,h] of [[0,1200,900],[1,1200,900],[2,1600,900]]){const [fc]=await Promise.all([p.waitForEvent('filechooser'),p.click(`[data-slot="gal"][data-i="${i}"] [data-img-pick]`)]);await fc.setFiles([{name:'g'+i+'.jpg',mimeType:'image/jpeg',buffer:await mk(w,h)}]);await p.waitForTimeout(500)}
  // come nella scheda Ortelle: tutte "Non ritagliare"
  for(const i of [0,1])if(!(await p.isChecked(`[data-c="galleria.${i}.fit"]`)))await p.check(`[data-c="galleria.${i}.fit"]`);await p.waitForTimeout(400);
  const st=()=>p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('scheda-investimento-v2'));return s.galleria.map(g=>`${g.fit?'intera':'ritagliata'} ${g.pos} z${g.zoom}`).join(' | ')});
  console.log('prima:',await st(),'| cornici:',await p.locator('#stage [data-ph="gal"]').count());
  const drag=async(sel,dx)=>{const el=p.locator(sel);await el.scrollIntoViewIfNeeded();const bb=await el.boundingBox();const x=bb.x+bb.width/2,y=bb.y+bb.height/2;await p.mouse.move(x,y);await p.mouse.down();for(let k=1;k<=10;k++)await p.mouse.move(x+dx*k/10,y);await p.mouse.up();await p.waitForTimeout(500)};
  await drag('#stage [data-ph="gal"][data-i="0"]',60);await drag('#stage [data-ph="gal"][data-i="2"]',-60);
  console.log('dopo il trascinamento:',await st(),'| messaggio:',await p.textContent('#status'),'| pannello aperto:',await p.isVisible('#qp'));
  // zoom dal pannello su una foto intera
  await p.click('#stage [data-ph="gal"][data-i="1"]');await p.waitForTimeout(300);
  console.log('pannello: cornici',await p.locator('#qp .qframe').count(),'| spunte foto intera',await p.locator('#qp [data-c^="galleria."]').count());
  await p.evaluate(()=>{const r=document.querySelector('#qp [data-fz="gal"][data-fi="1"]');r.value='2';r.dispatchEvent(new Event('input',{bubbles:true}))});await p.waitForTimeout(400);
  console.log('zoom 2 sulla foto intera:',await st(),'| stile:',await p.evaluate(()=>document.querySelector('#stage [data-ph="gal"][data-i="1"]').style.backgroundSize));
  await p.evaluate(()=>{const r=document.querySelector('#qp [data-fz="gal"][data-fi="0"]');r.value='0.6';r.dispatchEvent(new Event('input',{bubbles:true}))});await p.waitForTimeout(400);
  console.log('zoom indietro 60%:',await st(),'| etichetta:',await p.textContent('#qp [data-fzv="gal"][data-fi="0"]'),'| stile:',await p.evaluate(()=>document.querySelector('#stage [data-ph="gal"][data-i="0"]').style.backgroundSize));
  await p.click('#stage [data-ph="cover"]').catch(()=>{});
  await p.locator('#stage [data-b="galleria"]').screenshot({path:'out/galleria.png'});
  await p.uncheck('#qp [data-c="galleria.1.fit"]');await p.waitForTimeout(400);console.log('tolta la spunta dal pannello:',await st(),'| pannello ancora aperto:',await p.isVisible('#qp'));
  console.log('ERRORS',errs.length);await b.close()})();
