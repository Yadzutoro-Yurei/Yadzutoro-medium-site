'use strict';
(()=>{
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const root=document.documentElement;
const shots=[
 {id:'prologue',name:'Кинетика света',lines:['Кинетика','света'],sub:'Студия медиаискусства',work:'Петля',material:'156 алюминиевых пластин',effect:'Разворот граней',
 description:'Тонкие пластины движутся по замкнутой кривой. С одной точки видна сплошная лента, с другой — светящаяся нить между рёбрами.'},
 {id:'silk',name:'Алый шёлк',lines:['Алый','шёлк'],sub:'Кинетическая медиастена',work:'Алый шёлк',material:'32 поворотные панели',effect:'Волна по медиастене',
 description:'Ветер на застывшем кадре продолжается в зале. Длинные экраны по очереди поворачиваются вокруг своих осей. На проходе полотно раскрывается перед зрителем.'},
 {id:'tide',name:'Течение',lines:['Течение'],sub:'Световая инсталляция',work:'Течение',material:'Подвесные световые нити',effect:'Подъём волны',
 description:'Волна света проходит над головой. Каждая нить движется со своим запаздыванием. Ритм подвеса рождается в точке прикосновения и уходит вглубь зала.'},
 {id:'eclipse',name:'Затмение',lines:['Затмение'],sub:'Пространственная скульптура',work:'Затмение',material:'18 слоёв и 6 орбит',effect:'Раскрытие ядра',
 description:'Тёмная сфера перекрывает источник света. Когда слои расходятся, в тонких просветах проявляется огненное ядро. Шесть орбит вращаются вокруг него с разными скоростями.'}
];
const reduce=matchMedia('(prefers-reduced-motion: reduce)'),canvas=$('#gallery'),dialog=$('#drawer');
let quiet=reduce.matches,paused=false,wide=0,high=0,view,failed=false,scale=1,first=true,qualityCost=0,frames=0;
let current=-1,position=0,dest=0,trip=null,show=false,elapsed=0,pausedShow=false;
let t=0,last=0,moved=0,dirty=true,load=quiet?0:1,vx=0,vy=0,mx=0,my=0,charge=0,held=false,pulse=0,kick=0;
let step=0,ourY=-1,native=false,velocity=0,lensSpeed=0,lastSpeed=0;
let frameId,sweep=0,displayOffset=NaN;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
function smooth(x){x=clamp(x);return x*x*(3-2*x)}
const REST=4.5,FLIGHT=6.5,CHAPTER=REST+FLIGHT,FINALE=9,TOTAL=3*CHAPTER+FINALE;
// Integrate a smooth velocity ramp. No spike at the centre of the passage.
function progress(u){
 const edge=.29,x=Math.min(u,1-u),v=x/edge;
 const p=(x<edge?edge*v*v*v*(1-.5*v):x-edge*.5)/(1-edge);
 return u<.5?p:1-p
}
const timeLeft=s=>'00:'+('0'+Math.ceil(Math.max(0,TOTAL-s))).slice(-2);
const goBtns=all('[data-go]');
const title=$('.titles');
const hint=$('#hint'),tip=hint.querySelector('span');
function refreshHint(){
 const intro=!moved&&!show&&current===0;
 tip.textContent=intro?'Прокрути, чтобы войти':Math.abs(position-current)>.16?'Прокрути, чтобы продолжить':'Удерживай объект для отклика';
 hint.style.opacity=show||trip||pausedShow||quiet||native?'0':'1'
}
function label(n,instant=false){
 if(current===n)return;
 current=n;
 const data=shots[n];
 $('#title').replaceChildren(...data.lines.flatMap((line,i)=>{
  const e=document.createElement('span');e.textContent=line;return i?[' ',e]:[e]
 }));
 $('#subtitle').textContent=data.sub;
 goBtns.forEach(btn=>{if(+btn.dataset.go===n)btn.setAttribute('aria-current','step');else btn.removeAttribute('aria-current')});
 refreshHint();
}
function syncMotion(){
 refreshHint();
 const b=$('#still');b.setAttribute('aria-pressed',String(quiet));
 b.title=quiet?'Включить движение':'Остановить движение';b.setAttribute('aria-label',b.title);
}
function displayTour(){
 refreshHint();
 $('#tour').classList.toggle('running',show);
 const word=show?'Пауза':pausedShow?'Продолжить':elapsed===TOTAL?'Ещё раз':'Смотреть тур';
 $('#tour').setAttribute('aria-label',word);$('#watch').textContent=word;
 $('#seconds').textContent=timeLeft(show||pausedShow?elapsed:0);
}
function track(){
 if(!step||dialog.open)return;
 const y=Math.round(position*step);
 ourY=y;
 if(Math.abs(y-scrollY)>.5)window.scrollTo(0,y)
}
function suspendTour(save){
 if(show)cancelFlightSound();
 if(show||pausedShow||(!save&&elapsed===TOTAL)){pausedShow=save&&elapsed<TOTAL;show=false;if(!save)elapsed=0;displayTour()}
}
function stopNative(){
 native=false;velocity=0;
}
function go(n,instant=false){
 n=clamp(n,0,3);
 stopNative();suspendTour(false);moved=1;$('#hint').style.opacity=0;
 dest=n;
 if(instant||quiet||Math.abs(n-position)<.006){trip=null;position=n;track();label(n,instant);refreshHint();request();return}
 const span=Math.abs(n-position);
 trip={start:position,target:n,time:0,dur:3.35*span+1.55*Math.sqrt(Math.min(1,span))};
 swish(trip.dur);request()
}
function stepBy(d){
 const p=trip?dest:position;
 go(d>0?Math.floor(p+.001)+1:Math.ceil(p-.001)-1)
}
function tour(){
 if(show){suspendTour(true);request();return}
 if(quiet){quiet=false;syncMotion()}
 trip=null;stopNative();moved=1;$('#hint').style.opacity=0;
 if(!pausedShow){
  if(position>=2.9999){position=0;track();label(0,true);load=1}
  elapsed=Math.round(position)*CHAPTER;
  if(Math.abs(position-Math.round(position))>.0001){
   const f=position%1;let lo=0,hi=1;
   for(let i=0;i<16;i++){const m=(lo+hi)/2;if(progress(m)<f)lo=m;else hi=m}
   elapsed=Math.floor(position)*CHAPTER+REST+lo*FLIGHT
  }
 }
 show=true;pausedShow=false;displayTour();request()
}
function seekHash(){
 const n=shots.findIndex(s=>s.id===location.hash.slice(1));go(n<0?0:n,true);moved=n>0?1:0;$('#hint').style.opacity=moved?0:1;
 if(n>0)load=0;
}
function free(e){
 if(dialog.open||e?.ctrlKey||e?.deltaY===0)return;
 if(show||trip||pausedShow){velocity=lastSpeed;trip=null;suspendTour(false);dest=position;cancelFlightSound()}
}
function follow(){
 if(dialog.open||!step||Math.abs(scrollY-ourY)<.51||show||trip)return;
 ourY=-1;
 const raw=clamp(scrollY/step,0,3);
 if(!native){
  suspendTour(false);native=true;moved=1;hint.style.opacity=0
 }
 dest=raw;
 if(quiet){position=Math.round(raw);native=false}
 else if((dest-position)*velocity<0)velocity=0;
 request()
}
// Analytic critically damped tracking. Never queue a move or choose a destination.
function followFrame(dt){
 const omega=25,x=position-dest,c=velocity+omega*x,decay=Math.exp(-omega*dt);
 const next=(x+c*dt)*decay;
 velocity=(velocity-omega*c*dt)*decay;
 if(x*next<=0||Math.abs(next)<.000035){
  position=dest;stopNative();refreshHint()
 }else position=dest+next
}
addEventListener('wheel',free,{passive:true});
// Taps on controls must never interrupt the tour before their own click action.
addEventListener('touchmove',free,{passive:true});
addEventListener('scroll',follow,{passive:true});
addEventListener('hashchange',seekHash);
$('#home').onclick=e=>{e.preventDefault();go(0)};
$('#tour').onclick=tour;
$('#prev').onclick=()=>stepBy(-1);$('#next').onclick=()=>stepBy(1);
goBtns.forEach(btn=>btn.onclick=()=>{if(dialog.open)dialog.close();go(+btn.dataset.go)});
function motion(shouldStop){
 if(shouldStop){free();stopNative();load=0;position=Math.round(position);track();label(position,true);held=false;vx=vy=mx=my=kick=pulse=charge=sweep=lensSpeed=0}
 else track();
 quiet=shouldStop;syncMotion();request();
}
$('#still').onclick=()=>motion(!quiet);
reduce.addEventListener?.('change',()=>motion(reduce.matches));
function boost(){
 kick=1;pulse=1;swish(1.3);request()
}
function pointer(e){
 mx=clamp(e.clientX/wide*2-1,-1,1);my=clamp(1-2*e.clientY/high,-1,1);
 if(!quiet&&!dialog.open)request()
}
let touchX,touchY;
canvas.addEventListener('pointermove',pointer,{passive:true});
canvas.addEventListener('pointerdown',e=>{
 if(e.button!==0)return;
 pointer(e);touchX=e.clientX;touchY=e.clientY;held=true;pulse=1;
 if(e.pointerType==='mouse')swish(.95);
 request()
});
addEventListener('pointerup',e=>{
 if(held){
  const dx=e.clientX-touchX,dy=e.clientY-touchY;
  if(e.pointerType==='touch'&&Math.abs(dx)>64&&Math.abs(dx)>Math.abs(dy)*1.5)stepBy(dx<0?1:-1);
  else if(Math.hypot(dx,dy)<14)boost();
 }
 held=false
});
addEventListener('pointercancel',()=>{held=false;mx=my=0});
canvas.addEventListener('pointerleave',()=>{mx=my=0});
addEventListener('keydown',e=>{
 if(dialog.open||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.code==='Space'&&e.target.closest?.('button,a'))return;
 const keys={ArrowUp:-1,ArrowLeft:-1,PageUp:-1,ArrowDown:1,ArrowRight:1,PageDown:1};
 if(keys[e.key]){e.preventDefault();if(!e.repeat)stepBy(keys[e.key])}
 if(e.key==='Home'||e.key==='End'){e.preventDefault();go(e.key==='Home'?0:3)}
 if(e.code==='Space'){e.preventDefault();if(!e.repeat){held=true;boost()}}
 if(e.key==='Escape'){if(show)suspendTour(true);else if(trip)go(Math.round(position))}
});
addEventListener('keyup',e=>{if(e.code==='Space')held=false});
addEventListener('blur',()=>{held=false});
// Filtered air and mechanical transients only. Audio starts on explicit opt-in.
let ctx,wind,master,airFilter,noiseData,flightSound;
function cancelFlightSound(){
 if(!flightSound)return;
 const now=ctx.currentTime;
 const gain=flightSound.gain,level=gain.value;
 if(gain.cancelAndHoldAtTime)gain.cancelAndHoldAtTime(now);
 else{gain.cancelScheduledValues(now);gain.setValueAtTime(level,now)}
 flightSound.gain.setTargetAtTime(0,now,.032);flightSound=null
}
function swish(duration){
 if(!ctx||off)return;
 if(duration>1.3)cancelFlightSound();
 const src=ctx.createBufferSource(),g=ctx.createGain(),f=ctx.createBiquadFilter(),now=ctx.currentTime;
 if(duration>1.3)flightSound=g;
 src.buffer=noiseData;src.loop=true;f.type='bandpass';f.Q.value=1.2;
 f.frequency.setValueAtTime(115,now);f.frequency.exponentialRampToValueAtTime(1320,now+duration*.51);
 f.frequency.exponentialRampToValueAtTime(125,now+duration);
 g.gain.setValueAtTime(.0001,now);g.gain.linearRampToValueAtTime(.115,now+duration*.5);g.gain.exponentialRampToValueAtTime(.0001,now+duration);
 src.connect(f).connect(g).connect(master);src.start();src.stop(now+duration+.01)
}
let off=true;
$('#audio').onclick=async()=>{
 if(!ctx){
   const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return;
   ctx=new Context();master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
   noiseData=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate);let v=noiseData.getChannelData(0);
   for(let i=0;i<v.length;i++)v[i]=Math.random()*2-1;
   wind=ctx.createBufferSource();wind.buffer=noiseData;wind.loop=true;airFilter=ctx.createBiquadFilter();
   airFilter.type='lowpass';airFilter.frequency.value=210;
   const amp=ctx.createGain();amp.gain.value=.18;
   wind.connect(airFilter).connect(amp).connect(master);wind.start()
 }
 off=!off;
 if(!off)await ctx.resume();
 master.gain.setTargetAtTime(off?0:.84,ctx.currentTime,.075);swish(.83);
 $('#audio').setAttribute('aria-pressed',String(!off));$('#audio').title=off?'Включить звуковые эффекты':'Выключить звуковые эффекты'
};
function open(section){
 const titles={index:'Все залы',studio:'Студия FAZA',brief:'Обсудить проект',work:shots[current].work};
 const data=shots[current];
 $('#cap').textContent=section==='work'?'FAZA   /   Зал 0'+current:'FAZA';
 $('#headline').textContent=titles[section];
 $('#copy').textContent=data.description;$('#material').textContent=data.material;$('#effect').textContent=data.effect;
 all('dialog section').forEach(el=>el.hidden=el.id!==section);
 if(!dialog.open){suspendTour(true);stopNative();held=false;dialog.showModal()}
 dialog.scrollTop=0;$('#close').focus({preventScroll:true})
}
for(const [id,pane] of [['rooms','index'],['mobileMenu','index'],['contact','brief'],['about','studio'],['details','work']])$('#'+id).onclick=()=>open(pane);
all('[data-open]').forEach(b=>b.onclick=()=>open(b.dataset.open));
$('#close').onclick=()=>dialog.close();
dialog.addEventListener('click',e=>{if(e.target===dialog&&e.clientX<dialog.getBoundingClientRect().left)dialog.close()});
dialog.addEventListener('close',()=>{last=0;request()});
$('#energize').onclick=()=>{dialog.close();if(quiet)motion(false);boost()};
$('#form').onsubmit=e=>{
 e.preventDefault();
 const where=$('#where').value.trim(),idea=$('#idea').value.trim();
 if(!idea){$('#idea').focus();return}
 $('#message').value=['Здравствуйте! Интересует проект в формате «'+$('#type').value+'».',where?'Площадка — '+where+'.':'','Идея проекта — '+idea,'Ближе всего работа «'+shots[current].work+'».','Хотелось бы обсудить сроки и стоимость.'].filter(Boolean).join('\n\n');
 $('#form').hidden=true;$('#ready').hidden=false;$('#message').focus()
};
$('#edit').onclick=()=>{$('#form').hidden=false;$('#ready').hidden=true;$('#status').textContent='';$('#idea').focus()};
$('#copyBtn').onclick=async()=>{
 try{await navigator.clipboard.writeText($('#message').value);$('#status').textContent='Бриф скопирован.'}
 catch(e){$('#message').select();$('#status').textContent='Выделенный текст можно скопировать вручную.'}
};
function fallback(){
 if(failed)return;failed=true;
 const flat=document.createElement('canvas');flat.setAttribute('aria-hidden','true');canvas.after(flat);
 flat.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
 canvas.style.opacity='0';view=window.createAlternate(flat);view.resize(wide,high);scale=1;
}
function fit(){
 let w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
 step=($('#rail').getBoundingClientRect().height-h)/3;
 if(wide===w&&high===h)return;
 wide=w;high=h;view?.resize(w,h,scale);track();request()
}
function request(){
 dirty=true;
 if(!frameId&&!document.hidden)frameId=requestAnimationFrame(loop)
}
function loop(ms){
 frameId=0;
 if(document.hidden||dialog.open||!view)return;
 const dt=last?clamp((ms-last)/1000,.001,.085):.016;last=ms;
 if(!quiet)t+=dt;
 load=Math.max(0,load-dt*.51);
 const start=position;
 let accent=0,orbit=0;
 if(show||pausedShow){
   // Each stop has a camera move and its own kinetic cue. Both settle before the next flight.
   const room=Math.min(3,Math.floor(elapsed/CHAPTER));
   const phase=clamp((elapsed-room*CHAPTER)/(room===3?FINALE:REST));
   const arc=Math.sin(phase*Math.PI);
   orbit=arc*arc*(room%2===0?1:-1);
   accent=smooth((phase-.08)/.38)*(1-smooth((phase-.56)/.42))*(room===0?.63:1);
 }
 sweep+=(orbit-sweep)*(1-Math.exp(-dt*5.2));
 if(show){
   const prior=elapsed;
   elapsed=Math.min(TOTAL,elapsed+dt);
   const n=Math.min(3,Math.floor(elapsed/CHAPTER)),departure=n*CHAPTER+REST;
   if(n<3&&prior<departure&&elapsed>=departure)swish(FLIGHT);
   position=n===3?3:n+progress(clamp((elapsed-departure)/FLIGHT));
   if(Math.ceil(prior)!==Math.ceil(elapsed))$('#seconds').textContent=timeLeft(elapsed);
   if(elapsed>=TOTAL){show=false;displayTour()}
   track()
 }else if(trip){
   trip.time+=dt;
   const u=clamp(trip.time/trip.dur);
   position=trip.start+(trip.target-trip.start)*progress(u);
   if(u===1){position=trip.target;trip=null;refreshHint()}
   track()
 }else if(native&&!quiet)followFrame(dt);
 const vel=(position-start)/dt;
 lastSpeed=vel;
 lensSpeed+=(Math.min(.5,Math.abs(vel))-lensSpeed)*(1-Math.exp(-dt*13));
 const n=Math.round(position);label(n);
 // Text follows the same clock as the camera, including on reverse and interrupted flights.
 const offset=position-n;
 if(position!==displayOffset){
   displayOffset=position;
   $('#prev').disabled=position<=.001;$('#next').disabled=position>=2.999;
   const out=smooth((Math.abs(offset)-.065)/.21);
   title.style.opacity=String(1-out);
   title.style.transform=offset===0?'none':'translate3d(0,'+(-offset*84)+'px,0)';
 }
 vx+=(mx-vx)*(1-Math.exp(-dt*3.2));vy+=(my-vy)*(1-Math.exp(-dt*3.2));
 kick=Math.max(0,kick-dt*.58);pulse*=Math.exp(-dt*2.);
 charge+=((held?1:Math.max(kick,accent))-charge)*(1-Math.exp(-dt*5.5));
 if(!off&&ctx)airFilter.frequency.setTargetAtTime(165+position*52+lensSpeed*405+charge*340,ctx.currentTime,.093);
 try{view.render(t,position,lensSpeed,quiet?0:vx,quiet?0:vy,quiet?0:charge,progress(load),quiet?0:pulse,quiet?0:sweep)}
 catch(e){if(failed)throw e;console.warn('Switching gallery renderer',e);fallback();request()}
 if(first){first=false;root.classList.add('loaded');last=0}
 if(!failed&&!quiet&&t>1.5&&scale>.6){
   qualityCost+=dt;frames++;
   if(frames>=34){
    if(qualityCost/frames>.039){scale=Math.max(.56,scale*.79);view.resize(wide,high,scale)}
    frames=qualityCost=0
   }
 }
 dirty=false;
 if(!quiet||trip||show)request()
}
document.addEventListener('visibilitychange',()=>{
 if(ctx){if(document.hidden)ctx.suspend();else if(!off)ctx.resume()}
 if(document.hidden){cancelAnimationFrame(frameId);frameId=0}else{last=0;request()}
});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback();request()});
canvas.addEventListener('paintready',request);
addEventListener('resize',fit,{passive:true});
if('scrollRestoration' in history)history.scrollRestoration='manual';
root.style.scrollSnapType='none';
fit();seekHash();syncMotion();
try{
 if(!window.THREE||!window.createFaza)throw Error('Missing 3D module');
 view=window.createFaza(canvas);view.resize(wide,high)
}catch(e){console.warn('Compatibility view',e);fallback()}
request()
})();
