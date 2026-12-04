import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const read=p=>readFileSync(resolve(root,p),'utf8');
const live=read('gatherdraw/config.js');
const qa=read('gatherdraw/sandbox/config.js');
const ui=read('gatherdraw/sandbox/app.js');
const html=read('gatherdraw/sandbox/index.html');
const wrangler=read('gatherdraw/api/wrangler.jsonc');
const worker=read('gatherdraw/api/src/worker.mjs');

test('public site remains free: never silently enable paid checkout',()=>{
  assert.match(live,/BETA_MODE:\s*true/);
  assert.match(live,/API_BASE_URL:\s*['"]['"]/);
});
test('sandbox API and Stripe return URL stay isolated from public site',()=>{
  assert.match(qa,/BETA_MODE:\s*false/);
  assert.match(qa,/API_BASE_URL:\s*['"]https:\/\/gatherdraw-payments-sandbox\.kaluzyt\.workers\.dev/);
  assert.equal(JSON.parse(wrangler.replace(/^\s*\/\/.*$/gm,'')).vars.APP_URL,'https://kaluzy.github.io/gatherdraw/sandbox/');
});
test('all JS DOM IDs exist on the sandbox page',()=>{
  const ids=[...new Set([...ui.matchAll(/\$\(['"]([^'"]+)['"]\)/g)].map(m=>m[1]))];
  for(const id of ids) assert.ok(html.includes('id="'+id+'"') || html.includes("id='"+id+"'"),'Missing DOM ID: '+id);
});
test('sandbox includes all frontend scripts',()=>{
  for(const filename of ['engine.js','config.js','billing.js','app.js'])assert.ok(html.includes('src="'+filename+'"'));
});
test('client refuses larger paid-size draws until sandbox checkout is healthy',()=>{
  assert.ok(ui.includes('billing?.enabled()&&valid.length>5&&(!apiActive||!sandboxMode)'));
  assert.ok(ui.includes("billing.post('/api/draw'"));
  assert.ok(ui.includes("billing.request('/api/verify?"));
  assert.ok(ui.includes('if(invitations.length){showError('));
});
test('organizer sees a single primary invitation action and optional channels',()=>{
  assert.ok(ui.includes('invite-primary'));
  assert.ok(ui.includes('invite-more'));
  assert.ok(ui.includes('Copy just the link'));
  assert.ok(ui.includes('Copy full message'));
  assert.ok(ui.includes('WhatsApp'));
  assert.ok(ui.includes('mailto:'));
});
test('private reveal and local organizer pack have recovery and validation checks',()=>{
  assert.ok(ui.includes('engine.decryptAssignment'));
  assert.ok(ui.includes('async function auditInvitations'));
  assert.ok(ui.includes('function parseOrganizerCsv'));
  assert.ok(ui.includes('async function restorePack'));
});
test('backend rejects live Stripe secrets, refunds and unverified payments',()=>{
  assert.ok(worker.includes("startsWith('sk_test_')"));
  assert.ok(worker.includes('live Stripe keys are prohibited'));
  assert.ok(worker.includes("s.payment_status!=='paid'"));
  assert.ok(worker.includes('amount_refunded>0'));
});
test('backend prevents reshuffling and restricts origin and metrics',()=>{
  assert.ok(worker.includes('INSERT OR IGNORE INTO paid_draws'));
  assert.ok(worker.includes("encrypted_results==='EXPIRED'"));
  assert.ok(worker.includes("const corsOrigin = 'https://kaluzy.github.io'"));
  assert.ok(worker.includes("req.headers.get('Authorization')"));
});
test('no real Stripe secret embedded in public JavaScript',()=>{
  for(const [name,source] of [['live config',live],['sandbox config',qa],['sandbox app',ui],['backend',worker]])
    assert.doesNotMatch(source,/sk_(?:live|test)_[A-Za-z0-9]{20,}/,'Potential hardcoded secret in '+name);
});
