// Correzioni del controllo: avviso PDF con pagina piena, riepilogo senza scomputo, "Alla vendita" senza simbolo isolato
const {chromium}=require('playwright');const {open}=require('./harness');const fs=require('fs');const path=require('path');
const file=process.argv[2],out=process.argv[3];fs.mkdirSync(out,{recursive:true});
const base={nome:'Casa Ortelle',layoutVer:3,composizione:[{l:'Abitazione',mq:0,pm:0,cop:true,corpo:120000}]};
(async()=>{const b=await chromium.launch();const errs=[];
  const apri=async(dati)=>{const p=await (await b.newContext({viewport:{width:1440,height:950},acceptDownloads:true})).newPage();p.on('pageerror',e=>errs.push(e.message));
    await open(p,file,{init:`if(!sessionStorage.x){localStorage.setItem('scheda-investimento-v2',${JSON.stringify(JSON.stringify(dati))});sessionStorage.x=1}`});await p.waitForTimeout(400);return p};
  const txt=(p,sel)=>p.evaluate(s=>[...document.querySelectorAll(s)].map(x=>x.innerText.replace(/\s+/g,' ').trim()).join(' | '),sel);
  // caso 3: già sostenuti senza scomputo
  let p=await apri({...base,capitale:[{l:'Acquisto dell’immobile',v:47000,sost:true},{l:'Lavori',v:15000},{l:'Progetto',v:3000,sost:true}],costiVendita:[{l:'Provvigione agenzia, IVA inclusa',t:'pct',v:5,on:true}]});
  console.log('caso 3:',await txt(p,'#stage [data-b="versamenti"]'));
  console.log('rip1 senza ripetizione:',await p.evaluate(()=>document.querySelectorAll('#stage [data-b="ripartizione"] .st ul').length),'| riga alla vendita:',await txt(p,'#stage [data-b="capitale"] tr.gh.vd'));
  await p.locator('#stage [data-b="capitale"]').screenshot({path:path.join(out,'caso3-capitale.png')});
  // esempio senza fasi: niente "€" isolato
  p=await apri({...base,capitale:[{l:'Acquisto',v:47000},{l:'Lavori',v:15000}],costiVendita:[{l:'Provvigione agenzia',t:'pct',v:5,on:true},{l:'Spese di vendita',t:'eur',v:1500,on:true}]});
  console.log('senza fasi, badge:',await p.evaluate(()=>[...document.querySelectorAll('#stage [data-b="capitale"] tr.gh i')].map(i=>i.textContent).join(',')||'nessuno'),'| due costi:',await txt(p,'#stage [data-b="capitale"] tr.vd, #stage [data-b="capitale"] tr.f3'));
  await p.locator('#stage [data-b="capitale"]').screenshot({path:path.join(out,'due-costi.png')});
  // pagina troppo piena: avviso prima del PDF
  p=await apri({...base,capitale:[{l:'Acquisto',v:47000,sost:true,pag:'scomputa'},{l:'Lavori',v:15000},{l:'Progetto',v:3000,sost:true,pag:'scomputa'},{l:'Imprevisti',v:3000},{l:'Atto',v:3000}],
    comparabili:[{l:'Casa A',mq:120,prezzo:110000},{l:'Casa B',mq:150,prezzo:140000},{l:'Casa C',mq:90,prezzo:85000}],costiVendita:[{l:'Provvigione agenzia',t:'pct',v:5,on:true},{l:'Spese di vendita',t:'eur',v:1500,on:true}]});
  console.log('pagine:',await p.textContent('#pgInfo'));
  let scaricato=false;p.on('download',()=>{scaricato=true});await p.click('#bPdf');await p.waitForTimeout(500);
  console.log('avviso:',await p.isVisible('#pdfWarn'),await p.textContent('#pdfWarnT'),'| scaricato subito:',scaricato);await p.screenshot({path:path.join(out,'avviso-pdf.png')});
  const [d]=await Promise.all([p.waitForEvent('download',{timeout:60000}),p.click('#pdfOk')]);console.log('scarica così:',d.suggestedFilename());
  await p.click('#bPdf');await p.waitForTimeout(300);await p.click('#pdfFix');await p.waitForTimeout(600);console.log('sistemo → scheda:',await p.evaluate(()=>document.getElementById('ed').dataset.cat),'| avviso chiuso:',await p.isHidden('#pdfWarn'));
  // telefono: tendina non tagliata
  const C=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const q=await C.newPage();q.on('pageerror',e=>errs.push(e.message));
  await open(q,file,{init:`localStorage.setItem('scheda-investimento-v2',${JSON.stringify(JSON.stringify({...base,capitale:[{l:'Acquisto',v:47000,sost:true,pag:'scomputa'}]}))})`});await q.waitForTimeout(300);
  await q.tap('#cats [data-cat="conti"]');await q.waitForTimeout(200);console.log('telefono tendina:',JSON.stringify(await q.evaluate(()=>{const s=document.querySelector('[data-l="capitale.0.pag"]');return{w:Math.round(s.getBoundingClientRect().width),testo:s.options[s.selectedIndex].text,sw:document.documentElement.scrollWidth}})));
  console.log('ERRORS',errs.length,errs.join(' | '));await b.close()})();
