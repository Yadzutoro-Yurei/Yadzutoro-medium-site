'use strict';
const q=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const cast=[
 {key:'fox',name:'Лисёнок',from:'Лисёнка',season:'summer',sign:'Твой Лисёнок',story:[
 'Утром я нашёл в своей сумке солнечный луч. Он запутался в нитках и тихонько щекотал мне лапу.',
 'Я понёс его на самую высокую сосну. Думал, оттуда он сразу прыгнет домой. А луч скатился по моему носу, заглянул в конверт и уснул. Вот так мы и добрались до тебя.',
 'Поднеси письмо к окошку. Видишь, как светится бумага? Это он проснулся! Нарисуй ему дорогу от твоего дома до солнца.']},
 {key:'bear',name:'Медвежонок',from:'Медвежонка',season:'autumn',sign:'Твой Медвежонок',story:[
 'Я собираю в банку осенние звуки. Положил туда шорох листьев, стук жёлудя о крышу и звон последней пчелы. Закрыл крышку, встряхнул. Тишина!',
 'Оказалось, звуки живут только там, где их кто-нибудь слушает. Пришлось открыть банку. Теперь каждый вечер перед сном я вспоминаю, как звучал мой день.',
 'Закрой глаза и послушай комнату. Какие три звука ты возьмёшь с собой в зимнюю спячку? Один можно нарисовать для меня.']},
 {key:'hare',name:'Зайчонок',from:'Зайчонка',season:'winter',sign:'Твой Зайчонок',story:[
 'Сегодня ночью выпал снег. На нём кто-то оставил целое письмо из маленьких точек. Я надел красный шарф и пошёл читать.',
 'Сначала точки привели меня к рябине. Потом к старому пню. А за пнём сидела мышка с ягодой в лапках. «Ну наконец-то! Я ведь звала тебя на чай!»',
 'Попробуй тоже написать письмо из следов. Нарисуй на листе тайную тропинку, а в конце спрячь маленький сюрприз для того, кто пойдёт по ней.']}
];
const hero=q('.hero'), reduced=matchMedia('(prefers-reduced-motion: reduce)'),kid=q('#kid'),letter=q('#letter'),bag=q('#bag'),contents=q('#contents');
const portraits=cast.map(a=>'<img alt="" width="50" height="50" src="'+a.key+'-face.webp">');
q('.friends').innerHTML=cast.map((a,i)=>'<button class="friend" data-friend="'+i+'" title="'+a.name+'" aria-label="'+a.name+'">'+portraits[i]+'</button>').join('');
q('.authors').innerHTML=cast.map((a,i)=>'<button type="button" class="author" data-author="'+i+'">'+portraits[i]+a.name+'</button>').join('');
let index=0,desired=0,running=false,cart=[],paperSound=false;
function nameOnPaper(){
 const name=kid.value.trim();q('#recipient').textContent=name||'Саша';
 q('#recipient').style.fontSize=name.length>15?'clamp(14px, 1.5vw, 26px)':name.length>9?'clamp(18px, 2vw, 32px)':'';
 kid.setCustomValidity('');
}
kid.addEventListener('input',nameOnPaper);
function aim(){
 const r=q('.current img').getBoundingClientRect(),hr=hero.getBoundingClientRect();
 const w=Math.max(r.width,r.height*1.5),h=w/1.5;
 const [px,py]=getComputedStyle(q('.current img')).objectPosition.split(' ').map(s=>parseFloat(s)/100);
 q('.heartNote').style.left=q('.heartTarget').style.left=((r.width-w)*px+w*.6)+'px';
 q('.heartNote').style.top=q('.heartTarget').style.top=(r.top-hr.top+(r.height-h)*py+h*.56)+'px';
}
new ResizeObserver(aim).observe(hero);
function update(){hero.dataset.season=cast[index].season;
 const a=cast[index];
 q('#from').textContent='от '+a.from;
 q('#from').classList.toggle('long',index!==0);
 q('#sender').textContent=a.name;
 all('.portrait').forEach(im=>im.src=a.key+'-face.webp');
 all('[data-author]').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)));
 all('[data-friend]').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)));
 const w=q('.weather');w.className='weather '+a.season;w.replaceChildren();
 if(!reduced.matches)for(let k=0;k<(index===2?23:9);k++){
  let mot=document.createElement('i');mot.style.cssText='--size:'+(index===1?10+Math.random()*11:3+Math.random()*5)+'px;--x:'+(48+Math.random()*57)+'%;--y:'+Math.random()*91+'%;--time:'+(5+Math.random()*7)+'s;--delay:-'+Math.random()*10+'s';w.append(mot);
 }
}
update();
const sceneSrc=k=>cast[k].key+(innerWidth<=680?'-s':'')+'.webp';
let lastDir=1;
function choose(k,d=0){
 desired=(k+cast.length)%cast.length;lastDir=d||((desired-index+3)%3===1?1:-1);
 if(!running&&index!==desired)turn();
}
async function turn(){
 running=true;
 const target=desired,dir=lastDir,old=q('.current'),next=q('.scene:not(.current)'),pic=next.querySelector('img');
 pic.removeAttribute('srcset');pic.src=sceneSrc(target);next.style.setProperty('--sky','url('+cast[target].key+'-sky.webp)');
 try{await pic.decode()}catch(e){if(!pic.naturalWidth){running=false;desired=index;return}}
 const animate=!reduced.matches&&hero.getBoundingClientRect().bottom>0&&hero.animate;
 const fold=q('.fold'),fly=q('.airmail'),title=q('#from');
 const opts={duration:950,easing:'cubic-bezier(.58,.04,.22,1)',fill:'both'};
 if(animate){
  const x=hero.clientWidth,h=hero.clientHeight,fw=x*.14;
  const poses=[x*1.14,-x*.14];if(dir<0)poses.reverse();
  const slope=Math.min(.09,.094*x/h)*dir;
  const edge=poses.map(n=>{
   const lt=n-h*slope/2,lb=n+h*slope/2,end=dir>0?2*x:-x;
   return 'polygon('+lt+'px 0,'+end+'px 0,'+end+'px 100%,'+lb+'px 100%)'
  });
  next.classList.add('incoming');
  const move=next.animate(edge.map(clipPath=>({clipPath})),opts);
  fold.style.display=fly.style.display='block';
  const roll=fold.animate(poses.map(n=>({transform:'translate3d('+(n-fw/2)+'px,0,0) skewX('+slope+'rad) scaleX('+dir+')'})),opts);
  let flight=fly.animate([0,.27,.54,.8,1].map((n,t)=>({offset:n,transform:'translate3d('+((dir>0?1-n:n)*1.28*x-.14*x-fly.offsetWidth/2)+'px,'+[30,-70,0,-36,-120][t]+'px,0) rotate('+[20,-24,8,-12,28][t]+'deg)'})),opts);
  rustle();const out=title.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(12px) rotate(2deg)'}],{duration:280,delay:125,fill:'forwards'});
  await out.finished;index=target;update();out.cancel();
  title.animate([{opacity:0,transform:'translateY(-13px) rotate(-2deg)'},{opacity:1,transform:'none'}],{duration:500,easing:'ease-out'});
  await move.finished;
  old.classList.remove('current');next.className='scene current';fold.style.display=fly.style.display='none';
  [move,roll,flight].forEach(a=>a.cancel());
 }else{index=target;update();old.classList.remove('current');next.classList.add('current')}
 aim();running=false;if(desired!==index)turn();
}
all('[data-friend]').forEach((el,i)=>el.onclick=()=>choose(i));
all('[data-author]').forEach((el,i)=>el.onclick=()=>choose(i));
all('[data-step]').forEach(el=>el.onclick=()=>choose(desired+Number(el.dataset.step),Number(el.dataset.step)));
hero.addEventListener('keydown',e=>{if(e.key==='ArrowRight')choose(desired+1,1);if(e.key==='ArrowLeft')choose(desired-1,-1)});
let start;
hero.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true});
hero.addEventListener('touchend',e=>{if(!start)return;let dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;start=null;if(Math.abs(dx)>55&&Math.abs(dx)>1.7*Math.abs(dy)){const d=dx<0?1:-1;choose(desired+d,d)}},{passive:true});
hero.addEventListener('touchcancel',()=>start=null);
new IntersectionObserver(es=>hero.classList.toggle('paused',!es[0].isIntersecting)).observe(hero);
function menu(on){q('#menu').setAttribute('aria-expanded',on);q('nav').classList.toggle('expanded',on)}
q('#menu').onclick=()=>menu(!q('nav').classList.contains('expanded'));
document.addEventListener('click',e=>{if(!e.target.closest('#menu'))menu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)});
function shut(){[bag,letter,q('#secret')].forEach(d=>{if(d.open)d.close()})}
all('dialog').forEach(d=>{d.querySelector('.close').onclick=shut;d.addEventListener('click',e=>{let b=d.getBoundingClientRect();if(e.target===d&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))shut()})});
function read(){
 const a=cast[desired];q('#hi').textContent='Привет, '+(kid.value.trim()||'Саша')+'!';
 q('#story').replaceChildren(...a.story.map(t=>{let p=document.createElement('p');p.textContent=t;return p}));
 q('.signed').textContent=a.sign;q('.page .portrait').src=a.key+'-face.webp';letter.showModal();q('.page').scrollTop=0;rustle();
}
all('[data-read]').forEach(el=>el.onclick=read);q('.print').onclick=()=>window.print();
function order(){shut();q('#how').scrollIntoView({block:'center'});kid.focus({preventScroll:true})}
all('[data-order]').forEach(el=>el.onclick=order);
function action(label,fn,cls='primary'){
 const el=document.createElement('button');el.className=cls;el.textContent=label;el.onclick=fn;contents.append(el);return el
}
function count(){q('#count').textContent=cart.length;q('[data-cart]').setAttribute('aria-label','Корзина, писем: '+cart.length)}
function basket(){
 count();q('#bagtitle').textContent='Корзина';contents.replaceChildren();
 if(!cart.length){contents.innerHTML='<p class="bagText">Здесь пока нет писем. Выбери лесного друга и напиши, кому он отправит сказку.</p>';action('Выбрать письмо',order)}
 else{
  cart.forEach((item,i)=>{
   const el=document.createElement('div');el.className='line';el.innerHTML=portraits[item.id]+'<div><b></b><span>От '+cast[item.id].from+' · 690 ₽</span></div><button class="remove" aria-label="Убрать письмо"><svg><use href="#close"/></svg></button>';
   el.querySelector('b').textContent='Для кого: '+item.name;el.querySelector('button').onclick=()=>{cart.splice(i,1);basket()};contents.append(el)
  });
  const info=document.createElement('div');info.innerHTML='<div class="total">Итого <b>'+(cart.length*690).toLocaleString('ru-RU')+' ₽</b></div><small>Почтовая доставка включена. Это пример заказа без оплаты и отправки данных.</small>';contents.append(info);
  action('Оформить демозаказ',()=>{cart=[];count();kid.value='';nameOnPaper();q('#bagtitle').textContent='Письма собраны!';contents.innerHTML='<img src="icon.svg" width="92" alt=""><p class="bagText">Так выглядело бы подтверждение заказа. Это демо, поэтому деньги не списаны и письма не отправлены.</p>';action('Вернуться в лес',()=>{shut();hero.scrollIntoView()})});
  action('Ещё письмо',()=>{kid.value='';nameOnPaper();order()},'read')
 }
 if(!bag.open)bag.showModal()
}
q('[data-cart]').onclick=basket;count();
q('#builder').onsubmit=e=>{e.preventDefault();if(!kid.value.trim()){kid.setCustomValidity('Впиши имя ребёнка');kid.reportValidity();return}cart.push({id:desired,name:kid.value.trim()});basket()};
let ctx,wind,gain,loop,noise;
function startSound(){
 ctx=new AudioContext();noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);
 const points=noise.getChannelData(0);for(let n=0;n<points.length;n++)points[n]=Math.random()*2-1;
 wind=ctx.createBufferSource();wind.buffer=noise;wind.loop=true;
 let low=ctx.createBiquadFilter();low.frequency.value=490;gain=ctx.createGain();gain.gain.value=.066;
 wind.connect(low).connect(gain).connect(ctx.destination);wind.start();
}
function birds(){
 if(!paperSound||document.hidden)return;
 const t=ctx.currentTime,base=1750+Math.random()*510;
 for(let k=0;k<3;k++){
 const tone=ctx.createOscillator(),v=ctx.createGain(),now=t+.17*k;
 tone.frequency.setValueAtTime(base+k*85,now);tone.frequency.exponentialRampToValueAtTime(base*1.45,now+.071);tone.frequency.exponentialRampToValueAtTime(base*1.06,now+.12);
 v.gain.setValueAtTime(0,now);v.gain.linearRampToValueAtTime(.017,now+.035);v.gain.linearRampToValueAtTime(0,now+.12);
 tone.connect(v).connect(ctx.destination);tone.start(now);tone.stop(now+.13)}
 loop=setTimeout(birds,3600+Math.random()*6000)
}
function rustle(){
 if(!paperSound)return;let t=ctx.currentTime,s=ctx.createBufferSource(),g=ctx.createGain(),f=ctx.createBiquadFilter();s.buffer=noise;
 f.type='bandpass';f.frequency.setValueAtTime(430,t);f.frequency.exponentialRampToValueAtTime(2100,t+.34);
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.11,t+.16);g.gain.exponentialRampToValueAtTime(.0001,t+.65);
 s.connect(f).connect(g).connect(ctx.destination);s.start(t);s.stop(t+.7)
}
q('.sound').onclick=function(){
 if(!ctx)startSound();paperSound=!paperSound;this.setAttribute('aria-pressed',paperSound);
 this.querySelector('use').setAttribute('href',paperSound?'#volume':'#mute');clearTimeout(loop);
 if(paperSound){ctx.resume();birds()}else ctx.suspend()
};
document.addEventListener('visibilitychange',()=>{if(!paperSound)return;clearTimeout(loop);if(document.hidden)ctx.suspend();else{ctx.resume();birds()}});
