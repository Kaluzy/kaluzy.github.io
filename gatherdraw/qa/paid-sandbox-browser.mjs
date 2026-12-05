// ONE-SHOT sandbox-only browser verification. This script submits a Stripe PUBLIC TEST CARD.
// Never run against live Stripe. Do not log private links, session IDs, payment IDs or tokens.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const SITE='https://kaluzy.github.io/gatherdraw/sandbox/';
const API='https://gatherdraw-payments-sandbox.kaluzyt.workers.dev';
const roster=['Test Giver One','Test Giver Two','Test Giver Three','Test Giver Four','Test Giver Five','Test Giver Six'];
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let browser,page,stage='preflight';

async function fillInAnyFrame(page,selectors,value,optional=false){
  const deadline=Date.now()+(optional?3500:35000);
  do{
    for(const frame of page.frames()){
      for(const selector of selectors){
        const input=frame.locator(selector).first();
        try {
          if(await input.count() && await input.isVisible()){
            await input.fill(value,{timeout:1700});
            return true;
          }
        }catch(_){/* Could be transient re-render or frame navigation */ }
      }
    }
    await pause(400);
  }while(Date.now()<deadline);
  if(optional)return false;
  throw new Error('Stripe field unavailable');
}

async function assignmentsFromCards(page){
  const records=[];
  for(let i=0;i<roster.length;i++){
    const card=page.locator('.result-card').nth(i);
    const giver=(await card.locator('.result-card-top b').innerText()).trim();
    await card.locator('.invite-more summary').click();
    await card.getByRole('button',{name:'Copy just the link'}).click();
    const link=await page.evaluate(()=>navigator.clipboard.readText());
    const u=new URL(link);
    assert.equal(u.origin,'https://kaluzy.github.io');
    assert.equal(u.pathname,'/gatherdraw/sandbox/');
    assert.equal(u.searchParams.get('reveal'),'1');
    const token=u.hash.slice(1);
    assert.ok(token.length>40);
    const result=await page.evaluate(t=>window.GatherDrawEngine.decryptAssignment(t),token);
    assert.equal(result.giver,giver);
    assert.notEqual(result.recipient,giver);
    assert.ok(roster.includes(result.recipient));
    records.push({giver,recipient:result.recipient,token});
  }
  assert.equal(new Set(records.map(x=>x.giver)).size,6);
  assert.equal(new Set(records.map(x=>x.recipient)).size,6);
  return records;
}

