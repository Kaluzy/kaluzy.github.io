/* GatherDraw matching and private-link engine. Browser-only, no stored assignments. */
(function(root){
'use strict';
const encoder=new TextEncoder(),decoder=new TextDecoder();
function randInt(max){if(!Number.isInteger(max)||max<1)throw new Error('Invalid random range');const upper=4294967296,limit=upper-(upper%max),slot=new Uint32Array(1);let v;do{crypto.getRandomValues(slot);v=slot[0]}while(v>=limit);return v%max;}
function shuffled(arr){const a=arr.slice();for(let i=a.length-1;i>0;i--){const j=randInt(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;}
function matchPeople(people,exclusions=[],preventSwaps=false){
 if(!Array.isArray(people)||people.length<2||people.length>60)throw new Error('Add between 2 and 60 participants.');
 const n=people.length;const names=people.map(p=>String(p.name||'').trim());if(names.some(x=>!x))throw new Error('Everyone needs a name.');
 if(new Set(names.map(x=>x.toLocaleLowerCase())).size!==names.length)throw new Error('Use distinct participant names so links are never mixed up.');
 if(preventSwaps&&n===2)throw new Error('Preventing two-person swaps needs at least three participants.');
 const ban=Array.from({length:n},(_,i)=>new Set([i]));
 for(const pair of exclusions){const a=Number(pair.a),b=Number(pair.b);if(Number.isInteger(a)&&Number.isInteger(b)&&a>=0&&b>=0&&a<n&&b<n&&a!==b){ban[a].add(b);if(pair.mutual!==false)ban[b].add(a)}}
 const choices=ban.map((v,i)=>shuffled(Array.from({length:n},(_,j)=>j).filter(j=>!v.has(j))));if(choices.some(x=>!x.length))throw new Error('These exclusions leave somebody with no possible recipient.');
 const assigned=Array(n).fill(-1),used=Array(n).fill(false);let attempts=0;
 function backtrack(remaining){if(!remaining.length)return true;if(++attempts>400000)return false;
  let best=-1,cands=null;
  for(const g of remaining){const avail=choices[g].filter(r=>!used[r]&&(!preventSwaps||assigned[r]!==g));if(!avail.length)return false;if(cands===null||avail.length<cands.length){best=g;cands=avail;if(avail.length===1)break;}}
  const rest=remaining.filter(g=>g!==best);
  for(const r of shuffled(cands)){assigned[best]=r;used[r]=true;
   if(backtrack(rest))return true;
   assigned[best]=-1;used[r]=false;
  }
  return false;
 }
 if(!backtrack(shuffled([...Array(n).keys()])))throw new Error('No valid draw exists with these exclusions. Remove a restriction and try again.');
 return assigned;
}
function b64url(bytes){let raw='';for(const c of bytes)raw+=String.fromCharCode(c);return btoa(raw).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function from64url(str){const raw=atob(str.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-str.length%4)%4));return Uint8Array.from(raw,c=>c.charCodeAt(0));}
async function encryptAssignment(value){
 if(!crypto.subtle)throw new Error('Private links need HTTPS or localhost.');
 const rawKey=crypto.getRandomValues(new Uint8Array(32));const key=await crypto.subtle.importKey('raw',rawKey,'AES-GCM',false,['encrypt']);const iv=crypto.getRandomValues(new Uint8Array(12));
 const cipher=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,encoder.encode(JSON.stringify(value))));
 return [b64url(iv),b64url(cipher),b64url(rawKey)].join('.');
}
async function decryptAssignment(token){
 if(!crypto.subtle||!token||token.length>16000)throw new Error('This reveal link is invalid.');
 const parts=token.split('.');if(parts.length!==3)throw new Error('This reveal link is incomplete.');
 try{const [iv,cipher,rawKey]=parts.map(from64url);if(iv.length!==12||rawKey.length!==32||cipher.length<16)throw new Error('Bad token');
  const key=await crypto.subtle.importKey('raw',rawKey,'AES-GCM',false,['decrypt']);const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv},key,cipher);const o=JSON.parse(decoder.decode(clear));if(o.v!==1||typeof o.recipient!=='string'||typeof o.giver!=='string')throw new Error('Invalid data');return o;
 }catch(e){throw new Error('Unable to open this gift assignment. Please ask your organizer for your personal link.');}
}
root.GatherDrawEngine={matchPeople,encryptAssignment,decryptAssignment,randInt};
})(window);