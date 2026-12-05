(function(){'use strict';
const $=id=>document.getElementById(id);const engine=window.GatherDrawEngine;const billing=window.GatherDrawBilling;const people=[];const exclusions=[];let invitations=[];let busy=false,toastTimer;let paidInfo=null;let eventId=null;let apiActive=false;let sandboxMode=false;let paymentBlocked=false;
function uid(){return crypto.randomUUID?crypto.randomUUID():String(Date.now())+'-'+String(engine.randInt(1e8))}
function toast(message){const x=$('toast');x.textContent=message;x.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>x.classList.remove('show'),2700)}
function addPerson(name='',phone='',wish='') {if(people.length>=60){toast('The beta supports up to 60 people per exchange.');return;}people.push({id:uid(),name,phone,wish});renderPeople();updateTier();}
function renderPeople(){const root=$('peopleList');root.replaceChildren();people.forEach((p,i)=>{const row=document.createElement('div');row.className='person-row';const number=document.createElement('span');number.className='person-number';number.textContent=String(i+1).padStart(2,'0');const ni=document.createElement('input');ni.type='text';ni.placeholder='Name';ni.maxLength=55;ni.autocomplete='off';ni.setAttribute('aria-label',`Participant ${i+1} name`);ni.value=p.name;ni.addEventListener('input',e=>{p.name=e.target.value;syncExclusionControls();updateTier();});const pi=document.createElement('input');pi.type='tel';pi.placeholder='Phone (optional)';pi.maxLength=25;pi.autocomplete='off';pi.setAttribute('aria-label',`Participant ${i+1} phone`);pi.value=p.phone;pi.addEventListener('input',e=>p.phone=e.target.value);const rem=document.createElement('button');rem.type='button';rem.className='remove-person';rem.textContent='×';rem.title=`Remove participant ${i+1}`;rem.setAttribute('aria-label',`Remove participant ${i+1}`);rem.addEventListener('click',()=>{people.splice(i,1);for(let j=exclusions.length-1;j>=0;j--)if(exclusions[j].a===p.id||exclusions[j].b===p.id)exclusions.splice(j,1);renderPeople();renderExclusions();});const gift=document.createElement('input');gift.type='text';gift.className='person-wish';gift.placeholder='Gift hint / wishlist idea (optional)';gift.maxLength=180;gift.value=p.wish;gift.setAttribute('aria-label',`Participant ${i+1} gift hint`);gift.addEventListener('input',e=>p.wish=e.target.value);row.append(number,ni,pi,rem);root.append(row);const hintRow=document.createElement('div');hintRow.className='person-row wish-row';hintRow.style.marginTop='-7px';hintRow.style.marginBottom='5px';hintRow.append(document.createElement('span'),gift);root.append(hintRow)});$('peopleCount').textContent=`${people.length} ${people.length===1?'person':'people'}`;syncExclusionControls();updateTier();}
function syncExclusionControls(){const a=$('excludedA'),b=$('excludedB'),av=a.value,bv=b.value;for(const el of[a,b]){el.replaceChildren(new Option('Choose person',''));for(const person of people){if(person.name.trim())el.add(new Option(person.name.trim(),person.id))}}if(people.some(p=>p.id===av))a.value=av;if(people.some(p=>p.id===bv))b.value=bv;renderExclusions()}
function renderExclusions(){const root=$('exclusionList');root.replaceChildren();for(const e of exclusions){const ap=people.find(p=>p.id===e.a),bp=people.find(p=>p.id===e.b);if(!ap||!bp)continue;const pill=document.createElement('span');pill.className='exclusion-chip';const label=document.createElement('span');label.textContent=`${ap.name||'Person'} ↔ ${bp.name||'Person'}`;const btn=document.createElement('button');btn.type='button';btn.textContent='×';btn.setAttribute('aria-label',`Remove exclusion between ${ap.name} and ${bp.name}`);btn.addEventListener('click',()=>{const i=exclusions.indexOf(e);if(i!==-1)exclusions.splice(i,1);renderExclusions();});pill.append(label,btn);root.append(pill)}}
function addExclusion(){const a=$('excludedA').value,b=$('excludedB').value;if(!a||!b||a===b){toast('Select two different people first.');return;}if(exclusions.some(e=>(e.a===a&&e.b===b)||(e.a===b&&e.b===a))){toast('That pair is already on your exclusion list.');return;}exclusions.push({a,b});$('excludedA').value='';$('excludedB').value='';renderExclusions();}
function showError(s){const el=$('formError');el.textContent=s;el.hidden=false;el.scrollIntoView({behavior:'smooth',block:'nearest'})}
function hideError(){$('formError').hidden=true;$('formError').textContent=''}
function dateText(s){if(!s)return 'Date to be announced';const d=new Date(s+'T12:00:00');return Number.isNaN(d.getTime())?'Date to be announced':new Intl.DateTimeFormat(undefined,{year:'numeric',month:'long',day:'numeric'}).format(d)}
function makeRevealURL(token){const u=new URL(window.location.href);u.hash=token;u.search='?reveal=1';return u.toString()}
function updateTier(){const v=people.filter(p=>p.name.trim()).length;const label=$('tierStatus');const btn=$('runDraw');if(!label||!btn)return;if(billing?.enabled()&&!apiActive&&v>5){label.textContent='Secure test checkout is temporarily unavailable.';btn.textContent='Checkout unavailable';return;}if(!apiActive){label.textContent='🎄 Beta gift! All group sizes are free while our secure paid checkout is being connected.';btn.innerHTML='Shuffle the names <span>✦</span>';return;}if(v<=5){label.textContent='🎁 Free for up to 5 people · No payment needed.';btn.innerHTML='Shuffle for free <span>✦</span>';}else if(paidInfo){label.textContent='✓ Test payment verified · Your group is ready for its draw.';btn.innerHTML='Make the secret draw <span>✦</span>';}else{label.textContent=`🎁 ${v} friends · $10 one-time organizer pass ${sandboxMode===true?'(sandbox test)':''}`;btn.textContent='Continue to secure $10 checkout ↗';}}
function canonicalData(valid,pairs,noSwaps,eventMeta){return {names:valid.map(p=>p.name.trim()),wishes:valid.map(p=>p.wish.trim()),exclusions:pairs,noSwaps,eventMeta};}
async function startCheckout(valid,canonical,rosterHash){eventId=crypto.randomUUID();const draft={eventId,rosterHash,people:people.map(p=>({...p})),exclusions:exclusions.map(e=>({...e})),fields:{eventName:$('eventName').value,theme:$('theme').value,budget:$('budget').value,eventDate:$('eventDate').value,eventNote:$('eventNote').value,noSwaps:$('noSwaps').checked},created:Date.now()};sessionStorage.setItem('gatherdraw_pending',JSON.stringify(draft));const order=await billing.post('/api/checkout',{eventId,rosterHash,participantCount:valid.length});if(!/^https:\/\/checkout\.stripe\.com\//.test(order.url))throw Error('Unexpected checkout destination.');billing.event('checkout_started');location.assign(order.url);}
async function runDraw(){if(busy)return;hideError();if(invitations.length){showError('An exchange already exists. Save your organizer pack and start a new exchange before drawing again.');return;}const valid=people.filter(p=>p.name.trim());if(valid.length<2){showError('Add at least two participants before drawing.');return;}if(people.some(p=>!p.name.trim()&&(p.phone.trim()||p.wish.trim()))){showError('One participant has details but no name. Add their name or remove that row.');return;}const event=$('eventName').value.trim();if(!event){showError('Give your exchange a name.');return;}const budget=Number($('budget').value);if(!Number.isFinite(budget)||budget<0||budget>10000){showError('Please use a budget from $0 to $10,000.');return;}const ids=new Map(valid.map((p,i)=>[p.id,i]));const pairs=exclusions.filter(e=>ids.has(e.a)&&ids.has(e.b)).map(e=>({a:ids.get(e.a),b:ids.get(e.b),mutual:true}));const noSwaps=$('noSwaps').checked;if(billing?.enabled()&&valid.length>5&&(!apiActive||!sandboxMode)){showError('Sandbox checkout is unavailable. No draw or payment was made.');return;}if(paidInfo&&valid.length<=5){showError('Restore the original paid group before drawing. Do not pay again.');return;}try{engine.matchPeople(valid,pairs,noSwaps)}catch(e){showError(e.message);return;}const eventMeta={event,style:$('theme').value,budget,date:dateText($('eventDate').value),note:$('eventNote').value.trim()};busy=true;const btn=$('runDraw');btn.disabled=true;btn.textContent='Making the magic…';try{
 const result=[];
 if(apiActive&&valid.length>5){const data=canonicalData(valid,pairs,noSwaps,eventMeta);const rosterHash=await billing.sha(data);if(!paidInfo){if(paymentBlocked){showError('Checkout may have completed but payment confirmation needs attention. Do not pay again—contact support.');return;}await startCheckout(valid,data,rosterHash);return;}if(paidInfo.rosterHash!==rosterHash){showError('The list or rules have changed since checkout. Restore the paid group before drawing. No new payment is required.');return;}const response=await billing.post('/api/draw',{eventId:paidInfo.eventId,sessionId:paidInfo.sessionId,people:valid.map(p=>({name:p.name.trim(),wish:p.wish.trim()})),exclusions:pairs,noSwaps,eventMeta});if(!response.success||response.invitations?.length!==valid.length)throw Error('Paid draw did not return every invitation');for(let i=0;i<valid.length;i++){if(response.invitations[i].name!==valid[i].name.trim())throw Error('Participant mismatch in paid draw');result.push({name:valid[i].name.trim(),phone:valid[i].phone.trim(),url:makeRevealURL(response.invitations[i].token)})}}
 else{const matches=engine.matchPeople(valid,pairs,noSwaps);for(let i=0;i<valid.length;i++){const giver=valid[i],recipient=valid[matches[i]];const token=await engine.encryptAssignment({v:1,giver:giver.name.trim(),recipient:recipient.name.trim(),wish:recipient.wish.trim(),...eventMeta});result.push({name:giver.name.trim(),phone:giver.phone.trim(),url:makeRevealURL(token)})}}
 const verified=await auditInvitations(result,valid,pairs,noSwaps);invitations=result;$('auditNote').textContent=verified;$('auditNote').hidden=false;renderInvitations();$('results').hidden=false;$('results').scrollIntoView({behavior:'smooth',block:'start'});toast(`${result.length} matching links created. One surprise for everyone!`);billing.event('draw_created');
 }catch(e){showError(e?.message||'Something went wrong. Try removing an exclusion.')}finally{busy=false;btn.disabled=false;updateTier()}}
// Locally confirm that every private link is valid and every recipient is unique.
// The organizer already holds these links; matching details are not displayed or uploaded.
async function auditInvitations(rows,requiredPeople,excluded=[],preventSwaps=false){
 const group=requiredPeople.map(p=>p.name.trim());
 if(rows.length!==group.length||group.length<2||group.length>60||new Set(group).size!==group.length)throw Error('The saved invitations have an invalid participant list.');
 const giverSet=new Set(group),recipientByGiver=new Map();
 for(const p of rows){
  if(!giverSet.has(p.name)||recipientByGiver.has(p.name))throw Error('Missing or duplicate invitation for '+p.name);
  let u;try{u=new URL(p.url);}catch{throw Error('A saved invitation URL is invalid.');}
  if(u.origin!==location.origin||u.searchParams.get('reveal')!=='1'||!u.hash||u.hash.length>16000)throw Error('An invitation does not belong to this GatherDraw website.');
  const allowed=u.pathname===location.pathname||u.pathname==='/gatherdraw/'||u.pathname==='/gatherdraw/sandbox/';
  if(!allowed)throw Error('A saved invitation has an unexpected destination.');
  const a=await engine.decryptAssignment(u.hash.slice(1));
  if(a.giver!==p.name||!giverSet.has(a.recipient)||a.recipient===p.name)throw Error('A private invitation failed the matching checks.');
  recipientByGiver.set(p.name,a.recipient);
 }
 if(new Set(recipientByGiver.values()).size!==group.length)throw Error('Two people were assigned the same gift recipient.');
 for(const x of excluded){const a=group[x.a],b=group[x.b];if(recipientByGiver.get(a)===b||(x.mutual&&recipientByGiver.get(b)===a))throw Error('An exclusion rule was not respected.');}
 if(preventSwaps){for(const [a,b] of recipientByGiver)if(recipientByGiver.get(b)===a)throw Error('A two-person swap was detected.');}
 return '✓ All '+group.length+' private links checked · no self-matches · one unique recipient each';
}
// Parse the CSV we generate, including commas and escaped quotes in participant names.
function parseOrganizerCsv(text){
 const rows=[],row=[];let cell='',quoted=false;
 const pushRow=()=>{row.push(cell);cell='';if(row.some(x=>x!==''))rows.push(row.slice());row.length=0;};
 for(let i=0;i<text.length;i++){
  const ch=text[i];
  if(quoted){if(ch==='"'&&text[i+1]==='"'){cell+='"';i++;}else if(ch==='"')quoted=false;else cell+=ch;}
  else if(ch==='"'){if(cell!=='')throw Error('Invalid organizer CSV formatting.');quoted=true;}
  else if(ch===','){row.push(cell);cell='';}
  else if(ch==='\n'){pushRow();}
  else if(ch==='\r'){if(text[i+1]==='\n')i++;pushRow();}
  else cell+=ch;
 }
 if(quoted)throw Error('Incomplete CSV quotation mark.');
 if(cell!==''||row.length)pushRow();
 if(rows.length<3||rows.length>61||rows[0].length!==3||rows[0][0].replace(/^\uFEFF/,'')!=='Participant'||rows[0][2]!=='Private reveal URL')throw Error('This is not a GatherDraw organizer pack.');
 const unfold=s=>/^'[=+\-@\t\r]/.test(s)?s.slice(1):s;
 return rows.slice(1).map(r=>{if(r.length!==3)throw Error('A saved invitation row has missing columns.');return{name:unfold(r[0]),phone:unfold(r[1]),url:r[2]};});
}
async function restorePack(ev){
 const file=ev.target.files?.[0],status=$('restoreStatus');if(!file)return;status.textContent='Checking backup…';
 try{
  if(file.size>200000)throw Error('Organizer backup is too large.');
  const restored=parseOrganizerCsv(await file.text());
  const msg=await auditInvitations(restored,restored);
  if(invitations.length&&!confirm('Replace your currently displayed invitations with this backup?')){status.textContent='Restore canceled.';return;}
  invitations=restored;renderInvitations();$('auditNote').textContent=msg;$('auditNote').hidden=false;
  $('results').hidden=false;$('results').scrollIntoView({behavior:'smooth',block:'start'});
  status.textContent='✓ Backup restored locally. Your private invitation links are ready.';
 }catch(e){status.textContent=e?.message||'Could not restore this organizer pack.';}
 finally{ev.target.value='';}
}
function participantMessage(p){return `A little surprise is waiting for you, ${p.name}! 🎁\nTap your private link to reveal your Secret Santa assignment:\n${p.url}\n\nKeep this link to yourself. Happy gifting!`}
async function copyText(value){try{await navigator.clipboard.writeText(value);toast('Copied!');}catch(e){const area=document.createElement('textarea');area.value=value;area.style.position='fixed';area.style.top='-2000px';document.body.append(area);area.focus();area.select();const ok=document.execCommand('copy');area.remove();toast(ok?'Copied!':'Copy not available in this browser.')}}
// One prominent sharing action per person; secondary channels are in a compact menu.
function renderInvitations(){
 const root=$('resultList');root.replaceChildren();
 for(const p of invitations){
  const card=document.createElement('article');card.className='result-card';
  const top=document.createElement('div');top.className='result-card-top';
  const name=document.createElement('b');name.textContent=p.name;
  const status=document.createElement('span');status.textContent='INVITE READY';
  top.append(name,status);
  const note=document.createElement('p');note.textContent='Only share this invitation with '+p.name+'.';
  const actions=document.createElement('div');actions.className='result-actions';
  const message=participantMessage(p);
  const phone=p.phone.replace(/[^+\d]/g,'');
  const hasPhone=phone.replace(/\D/g,'').length>=7;
  const smsURL=hasPhone?'sms:'+phone+'?&body='+encodeURIComponent(message):'';
  const share=document.createElement('button');share.type='button';share.className='invite-primary';
  share.textContent=navigator.share?'Share invite ↗':hasPhone?'Text invite ↗':'Copy invite';
  share.setAttribute('aria-label',`Share private invitation with ${p.name}`);
  share.addEventListener('click',async()=>{
   if(navigator.share){try{await navigator.share({title:'Your GatherDraw gift exchange',text:message});}catch(e){if(e?.name!=='AbortError')toast('Sharing unavailable here. Try More options.');}}
   else if(smsURL)window.location.href=smsURL;
   else copyText(message);
  });
  actions.append(share);
  const more=document.createElement('details');more.className='invite-more';
  const summary=document.createElement('summary');summary.textContent='More ▾';summary.setAttribute('aria-label',`More sharing options for ${p.name}`);
  more.append(summary);
  const menu=document.createElement('div');menu.className='invite-menu';
  function option(label,act){
   const button=document.createElement('button');button.type='button';button.textContent=label;
   button.addEventListener('click',()=>{act();more.open=false});menu.append(button);
  }
  function link(label,href,newTab=false){
   const a=document.createElement('a');a.textContent=label;a.href=href;
   if(newTab){a.target='_blank';a.rel='noopener noreferrer';}
   a.addEventListener('click',()=>{more.open=false});menu.append(a);
  }
  if(hasPhone)link('Text '+p.name,smsURL);
  link('WhatsApp','https://wa.me/?text='+encodeURIComponent(message),true);
  link('Email','mailto:?subject='+encodeURIComponent('Your personal GatherDraw assignment')+'&body='+encodeURIComponent(message));
  option('Copy just the link',()=>{copyText(p.url);billing.event('invite_copied')});
  option('Copy full message',()=>{copyText(message);billing.event('invite_copied')});
  more.append(menu);actions.append(more);
  card.append(top,note,actions);root.append(card);
 }
}
function downloadPack(){if(!invitations.length)return;const rows=[['Participant','Phone (provided by organizer)','Private reveal URL'],...invitations.map(p=>[p.name,p.phone,p.url])];const csv=rows.map(row=>row.map(val=>{let s=String(val);if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}).join(',')).join('\r\n');const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='gatherdraw-private-organizer-pack.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);toast('Organizer pack downloaded. Keep it private!')}
function reset(){if(invitations.length&&!confirm('Start a new exchange? The current result links will disappear from this page. Download your organizer pack first.'))return;invitations=[];paidInfo=null;eventId=null;paymentBlocked=false;try{sessionStorage.removeItem('gatherdraw_pending');sessionStorage.removeItem('gatherdraw_paid')}catch(_){ }$('results').hidden=true;$('auditNote').hidden=true;$('restoreStatus').textContent='';people.length=0;exclusions.length=0;for(let i=0;i<3;i++)addPerson();renderExclusions();$('eventName').value='The Holiday Gift Exchange';$('eventNote').value='';$('budget').value='25';$('theme').value='Secret Santa';$('noSwaps').checked=false;hideError();$('create').scrollIntoView({behavior:'smooth'})}
function fillDemo(){if(people.some(p=>p.name.trim())&&!confirm('Replace the current participant names with four examples?'))return;people.length=0;exclusions.length=0;[['Amara','','Loves books, candles and chai'],['Jordan','','Coffee beans or puzzles'],['Sam','','Anything handmade'],['Taylor','','Plant lovers and good snacks']].forEach(p=>addPerson(...p));$('eventName').value='Friendsmas Gift Swap';$('budget').value='30';$('eventNote').value='Bring your wrapped gift to our celebration!';renderExclusions();$('create').scrollIntoView({behavior:'smooth',block:'start'});toast('Example group added—try the draw!')}
function setNextDate(){const d=new Date(),y=d.getFullYear();let date=new Date(y,11,24);if(date<new Date(d.getFullYear(),d.getMonth(),d.getDate()))date=new Date(y+1,11,24);$('eventDate').value=`${date.getFullYear()}-12-24`}
async function openReveal(){const button=$('openReveal');button.disabled=true;const err=$('revealError');err.hidden=true;try{const token=window.location.hash.replace(/^#/,'');const v=await engine.decryptAssignment(token);$('revealTitle').textContent=`Hello, ${v.giver}!`;if(!$('revealAfter').hidden)return;$('revealBefore').textContent='The secret is out. Your gift is going to…';$('recipientName').textContent=v.recipient;$('revealInfo').replaceChildren();for(const line of [`🎁  ${v.event||'Gift exchange'}`,`✨  ${v.style||'Secret Santa'}`,`💰  Gift budget: $${Number(v.budget||0).toLocaleString('en-US')}`,`📅  ${v.date||'Date to be announced'}`,v.note?`💌  ${v.note}`:'']){if(!line)continue;const item=document.createElement('span');item.textContent=line;$('revealInfo').append(item)}$('revealWish').hidden=!v.wish;if(v.wish)$('revealWish').textContent=`💡 Gift hint from your recipient: ${v.wish}`;$('revealAfter').hidden=false;button.hidden=true;}catch(e){err.textContent=e.message;err.hidden=false;button.disabled=false}}
async function initializeBilling(){if(!billing?.enabled())return;try{const params=new URLSearchParams(location.search),stored=sessionStorage.getItem('gatherdraw_pending');if(params.has('payment_canceled')){if(stored){try{const d=JSON.parse(stored);if(Array.isArray(d.people)&&Array.isArray(d.exclusions)&&d.fields&&typeof d.fields==='object'){people.splice(0,people.length,...d.people);exclusions.splice(0,exclusions.length,...d.exclusions);for(const [name,value] of Object.entries(d.fields))if($(name))$(name).type==='checkbox'?$(name).checked=value:$(name).value=value;renderPeople();renderExclusions();}}catch(_){/* Invalid local draft: leave the default form unchanged. */}}sessionStorage.removeItem('gatherdraw_pending');params.delete('payment_canceled');history.replaceState(null,'',location.pathname+(params.toString()?'?'+params:'')+location.hash);toast('Checkout canceled. Your group is still here; no draw was made.');return;}const h=await billing.request('/api/health');if(!h.paymentConfigured||h.sandbox!==true)throw Error('Sandbox payment API is not ready');apiActive=true;sandboxMode=!!h.sandbox;updateTier();const prior=sessionStorage.getItem('gatherdraw_paid');if(params.get('paid')!=='1'&&prior){const old=JSON.parse(prior);const pending=sessionStorage.getItem('gatherdraw_pending');if(pending){const d=JSON.parse(pending);people.splice(0,people.length,...d.people);exclusions.splice(0,exclusions.length,...d.exclusions);for(const [name,value] of Object.entries(d.fields))if($(name))$(name).type==='checkbox'?$(name).checked=value:$(name).value=value;renderPeople();renderExclusions();const test=await billing.request('/api/verify?event_id='+encodeURIComponent(old.eventId)+'&session_id='+encodeURIComponent(old.sessionId));if(test.paid&&test.rosterHash===old.rosterHash){paidInfo=old;updateTier();return;}}}if(params.get('paid')!=='1'||!params.get('session_id'))return;if(!stored){paymentBlocked=true;showError('Payment returned, but your original group is not in this tab. Contact support with your payment receipt; do not pay again.');return;}const draft=JSON.parse(stored);if(Date.now()-draft.created>24*3600*1000){paymentBlocked=true;showError('Your checkout session is too old. Contact support; do not pay twice.');return;}people.splice(0,people.length,...draft.people);exclusions.splice(0,exclusions.length,...draft.exclusions);for(const [name,value] of Object.entries(draft.fields))if($(name))$(name).type==='checkbox'?$(name).checked=value:$(name).value=value;renderPeople();renderExclusions();const result=await billing.request('/api/verify?event_id='+encodeURIComponent(draft.eventId)+'&session_id='+encodeURIComponent(params.get('session_id')));if(!result.paid||result.eventId!==draft.eventId||result.rosterHash!==draft.rosterHash)throw Error('The returned checkout did not match this exchange. Contact support.');paidInfo={eventId:draft.eventId,sessionId:params.get('session_id'),rosterHash:draft.rosterHash};sessionStorage.setItem('gatherdraw_paid',JSON.stringify(paidInfo));paymentBlocked=false;eventId=draft.eventId;updateTier();billing.event('checkout_verified');toast('Payment verified! You can shuffle your secret matches now.');$('create').scrollIntoView({behavior:'smooth'});params.delete('paid');params.delete('session_id');history.replaceState(null,'',location.pathname+(params.toString()?'?'+params:'')+location.hash);
 }catch(e){paymentBlocked=true;updateTier();showError('Payment setup issue: '+(e?.message||'Unable to verify the payment')+'. Never pay twice; contact support.');}}
function start(){if(window.location.search.includes('reveal=1')){$('appMain').hidden=true;$('revealPage').hidden=false;$('openReveal').addEventListener('click',openReveal);if(!location.hash)$('revealError').textContent='This private link is missing its secret key. Ask the organizer to send you your personal invite.';if(!location.hash)$('revealError').hidden=false;return;}
 $('currentYear').textContent=new Date().getFullYear();setNextDate();for(let i=0;i<3;i++)addPerson();$('addPerson').addEventListener('click',()=>addPerson());$('addExclusion').addEventListener('click',addExclusion);$('fillExample').addEventListener('click',fillDemo);$('tryDemo').addEventListener('click',fillDemo);$('runDraw').addEventListener('click',runDraw);$('downloadPack').addEventListener('click',downloadPack);$('resetEvent').addEventListener('click',reset);$('restorePack').addEventListener('change',restorePack);initializeBilling();billing.event('page_view',new URLSearchParams(location.search).get('utm_source')||'direct');}
document.addEventListener('DOMContentLoaded',start);
})();