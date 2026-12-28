// Capitale già sostenuto / da sostenere e quanto versa davvero l'investitore (parte scomputata dal suo credito)
const {chromium}=require('playwright');const {open,apriTutto}=require('./harness');const fs=require('fs');const path=require('path');
const file=process.argv[2],out=process.argv[3];fs.mkdirSync(out,{recursive:true});
const dati={nome:'Casa Ortelle',titolo:'Casa Ortelle',claim:'Ortelle',layoutVer:3,
  capitale:[{l:'Acquisto dell’immobile',v:47000,sost:true,pag:'scomputa'},{l:'Lavori',v:15000},{l:'Progetto',v:3000,sost:true,pag:'scomputa'},{l:'Atto',v:0}],
  composizione:[{l:'Abitazione',mq:136,pm:1200,cop:true,corpo:0}]};
(async()=>{const b=await chromium.launch();const errs=[];
  const p=await (await b.newContext({viewport:{width:1440,height:950},acceptDownloads:true})).newPage();p.on('pageerror',e=>{errs.push(e.message);console.log('PAGEERR',e.message)});
  await open(p,file,{init:`try{if(!sessionStorage.getItem('x')){localStorage.setItem('scheda-investimento-v2',${JSON.stringify(JSON.stringify(dati))});sessionStorage.setItem('x',1)}}catch(e){}`});await p.waitForTimeout(500);
  const txt=sel=>p.evaluate(s=>[...document.querySelectorAll(s)].map(x=>x.innerText.replace(/\s+/g,' ').trim()).join(' | '),sel);
  console.log('riquadro investitore:',await txt('#stage [data-b="investitore"]'));
  console.log('capitale:',await txt('#stage [data-b="capitale"] tr'));
  console.log('alla vendita:',await txt('#stage [data-b="capitale"] tr.gh.vd, #stage [data-b="capitale"] tr.vd ~ tr'));
  console.log('riepilogo in alto:',await txt('#sum'));
  console.log('riepilogo versamenti (pagina):',await p.evaluate(()=>{const b=document.querySelector('#stage [data-b="versamenti"]');return b?b.closest('.page').dataset.p+' · '+b.innerText.replace(/\s+/g,' '):'ASSENTE'}));
  await p.locator('#stage [data-b="versamenti"]').screenshot({path:path.join(out,'versamenti.png')});
  await p.locator('#stage .page[data-p="2"]').screenshot({path:path.join(out,'pagina2.png')});
  await p.locator('#stage [data-b="investitore"]').screenshot({path:path.join(out,'investitore.png')});
  await p.locator('#stage [data-b="capitale"]').screenshot({path:path.join(out,'capitale.png')});
  // editor: le due scelte
  await p.click('#cats [data-cat="conti"]');await p.waitForTimeout(200);console.log('editor totale:',await p.textContent('#totK'));
  await p.locator('#lCap').screenshot({path:path.join(out,'editor.png')});
  // lavori anch'essi già sostenuti: cambia il raggruppamento; poi anche scomputato: da versare 0
  await p.check('[data-c="capitale.1.sost"]');await p.waitForTimeout(300);console.log('tutti già sostenuti:',await txt('#stage [data-b="capitale"] tr.gh, #stage [data-b="capitale"] tr.sub'));
  await p.selectOption('[data-l="capitale.1.pag"]','scomputa');await p.waitForTimeout(300);console.log('tutto scomputato:',await txt('#stage [data-b="investitore"] .pair > div:first-child'));
  await p.selectOption('[data-l="capitale.1.pag"]','versa');await p.uncheck('[data-c="capitale.1.sost"]');await p.waitForTimeout(300);
  // scritta modificabile
  await apriTutto(p);await p.fill('#lRighe [data-lab="invScomputo"]','di cui {scomputo} scomputati da quanto ti dobbiamo');await p.waitForTimeout(300);
  console.log('scritta cambiata:',await txt('#stage [data-b="investitore"] .pair > div:first-child span'));
  // Excel
  await p.click('#mDati summary');const [d]=await Promise.all([p.waitForEvent('download',{timeout:60000}),p.click('#bXls2')]);const xf=path.join(out,'versa.xlsx');await d.saveAs(xf);
  const XLSX=require('./node_modules/xlsx');const wb=XLSX.readFile(xf);const ws=wb.Sheets[wb.SheetNames[0]];const rows=XLSX.utils.sheet_to_json(ws,{header:1});
  for(const r of rows)if(/^(Totale capitale|di cui|Da versare|Scomputati|Rientro totale|Rendimento sul capitale)/.test(String(r[0])))console.log('excel',r[0],'=',r[1]);
  // le pagine entrano ancora
  console.log('pagine:',await p.textContent('#pgInfo'));
  console.log('ERRORS',errs.length);await b.close()})();
