import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SITE='https://kaluzy.github.io/gatherdraw/sandbox/';
let browser;
try {
  browser=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
  const ctx=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true,permissions:['clipboard-read','clipboard-write']});
  const page=await ctx.newPage();
  await page.goto(SITE,{waitUntil:'domcontentloaded',timeout:30000});
  await page.locator('#eventName').fill('QA Sample Friendsmas');
  const names=['Ava QA','Ben QA','Chloe QA','Devon QA'];
  await page.locator('#addPerson').click();
  for(let i=0;i<names.length;i++)
    await page.locator('.person-row:not(.wish-row) input[type=text]').nth(i).fill(names[i]);
  await page.locator('#runDraw').click();
  await page.locator('#results').waitFor({state:'visible',timeout:25000});
  assert.equal(await page.locator('.result-card').count(),4);
  console.log('PASS: mobile four-person draw created four private invitations');
  await page.locator('#runDraw').click();
  await page.locator('#formError').waitFor({state:'visible'});
  assert.match(await page.locator('#formError').innerText(),/already exists/i);
  assert.equal(await page.locator('.result-card').count(),4);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Mobile result cards overflow the viewport');
  console.log('PASS: an existing draw cannot be reshuffled, mobile cards fit the screen');


  const first=page.locator('.result-card').first();
  assert.equal(await first.locator('.invite-primary').count(),1);
  assert.equal(await first.locator('.invite-more summary').count(),1);
  assert.ok(!(await first.innerText()).includes('YOU ARE GIFTING TO'));
  console.log('PASS: compact one-action sharing layout; recipients hidden on organizer cards');

  const giver=(await first.locator('.result-card-top b').innerText()).trim();
  await first.locator('.invite-more summary').click();
  await first.getByRole('button',{name:'Copy just the link'}).click();
  await page.waitForTimeout(250);
  const link=await page.evaluate(()=>navigator.clipboard.readText());
  assert.ok(link.startsWith(SITE+'?reveal=1#'),'Clipboard should contain only the reveal URL');
  assert.ok(!link.includes('\n'),'Clipboard contains extra greeting text');
  const privatePage=await ctx.newPage();
  await privatePage.goto(link,{waitUntil:'domcontentloaded',timeout:30000});
  await privatePage.locator('#revealPage').waitFor({state:'visible'});
  assert.equal(await privatePage.locator('#revealAfter').isHidden(),true);
  await privatePage.locator('#openReveal').click();
  await privatePage.locator('#revealAfter').waitFor({state:'visible'});
  const recipient=(await privatePage.locator('#recipientName').innerText()).trim();
  assert.ok(names.includes(recipient)&&recipient!==giver,'Recipient must belong to roster and differ from giver');
  console.log('PASS: copy-link opens standalone reveal page and reveals a valid private assignment');
  const broken=new URL(link),segments=broken.hash.slice(1).split('.');
  segments[2]=(segments[2][0]==='A'?'B':'A')+segments[2].slice(1);
  broken.hash=segments.join('.');
  const tampered=await ctx.newPage();
  await tampered.goto(broken.toString(),{waitUntil:'domcontentloaded',timeout:30000});
  await tampered.locator('#openReveal').click();
  await tampered.locator('#revealError').waitFor({state:'visible'});
  assert.equal(await tampered.locator('#revealAfter').isHidden(),true);
  console.log('PASS: changed private token refuses to reveal anyone');


  const file=join(tmpdir(),'gatherdraw-qa-organizer.csv');
  const [download]=await Promise.all([
    page.waitForEvent('download',{timeout:15000}),
    page.locator('#downloadPack').click()
  ]);
  await download.saveAs(file);
  const restore=await ctx.newPage();
  await restore.goto(SITE,{waitUntil:'domcontentloaded'});
  await restore.locator('#restorePack').setInputFiles(file);
  await restore.locator('#results').waitFor({state:'visible',timeout:25000});
  assert.equal(await restore.locator('.result-card').count(),4);
  console.log('PASS: organizer CSV backup restores all four private invitations');

  const paidSize=await ctx.newPage();
  await paidSize.goto(SITE,{waitUntil:'domcontentloaded'});
  for(let i=0;i<3;i++)await paidSize.locator('#addPerson').click();
  for(let i=0;i<6;i++)await paidSize.locator('.person-row:not(.wish-row) input[type=text]').nth(i).fill('QA Member '+(i+1));
  await paidSize.waitForFunction(()=>document.querySelector('#tierStatus')?.textContent.includes('$10'),null,{timeout:25000});
  assert.match(await paidSize.locator('#runDraw').innerText(),/checkout/i);
  assert.equal(await paidSize.locator('#results').isHidden(),true);
  console.log('PASS: six-person group shows sandbox checkout gate; no draw or payment was initiated');
  const canceled=await ctx.newPage();
  const originalDraft={
    eventId:'550e8400-e29b-41d4-a716-446655440022',
    rosterHash:'a'.repeat(64),
    people:Array.from({length:6},(_,i)=>({id:'qa-'+i,name:'Saved Participant '+(i+1),phone:'',wish:'Gift '+i})),
    exclusions:[{a:'qa-0',b:'qa-1'}],
    fields:{eventName:'Saved Holiday Exchange',theme:'Secret Santa',budget:'42',eventDate:'2026-12-24',eventNote:'Saved notes',noSwaps:true},
    created:Date.now()
  };
  await canceled.addInitScript(draft=>sessionStorage.setItem('gatherdraw_pending',JSON.stringify(draft)),originalDraft);
  await canceled.goto(SITE+'?payment_canceled=1',{waitUntil:'domcontentloaded',timeout:30000});
  await canceled.waitForFunction(()=>document.querySelector('#peopleCount')?.textContent.includes('6 people'),null,{timeout:25000});
  assert.equal(await canceled.locator('#eventName').inputValue(),'Saved Holiday Exchange');
  assert.equal(await canceled.locator('#budget').inputValue(),'42');
  assert.equal(await canceled.locator('.person-row:not(.wish-row) input[type=text]').nth(5).inputValue(),'Saved Participant 6');
  assert.equal(await canceled.locator('#noSwaps').isChecked(),true);
  assert.equal(await canceled.locator('.exclusion-chip').count(),1);
  await canceled.waitForFunction(()=>!location.search.includes('payment_canceled'));
  assert.equal(await canceled.evaluate(()=>sessionStorage.getItem('gatherdraw_pending')),null);
  console.log('PASS: canceled checkout restores all participant inputs and rules, removes stale URL flag');

  await browser.close();
  process.exit(0);
} catch(e) {
  if(browser)await browser.close().catch(()=>{});
  console.error('FAIL: browser flow QA - '+String(e?.message||e).replace(/#[A-Za-z0-9_.%-]+/g,'#REDACTED'));
  process.exit(1);
}
