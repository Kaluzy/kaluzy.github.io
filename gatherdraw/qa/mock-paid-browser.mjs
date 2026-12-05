// Automated simulated paid-return browser test. Uses no Stripe charge or credentials.
// The Worker itself is independently tested in api/test/worker.test.mjs.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createHash, randomBytes, webcrypto } from 'node:crypto';

const SITE='https://kaluzy.github.io/gatherdraw/sandbox/';
const API='https://gatherdraw-payments-sandbox.kaluzyt.workers.dev';
const eventId='550e8400-e29b-41d4-a716-446655440099';
const sessionId='cs_test_abcdefghijklmnopqrstuvw';
const names=['Mock Paid Alice','Mock Paid Ben','Mock Paid Cara','Mock Paid Devon','Mock Paid Em','Mock Paid Fran'];
const eventMeta={event:'Sandbox Mocked Paid Return',style:'Secret Santa',budget:25,date:'December 24, 2026',note:'QA only'};
const people=names.map((name,i)=>({id:'mock-'+i,name,phone:'',wish:''}));
const canonical={names,wishes:names.map(()=>''),exclusions:[],noSwaps:false,eventMeta};
const rosterHash=createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
const fields={eventName:eventMeta.event,theme:eventMeta.style,budget:'25',eventDate:'2026-12-24',eventNote:eventMeta.note,noSwaps:false};
const pending={eventId,rosterHash,people,exclusions:[],fields,created:Date.now()};
const url64=bytes=>Buffer.from(bytes).toString('base64url');

async function makeToken(payload){
  const keyBytes=randomBytes(32),iv=randomBytes(12);
  const key=await webcrypto.subtle.importKey('raw',keyBytes,'AES-GCM',false,['encrypt']);
  const cipher=await webcrypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(payload)));
  return [url64(iv),url64(cipher),url64(keyBytes)].join('.');
}
const invitations=await Promise.all(names.map(async (name,i)=>({
  name,
  token:await makeToken({v:1,giver:name,recipient:names[(i+1)%6],wish:'',...eventMeta})
})));
let browser,stage='init',drawCalls=0;
try {
  browser=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:390,height:844},locale:'en-US',permissions:['clipboard-read','clipboard-write']});
  const page=await context.newPage();
  // This is a front-end behavior test; payment verification and draw responses are simulated.
  await page.route(API+'/api/**',async route=>{
    const u=new URL(route.request().url());
    const path=u.pathname;
    const headers={'content-type':'application/json','access-control-allow-origin':'https://kaluzy.github.io','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'Content-Type,Authorization'};
    if(route.request().method()==='OPTIONS'){await route.fulfill({status:204,headers});return;}
    let value={},status=200;
    if(path==='/api/health')value={healthy:true,sandbox:true,paymentConfigured:true,analyticsConfigured:true};
    else if(path==='/api/verify'){
      if(u.searchParams.get('event_id')!==eventId||u.searchParams.get('session_id')!==sessionId){status=403;value={error:'Wrong test reference'};}
      else value={paid:true,eventId,rosterHash,participantCount:6,mode:'sandbox'};
    }else if(path==='/api/draw'){
      drawCalls++;
      const body=JSON.parse(route.request().postData()||'{}');
      if(body.eventId!==eventId||body.sessionId!==sessionId||JSON.stringify(body.people.map(p=>p.name))!==JSON.stringify(names)){status=409;value={error:'Mocked roster mismatch'};}
      else value={success:true,reused:drawCalls>1,invitations};
    }else if(path==='/api/checkout'){status=503;value={error:'Checkout must never start in paid return scenario'};}
    else value={recorded:true};
    await route.fulfill({status,headers,body:JSON.stringify(value)});
  });
  await page.addInitScript(d=>sessionStorage.setItem('gatherdraw_pending',JSON.stringify(d)),pending);
  stage='paid-return';
  await page.goto(SITE+'?paid=1&session_id='+sessionId,{waitUntil:'domcontentloaded',timeout:30000});
  await page.waitForFunction(()=>document.querySelector('#tierStatus')?.textContent.includes('Test payment verified'),null,{timeout:30000});
  assert.equal(await page.locator('.person-row:not(.wish-row) input[type=text]').count(),6);
  assert.equal(await page.locator('#eventName').inputValue(),eventMeta.event);
  assert.equal(await page.locator('#budget').inputValue(),'25');
  assert.equal(await page.evaluate(()=>location.search.includes('session_id')),false);
  console.log('PASS: simulated verified paid return restores all six people and removes session from URL');
  stage='mock-paid-draw';
  await page.locator('#runDraw').click();
  await page.locator('#results').waitFor({state:'visible',timeout:30000});
  assert.equal(await page.locator('.result-card').count(),6);
  const card=page.locator('.result-card').first();
  await card.locator('.invite-more summary').click();
  await card.getByRole('button',{name:'Copy just the link'}).click();
  const link=await page.evaluate(()=>navigator.clipboard.readText());
  const result=await page.evaluate(t=>window.GatherDrawEngine.decryptAssignment(t),new URL(link).hash.slice(1));
  assert.equal(result.giver,names[0]);
  assert.equal(result.recipient,names[1]);
  console.log('PASS: simulated paid draw creates six encrypted invitations and valid reveal');
  stage='paid-reload';
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#tierStatus')?.textContent.includes('Test payment verified'),null,{timeout:30000});
  await page.locator('#runDraw').click();
  await page.locator('#results').waitFor({state:'visible',timeout:30000});
  assert.equal(await page.locator('.result-card').count(),6);
  assert.equal(drawCalls,2);
  console.log('PASS: reload retains verified payment and reuses the event in the simulated backend');
} catch(e){
  console.error('FAIL: simulated paid-return browser QA stage='+stage+' error='+(e?.name||'Error'));
  process.exitCode=1;
} finally {
  if(browser)await browser.close().catch(()=>{});
}
