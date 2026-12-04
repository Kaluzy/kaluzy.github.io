import assert from 'node:assert/strict';
import {test} from 'node:test';
import {webcrypto} from 'node:crypto';
import worker,{match,canonical,digest} from '../src/worker.mjs';
const data={people:[{name:'Amara',wish:'Books'},{name:'Jordan',wish:'Coffee'},{name:'Sam',wish:'Art'},{name:'Taylor',wish:'Sweets'},{name:'Chris',wish:'Hiking'},{name:'Drew',wish:'Plants'}],exclusions:[{a:0,b:1,mutual:true}],noSwaps:true,eventMeta:{event:'Friendsmas',style:'Secret Santa',budget:30,date:'December 24, 2026',note:'Celebrate!'}};
function db(){
 const draws=new Map(), analytics=new Map();
 return {markOld(event){const row=draws.get(event);if(row)row.created_at=Date.now()-100*86400*1000;},prepare(sql){
  let args=[];
  return {
   bind(...a){args=a;return this;},
   async first(){if(sql.startsWith('SELECT roster_hash'))return draws.get(args[0])||null;return null;},
   async run(){
    if(sql.startsWith('INSERT OR IGNORE')){const [event_id,session_id,roster_hash,encrypted_results,created_at]=args;if(!draws.has(event_id))draws.set(event_id,{event_id,session_id,roster_hash,encrypted_results,created_at});}
    if(sql.startsWith('UPDATE paid_draws')){for(const row of draws.values())if(row.created_at<args[0])row.encrypted_results='EXPIRED';}
    if(sql.startsWith('INSERT INTO aggregate')){const key=args.join(':');analytics.set(key,(analytics.get(key)||0)+1);}
    return{};
   },
   async all(){return{results:[...analytics].map(([k,v])=>({event:k,total:v}))};}
  };
 }};
}
const eventId='550e8400-e29b-41d4-a716-446655440000',sessionId='cs_test_abcdefghijklmnop';
function makeEnv(){return {STRIPE_SECRET_KEY:'sk_test_fake',STRIPE_PRICE_ID:'price_gatherdraw_test',APP_URL:'https://kaluzy.github.io/gatherdraw/',PACK_KEY:btoa(String.fromCharCode(...new Uint8Array(32).fill(9))).replace(/=/g,''),DB:db(),ADMIN_METRICS_TOKEN:'test_admin_token'};}
function mockStripe(){const original=globalThis.fetch;let paid=false,rosterHash='',refunded=false,product='price_gatherdraw_test';globalThis.fetch=async(url,init)=>{if(String(url).endsWith('/checkout/sessions')&&init?.method==='POST'){const body=new URLSearchParams(init.body);rosterHash=body.get('metadata[roster_hash]');return Response.json({id:sessionId,url:'https://checkout.stripe.com/c/pay/test'});}if(String(url).includes('/charges?'))return Response.json({data:[{status:'succeeded',refunded,amount_refunded:refunded?1000:0}]});if(String(url).includes('/line_items'))return Response.json({data:[{price:{id:product},quantity:1}]});if(String(url).includes('/checkout/sessions/'))return Response.json({id:sessionId,status:paid?'complete':'open',payment_status:paid?'paid':'unpaid',mode:'payment',client_reference_id:eventId,metadata:{app:'gatherdraw',roster_hash:rosterHash,participant_count:'6'},currency:'usd',amount_total:1000,payment_intent:'pi_test',livemode:false});return Response.json({error:'unexpected test API'}, {status:404});};return{setPaid:x=>{paid=x},setRefunded:x=>{refunded=x},setProduct:x=>{product=x},restore:()=>{globalThis.fetch=original},getHash:()=>rosterHash};}
const req=(url,method='GET',data)=>new Request(url,{method,headers:{Origin:'https://kaluzy.github.io',...(data?{'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined});
test('secure matching respects restrictions and no self-matches',()=>{for(let x=0;x<400;x++){const m=match(data.people,data.exclusions,true);assert.equal(new Set(m).size,6);m.forEach((j,i)=>{assert.notEqual(i,j);assert.notEqual(m[j],i)});assert.notEqual(m[0],1);assert.notEqual(m[1],0)}});
test('matching rejects impossible exclusions',()=>{assert.throws(()=>match(data.people,Array.from({length:5},(_,i)=>({a:0,b:i+1,mutual:true})),false),/impossible/i)});
test('stripe paid gate, idempotent draw, roster enforcement and private tokens',async()=>{const env=makeEnv(),mock=mockStripe();try{const can=canonical(data),rosterHash=await digest(can);const r=await worker.fetch(req('https://worker.test/api/checkout','POST',{eventId,rosterHash,participantCount:6}),env);assert.equal(r.status,200);assert.ok((await r.json()).url.startsWith('https://checkout.stripe.com'));
const before=await worker.fetch(req(`https://worker.test/api/verify?event_id=${eventId}&session_id=${sessionId}`),env);assert.notEqual(before.status,200);
mock.setPaid(true);const after=await worker.fetch(req(`https://worker.test/api/verify?event_id=${eventId}&session_id=${sessionId}`),env);assert.equal((await after.json()).paid,true);
const payload={...data,eventId,sessionId},first=await worker.fetch(req('https://worker.test/api/draw','POST',payload),env);assert.equal(first.status,200);const firstBody=await first.json();assert.equal(firstBody.invitations.length,6);assert.ok(firstBody.invitations.every(x=>x.token.split('.').length===3));const second=await worker.fetch(req('https://worker.test/api/draw','POST',payload),env);const secondBody=await second.json();assert.equal(secondBody.reused,true);assert.deepEqual(secondBody.invitations,firstBody.invitations);
const changed=await worker.fetch(req('https://worker.test/api/draw','POST',{...payload,people:[...payload.people.slice(0,5),{name:'New Person',wish:'Plants'}]}),env);assert.equal(changed.status,409);
const wrong=await worker.fetch(req('https://worker.test/api/verify?event_id=111e8400-e29b-41d4-a716-446655440000&session_id='+sessionId),env);assert.notEqual(wrong.status,200);
}finally{mock.restore()}});
test('CORS restriction, no public metrics and aggregate-only analytics',async()=>{const env=makeEnv();const bad=await worker.fetch(new Request('https://worker.test/api/analytics',{method:'POST',headers:{Origin:'https://attacker.example','Content-Type':'application/json'},body:JSON.stringify({event:'page_view'})}),env);assert.equal(bad.status,403);const metric=await worker.fetch(req('https://worker.test/api/metrics'),env);assert.equal(metric.status,401);const event=await worker.fetch(req('https://worker.test/api/analytics','POST',{event:'page_view',source:'organic'}),env);assert.equal(event.status,200);const authorized=await worker.fetch(new Request('https://worker.test/api/metrics',{headers:{Origin:'https://kaluzy.github.io',Authorization:'Bearer test_admin_token'}}),env);assert.equal((await authorized.json()).rows.length,1);});


test('sandbox only: never contact Stripe with a live secret key',async()=>{
 const env=makeEnv();env.STRIPE_SECRET_KEY='sk_live_FORBIDDEN';
 const data={eventId,rosterHash:'a'.repeat(64),participantCount:6};
 const r=await worker.fetch(req('https://worker.test/api/checkout','POST',data),env);
 assert.equal(r.status,500);
 assert.match((await r.json()).error,/sandbox-only/i);
 const h=await worker.fetch(req('https://worker.test/api/health'),env);
 assert.equal((await h.json()).paymentConfigured,false);
});

test('refunded or wrong-product payments cannot unlock an exchange',async()=>{
 const env=makeEnv(),mock=mockStripe();
 try{
  const rosterHash=await digest(canonical(data));
  await worker.fetch(req('https://worker.test/api/checkout','POST',{eventId,rosterHash,participantCount:6}),env);
  mock.setPaid(true);
  mock.setRefunded(true);
  const refund=await worker.fetch(req('https://worker.test/api/draw','POST',{...data,eventId,sessionId}),env);
  assert.equal(refund.status,402);
  mock.setRefunded(false);
  mock.setProduct('price_unrelated');
  const wrong=await worker.fetch(req('https://worker.test/api/draw','POST',{...data,eventId,sessionId}),env);
  assert.equal(wrong.status,402);
  mock.setProduct('price_gatherdraw_test');
  const valid=await worker.fetch(req('https://worker.test/api/draw','POST',{...data,eventId,sessionId}),env);
  assert.equal(valid.status,200);
 }finally{mock.restore()}
});

test('expired encrypted assignments cannot be reshuffled with the same payment',async()=>{
 const env=makeEnv(),mock=mockStripe();
 try{
  const rosterHash=await digest(canonical(data));
  await worker.fetch(req('https://worker.test/api/checkout','POST',{eventId,rosterHash,participantCount:6}),env);
  mock.setPaid(true);
  const first=await worker.fetch(req('https://worker.test/api/draw','POST',{...data,eventId,sessionId}),env);
  assert.equal(first.status,200);
  env.DB.markOld(eventId);
  await worker.scheduled(null,env);
  const repeated=await worker.fetch(req('https://worker.test/api/draw','POST',{...data,eventId,sessionId}),env);
  assert.equal(repeated.status,410);
  assert.match((await repeated.json()).error,/expired/i);
 }finally{mock.restore()}
});

test('excessively large bodies and other origin requests are rejected',async()=>{
 const env=makeEnv();
 const huge=await worker.fetch(new Request('https://worker.test/api/checkout',{method:'POST',headers:{Origin:'https://kaluzy.github.io'},body:'x'.repeat(26000)}),env);
 assert.equal(huge.status,413);
 const hostile=await worker.fetch(new Request('https://worker.test/api/checkout',{method:'POST',headers:{Origin:'https://other.example','Content-Type':'application/json'},body:'{}'}),env);
 assert.equal(hostile.status,403);
});