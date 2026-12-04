import assert from 'node:assert/strict';

const pages='https://kaluzy.github.io/gatherdraw/';
const worker='https://gatherdraw-payments-sandbox.kaluzyt.workers.dev';
async function get(url){
  let last;
  for(let attempt=1;attempt<=3;attempt++){
    try{
      const r=await fetch(url,{headers:{'Accept':'text/html,application/json,text/plain,*/*'},cache:'no-store',signal:AbortSignal.timeout(14000)});
      assert.equal(r.status,200,'Unexpected HTTP '+r.status+' at '+url);
      return r;
    }catch(e){last=e;if(attempt<3)await new Promise(r=>setTimeout(r,1500));}
  }
  throw last;
}
const liveConfig=await (await get(pages+'config.js')).text();
assert.match(liveConfig,/BETA_MODE:\s*true/);
assert.match(liveConfig,/API_BASE_URL:\s*['"]['"]/);
console.log('PASS: public homepage configuration remains free');

const html=await (await get(pages+'sandbox/')).text();
assert.ok(html.includes('SANDBOX QA'),'Sandbox warning missing');
assert.ok(html.includes('src="app.js"'),'Sandbox app script missing');
console.log('PASS: sandbox HTML reachable');

const config=await (await get(pages+'sandbox/config.js')).text();
assert.match(config,/BETA_MODE:\s*false/);
assert.match(config,/gatherdraw-payments-sandbox\.kaluzyt\.workers\.dev/);
console.log('PASS: sandbox frontend points only to test Worker');

const script=await (await get(pages+'sandbox/app.js')).text();
for(const required of ['invite-primary','Copy just the link','Copy full message','auditInvitations','paymentBlocked=false','Sandbox checkout is unavailable']){
  assert.ok(script.includes(required),'Published sandbox app missing: '+required);
}
console.log('PASS: streamlined share and payment guard scripts are live');

const health=await (await get(worker+'/api/health')).json();
assert.equal(health.healthy,true);
assert.equal(health.sandbox,true);
assert.equal(health.paymentConfigured,true);
assert.equal(health.analyticsConfigured,true);
console.log('PASS: Cloudflare Worker health is sandbox-only and configured');
console.log('NOTE: HTTP smoke cannot verify actual Stripe return URL, card payment, or private reveal browser interaction.');
