// Codice dell'archivio dimenticato: link di recupero monouso e "Mostra il codice"
const {chromium}=require('playwright');const {open}=require('./harness');const fs=require('fs');const path=require('path');
const file=process.argv[2],out=process.argv[3];fs.mkdirSync(out,{recursive:true});
const TOK='0123456789abcdef0123456789abcdef';let archivio='vecchio',usato=false;const calls=[];
const righe=()=>[{id:'00000000-0000-4000-8000-000000000001',nome:'Casa Ruggiano',titolo:'Casa Ruggiano',destinatario:'',creata:new Date().toISOString(),aggiornata:new Date().toISOString(),cartella:null,eliminata:null}];
async function supa(route){const fn=route.request().url().split('/rpc/')[1],b=JSON.parse(route.request().postData()||'{}');calls.push(fn);
  const ok=j=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(j)}),ko=(c,m)=>route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({code:c,message:m})});
  if(fn==='sc_nuovo_codice'){if(b.p_token!==TOK||usato)return ko('42501','Questo link di recupero non vale più: chiedine uno nuovo.');usato=true;archivio=b.p_codice;return ok(6)}
  if(fn==='sc_elenco')return ok(b.p_codice===archivio?righe():[]);if(fn==='sc_cartelle_elenco')return ok([]);return ok(null)}
(async()=>{const b=await chromium.launch();const errs=[];
  const C=await b.newContext({viewport:{width:1440,height:950}});await C.route('**/*supabase.co/**',supa);const p=await C.newPage();p.on('pageerror',e=>errs.push(e.message));
  await open(p,file,{url:'http://harness.local/?reset='+TOK});await p.waitForTimeout(500);
  console.log('si apre il recupero:',await p.isVisible('#archReset'),'| codice vecchio nascosto:',await p.isHidden('#archCode'));
  await p.screenshot({path:path.join(out,'recupero.png')});
  await p.fill('#codiceNuovo','corto');await p.click('#bReset2');await p.waitForTimeout(200);console.log('troppo corto:',await p.textContent('#archMsg'));
  await p.fill('#codiceNuovo','nuovo-codice-2026');await p.press('#codiceNuovo','Enter');await p.waitForTimeout(600);
  console.log('dopo:',await p.textContent('#archMsg'),'| schede:',await p.evaluate(()=>[...document.querySelectorAll('#archList .acard b')].map(x=>x.textContent).join(',')),'| url:',p.url());
  console.log('salvato sul dispositivo:',await p.evaluate(()=>localStorage.getItem('sc-codice')));
  await p.click('#bCodVedi');console.log('mostra il codice:',await p.textContent('#archInfo'));await p.screenshot({path:path.join(out,'mostra.png')});
  const D=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await D.route('**/*supabase.co/**',supa);const q=await D.newPage();q.on('pageerror',e=>errs.push(e.message));
  await open(q,file,{url:'http://harness.local/?reset='+TOK});await q.waitForTimeout(400);await q.fill('#codiceNuovo','altro-codice-99');await q.click('#bReset2');await q.waitForTimeout(400);
  console.log('secondo uso del link:',await q.textContent('#archMsg'));
  // codice normale: Invio una volta sola
  const n0=calls.filter(c=>c==='sc_elenco').length;await q.goto('http://harness.local/');await q.waitForTimeout(300);await q.tap('#mDati summary');await q.tap('#bArch2');await q.fill('#codice','nuovo-codice-2026');await q.press('#codice','Enter');await q.waitForTimeout(500);
  console.log('apri con Invio, letture elenco:',calls.filter(c=>c==='sc_elenco').length-n0,'| schede:',await q.evaluate(()=>document.querySelectorAll('#archList .acard').length));
  console.log('ERRORS',errs.length,errs.join(' | '));await b.close()})();