try {
  // Explicit sandbox invariant before any request capable of creating a Checkout session.
  const h=await (await fetch(API+'/api/health',{signal:AbortSignal.timeout(16000)})).json();
  assert.equal(h.healthy,true);
  assert.equal(h.sandbox,true);
  assert.equal(h.paymentConfigured,true);
  browser=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
  const context=await browser.newContext({
    viewport:{width:390,height:844},
    acceptDownloads:true,
    permissions:['clipboard-read','clipboard-write']
  });
  page=await context.newPage();
  await page.goto(SITE,{waitUntil:'domcontentloaded',timeout:35000});
  const cfg=await page.evaluate(()=>window.GatherDrawSettings);
  assert.equal(cfg.BETA_MODE,false);
  assert.equal(cfg.API_BASE_URL,API);
  assert.ok((await page.locator('body').innerText()).includes('SANDBOX TEST ONLY'));
  stage='prepare-six-person-group';
  for(let i=0;i<3;i++) await page.locator('#addPerson').click();
  for(let i=0;i<roster.length;i++) await page.locator('.person-row:not(.wish-row) input[type=text]').nth(i).fill(roster[i]);
  await page.locator('#eventName').fill('GatherDraw One-Time Payment QA');
  await page.locator('#budget').fill('25');
  await page.waitForFunction(()=>document.querySelector('#tierStatus')?.textContent.includes('$10'),null,{timeout:20000});
  assert.match(await page.locator('#runDraw').innerText(),/checkout/i);
  stage='stripe-checkout-open';
  await page.locator('#runDraw').click();
  await page.waitForURL(u=>u.hostname==='checkout.stripe.com',{timeout:55000});
  assert.equal(new URL(page.url()).hostname,'checkout.stripe.com');
  console.log('PASS: six-person group creates a real hosted Stripe TEST checkout');

  stage='stripe-email';
  await fillInAnyFrame(page,[
    'input[type=email]','input[name=email]','input[id*=email i]'
  ],'gatherdraw-qa@example.com');
  stage='stripe-cardholder-optional';
  await fillInAnyFrame(page,[
    'input[autocomplete="cc-name"]','input[name="billingName"]','input[name="name"]'
  ],'GatherDraw Sandbox QA',true);
  stage='stripe-card-number';
  await fillInAnyFrame(page,[
    'input[autocomplete="cc-number"]','input[name="cardnumber"]','input[id="cardNumber"]',
    'input[placeholder*="1234 1234"]','input[data-elements-stable-field-name="cardNumber"]'
  ],'4242424242424242');
  stage='stripe-expiry';
  await fillInAnyFrame(page,[
    'input[autocomplete="cc-exp"]','input[name="exp-date"]','input[id="cardExpiry"]',
    'input[placeholder*="MM / YY"]','input[placeholder*="MM/YY"]'
  ],'1230');
  stage='stripe-cvc';
  await fillInAnyFrame(page,[
    'input[autocomplete="cc-csc"]','input[name="cvc"]','input[id="cardCvc"]',
    'input[placeholder*="CVC"]'
  ],'123');
  stage='stripe-postal-optional';
  await fillInAnyFrame(page,[
    'input[autocomplete="postal-code"]','input[name="postalCode"]','input[id*="postal" i]',
    'input[placeholder*="ZIP"]'
  ],'20852',true);
  stage='stripe-test-card-submit';
  let payButton=page.locator('button[type=submit]').last();
  if(!(await payButton.count())||!(await payButton.isVisible()))
    payButton=page.getByRole('button',{name:/Pay( now| \$|$)|Complete|Confirm/i}).last();
  assert.ok(await payButton.count(),'Stripe TEST payment button unavailable');
  await payButton.click({timeout:30000});
  await page.waitForURL(u=>u.origin==='https://kaluzy.github.io'&&u.pathname==='/gatherdraw/sandbox/',{timeout:120000});
  stage='verify-paid-return';
  await page.waitForFunction(()=>document.querySelector('#tierStatus')?.textContent.includes('Test payment verified'),null,{timeout:60000});
  assert.equal(await page.locator('.person-row:not(.wish-row) input[type=text]').count(),6);
  console.log('PASS: Stripe TEST payment returned to sandbox and was verified by the backend');

  stage='paid-draw';
  await page.locator('#runDraw').click();
  await page.locator('#results').waitFor({state:'visible',timeout:45000});
  assert.equal(await page.locator('.result-card').count(),6);
  const first=await assignmentsFromCards(page);
  console.log('PASS: six paid participants each get a valid encrypted link and unique recipient');

  stage='paid-idempotent-reload';
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#tierStatus')?.textContent.includes('Test payment verified'),null,{timeout:45000});
  await page.locator('#runDraw').click();
  await page.locator('#results').waitFor({state:'visible',timeout:45000});
  const again=await assignmentsFromCards(page);
  assert.deepEqual(again,first,'Reusing payment must reproduce the original private assignments');
  console.log('PASS: refreshing and drawing with the same paid session cannot reshuffle recipients');
  console.log('SUCCESS: controlled six-person SANDBOX-only checkout / paid draw / idempotency test completed');
} catch(e){
  console.error('INCOMPLETE: sandbox-only payment QA stage='+stage+'; error='+(e?.name||'Error'));
  // Log ONLY attribute names, types and placeholders, never input values, private URLs or tokens.
  if(page){
    try{
      const frames=[];
      for(const frame of page.frames()){
        const fields=await frame.locator('input').evaluateAll(els=>els.slice(0,30).map(el=>({
          id:el.id||'',name:el.getAttribute('name')||'',type:el.getAttribute('type')||'',
          placeholder:el.getAttribute('placeholder')||'',autocomplete:el.getAttribute('autocomplete')||''
        }))).catch(()=>[]);
        frames.push({origin:new URL(frame.url()).origin,fields});
      }
      console.log('SAFE_FIELD_METADATA '+JSON.stringify(frames).slice(0,4500));
    }catch(_){console.log('SAFE_FIELD_METADATA unavailable');}
  }

  // Fail rather than claiming full end-to-end success. Do not print secrets, URLs, or token payloads.
  process.exitCode=1;
} finally {
  if(browser)await browser.close().catch(()=>{});
}
