const canvas=document.querySelector('canvas'), c=canvas.getContext('2d'), jet=document.querySelector('img'), sea=new Image()
sea.src='sea.webp'
c.scale(2,2)
let audio,on=true,active=false,paused=false,keys={},target,last,time,score,hp,x,y,shield,wave,fire,enemies,shots,red,sparks,drops,level,kills,boss
function tone(freq,duration=.1,volume=.04,end=freq){
 if(!on||!audio)return
 const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime
 o.type='triangle';o.frequency.value=freq;o.frequency.exponentialRampToValueAtTime(end,t+duration)
 g.gain.value=volume;g.gain.exponentialRampToValueAtTime(.0001,t+duration)
 o.connect(g).connect(audio.destination);o.start();o.stop(t+duration)
}
sound.onclick=mute.onclick=()=>{on=!on;sound.textContent=on?'SOUND ON':'SOUND OFF';mute.textContent=on?'♫':'×';tone(720)}
launch.onclick=()=>{
 if(window.AudioContext){audio??=new AudioContext();audio.resume()}
 tone(160,.6,.15,800)
 document.body.className='play';canvas.hidden=controls.hidden=false
 active=true;paused=false;pause.textContent='Ⅱ';target=null;keys={}
 time=score=shield=wave=fire=kills=0;hp=5;level=1;x=240;y=655
 enemies=[];shots=[];red=[];sparks=[];drops=[];boss=null
 last=performance.now();requestAnimationFrame(frame)
}
function finish(win){
 active=false;document.body.className='';canvas.hidden=controls.hidden=true
 let best=score
 try{best=Math.max(score,+localStorage.riptide||0);localStorage.riptide=best}catch{}
 statusLine.textContent='SCORE '+score+'  /  BEST '+best
 sub.textContent=win?'SECTOR CLEAR':'SIGNAL LOST'
 launch.textContent='FLY AGAIN   ▶';tone(win?350:180,.8,.2,win?1400:30)
}
pause.onclick=()=>{if(active){paused=!paused;pause.textContent=paused?'▶':'Ⅱ';target=null}}
onblur=()=>{keys={};if(active&&!paused)pause.click()}
onkeydown=e=>{keys[e.key.toLowerCase()]=1;if(!e.repeat&&['p','Escape'].includes(e.key))pause.click();if(!active&&e.key==='Enter'&&e.target===document.body)launch.click()}
onkeyup=e=>keys[e.key.toLowerCase()]=0
function aim(e){
 const b=canvas.getBoundingClientRect()
 target=[480*(e.clientX-b.left)/b.width,800*(e.clientY-b.top)/b.height-(e.pointerType==='touch'?65:0)]
}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);aim(e)}
canvas.onpointermove=e=>{if(e.buttons)aim(e)}
canvas.onpointerup=canvas.onpointercancel=()=>target=null
const {sin,cos,hypot,random}=Math
function burst(a,b,color,n=16){
 for(let i=0;i<n;i++)sparks.push({x:a,y:b,v:(random()-.5)*400,w:(random()-.5)*400,life:.15+random()*.45,color})
}
function damage(){
 if(shield>0)return
 hp--;shield=1.6;burst(x,y,'orange',35);tone(180,.4,.3,32)
}
function step(dt){
 time+=dt;shield-=dt;fire-=dt
 let dx=(keys.d||keys.arrowright||0)-(keys.a||keys.arrowleft||0),dy=(keys.s||keys.arrowdown||0)-(keys.w||keys.arrowup||0)
 if(target){dx=target[0]-x;dy=target[1]-y}
 let k=dt*(target?Math.min(18,650/(hypot(dx,dy)||1)):350/Math.max(1,hypot(dx,dy)))
 x=Math.max(24,Math.min(456,x+dx*k));y=Math.max(85,Math.min(756,y+dy*k))
 if(fire<=0){
 fire=.145; tone(700,.065,.017,160)
 for(let i of [-1,1]){
 shots.push({x:x+i*10,y:y-17,v:0})
 if(level>=2)shots.push({x:x+i*18,y:y-5,v:i*105})
 }
 if(level>=3)shots.push({x,y:y-30,v:0})
 }
 if(wave<12&&time>=wave*3){
 const heavy=wave%3===2
 for(let i=0;i<5;i++)enemies.push({x:60+i*90,base:60+i*90,y:-38-Math.abs(i-2)*49,hp:heavy?6:2,r:heavy?28:20,reload:1+i*.34,speed:heavy?87:112+wave*5})
 wave++
 }
 if(time>42&&!boss){
 boss={x:240,y:-85,hp:180,r:65,reload:2,big:true};enemies.push(boss)
 }
 for(const b of shots){b.y-=dt*740;b.x+=dt*b.v}
 for(const e of enemies){
 e.y=e.big?Math.min(160,e.y+dt*95):e.y+dt*e.speed
 e.x=e.big?240+139*sin(time*1.4):e.base+36*sin(time*2+e.base)
 e.reload-=dt
 if(e.reload<0&&e.y>35&&e.y<690){
 let a=Math.atan2(y-e.y,x-e.x),m=e.big?4:0
 for(let i=-m;i<=m;i++)red.push({x:e.x,y:e.y,v:cos(a+i*.23)*186,w:sin(a+i*.23)*186})
 e.reload=e.big?(e.hp<90?.68:1):2.8
 }
 for(const b of shots)if(b.y>0&&hypot(b.x-e.x,b.y-e.y)<e.r+4){
 b.y=-500;e.hp--;burst(e.x,e.y,'#ffca52',3)
 }
 if(e.hp<=0){
 score+=e.big?5000:150;burst(e.x,e.y,'#ff9135',45);tone(135,.35,.18,26)
 if(++kills%4===0)drops.push({x:e.x,y:e.y,heal:kills%12===0||level===3})
 }else if(hypot(x-e.x,y-e.y)<e.r+11)damage()
 }
 for(const b of red){
 b.x+=dt*b.v;b.y+=dt*b.w
 if(hypot(b.x-x,b.y-y)<16){damage();b.y=999}
 }
 for(const d of drops){
 d.y+=dt*120
 if(hypot(x-d.x,y-d.y)<46){
 d.y=999;if(d.heal)hp=Math.min(5,hp+1);else level=Math.min(3,level+1)
 score+=250;tone(480,.32,.15,1500)
 }}
 for(const p of sparks){p.life-=dt;p.x+=p.v*dt;p.y+=p.w*dt}
 sparks=sparks.filter(p=>p.life>0);shots=shots.filter(b=>b.y>0)
 enemies=enemies.filter(e=>e.y<880&&e.hp>0);drops=drops.filter(d=>d.y<830)
 red=red.filter(b=>b.y<820&&b.y>-10&&b.x>-10&&b.x<490)
 if(hp<=0||boss?.hp<=0)finish(hp>0)
}
function box(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
function label(s,x,y,size=16,color='white'){
 c.fillStyle=color;c.font='bold '+size+'px monospace';c.textAlign='center';c.fillText(s,x,y)
}
function orb(x,y,r,color){
 c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,7);c.fill()
}
function draw(){
 let offset=time*83%1600-800
 for(let j=-1;j<=1;j++){
 c.save();c.translate(0,offset+j*800+(j?800:0));if(j)c.scale(1,-1)
 if(sea.naturalWidth)c.drawImage(sea,0,0,480,801);c.restore()
 }
 box(0,0,480,800,'#00152b55')
 for(const e of enemies){
 c.save();c.translate(e.x,e.y);c.rotate(Math.PI)
 let w=e.r*2.5
 c.filter='brightness(.6) sepia(1) saturate(5) hue-rotate(320deg)'
 c.drawImage(jet,-w/2,-e.r,w,e.r*2)
 c.filter='none'
 if(e.big){
 for(let s of [-1,1])c.drawImage(jet,s*69-35,-24,70,85)
 orb(0,0,16,e.hp<90?'red':'orange')
 }
 orb(0,0,6,'#fff');c.restore()
 }
 for(const d of drops){
 orb(d.x,d.y,18,d.heal?'#44ffbd':'#ffbe33');label(d.heal?'+':'↑',d.x,d.y+7,23,'#001934')
 }
 c.shadowBlur=12;c.shadowColor='cyan'
 for(const b of shots)box(b.x-2,b.y,4,20,'#aaffff')
 if(shield<=0||Math.floor(time*10)%2){
 for(let i of [-1,1])box(x+i*6-2,y+22,4,13+random()*12,'cyan')
 c.drawImage(jet,x-36,y-36,72,72)
 }
 c.shadowColor='red'
 for(const b of red){orb(b.x,b.y,8,'#ff2445');orb(b.x,b.y,4,'#fffad2')}
 c.shadowBlur=0
 for(const p of sparks){let r=p.life*12;box(p.x,p.y,r,r,p.color)}
 box(0,0,480,60,'#021424de')
 for(let i=0;i<5;i++)box(15+i*21,17,17,9,i<hp?'#58ffdb':'#456')
 label('GUN LV '+level,62,47,14);label(String(score).padStart(7,'0'),240,36,23)
 box(0,58,480*Math.min(1,time/42),2,'#ff8938')
 if(boss){
 box(0,60,480,25,'#001525');box(0,60,480*boss.hp/180,25,'#cd2444')
 label(boss.hp<90?'TITAN  /  OVERDRIVE':'TITAN',240,78)
 }else if(time<2||time>39||time%3<.8){
 box(110,108,260,38,'#001523cb');label(time>39?'⚠ TITAN INBOUND':'WAVE '+wave+' / 12',240,133,18)
 }
 if(paused){box(0,0,480,800,'#001426ba');label('PAUSED',240,400,32)}
}
function frame(now){
 if(!paused)step(Math.min(.033,(now-last)/1000))
 last=now;if(active){draw();requestAnimationFrame(frame)}
}
