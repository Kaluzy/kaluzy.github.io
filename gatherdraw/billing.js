(function(root){'use strict';
const config=root.GatherDrawSettings||{};
const base=String(config.API_BASE_URL||'').replace(/\/+$/,'');
function enabled(){return /^https:\/\//.test(base)&&config.BETA_MODE!==true;}
async function request(path,options){if(!enabled())throw Error('Paid checkout is not available during the free beta.');const res=await fetch(base+path,{cache:'no-store',...options});let payload;try{payload=await res.json()}catch{throw Error('Unable to read the payment service response.')}if(!res.ok)throw Error(payload.error||'The payment service is unavailable.');return payload;}
function post(path,data){return request(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});}
function event(eventName,source='direct'){const metricBase=String(config.ANALYTICS_API_BASE_URL||'').replace(/\/+$/,'')||(enabled()?base:'');if(!/^https:\/\//.test(metricBase))return;fetch(metricBase+'/api/analytics',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event:eventName,source:String(source).slice(0,32)}),keepalive:true}).catch(()=>{});}
async function sha(obj){const d=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(obj)));return Array.from(new Uint8Array(d),b=>b.toString(16).padStart(2,'0')).join('');}
const api={enabled,post,request,event,sha};root.GatherDrawBilling=api;
})(window);