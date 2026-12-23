(()=>{
'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const atlas=['Рябина','Бабочка','Мухоморы','Ромашки','Лисёнок','Медвежонок','Зайчонок','Еловая ветка','Земляника'];
const tones=['fox','bear','hare'], backgrounds=['Лисёнком','Медвежонком','Зайчонком'];
const base=$('#postcard'), area=$('.stickers'), prompt=$('#greeting'), tip=$('#tip'), rack=$('.rack');
const calm=matchMedia('(prefers-reduced-motion: reduce)');
const loadAsset=name=>typeof embedded==='undefined'?name:embedded[name]||name;
const card={scene:0,items:[{id:3,x:.115,y:.764,a:-14},{id:1,x:.17,y:.134,a:-12}]};
let selected=-1,history=[],drawing=0,drag=null,ready=false,started=false;
const photos=tones.map(()=>new Image()), ctx=base.getContext('2d');
const atoms=atlas.map((name,i)=>{
 const b=document.createElement('button'),im=new Image(72,72);
 im.src=loadAsset('art'+i+'.webp');im.alt='';im.draggable=false;
 b.type='button';b.title=name;b.setAttribute('aria-label','Добавить: '+name);
 b.append(im);rack.append(b);b.onclick=()=>add(i);return im;
});
const greetingFont='Caveat';
const originalTip=tip.textContent;
const pos=[[.31,.81],[.14,.16],[.88,.8],[.49,.62],[.68,.17],[.24,.61],[.87,.21],[.48,.85],[.82,.64],[.58,.27],[.18,.43],[.38,.35]];
function remember(){history.push(JSON.stringify(card));if(history.length>25)history.shift()}
function enable(){
 $('#undo').disabled=history.length===0;
 $('#rotate').disabled=$('#erase').disabled=!card.items.length;
 $('#saveCard').disabled=!ready;
}
function say(s){tip.textContent=s}
function add(id){
 if(card.items.length>=12){say('На открытке уже 12 наклеек. Сними одну, чтобы добавить другую.');return}
 remember();
 const point=pos.find(([x,y])=>!card.items.some(v=>Math.abs(x-v.x)<.12&&Math.abs(y-v.y)<.18))||[.5,.48];
 card.items.push({id,x:point[0],y:point[1],a:(id%3-1)*11});
 selected=card.items.length-1;render(true);
 say('Наклейка «'+atlas[id]+'» добавлена. Передвинь её или поверни.');
}
function place(el,it){
 el.style.left=100*it.x+'%';el.style.top=100*it.y+'%';el.style.setProperty('--angle',it.a+'deg')
}
function highlight(n){
 selected=n;Array.from(area.children).forEach((el,k)=>{el.classList.toggle('selected',k===n);el.setAttribute('aria-pressed',String(k===n))});
}
function move(it,x,y){it.x=Math.max(.086,Math.min(.914,x));it.y=Math.max(.13,Math.min(.87,y))}
function render(animate=false){
 area.replaceChildren();
 card.items.forEach((v,i)=>{
  const el=document.createElement('button');el.className='decal';el.type='button';
  el.setAttribute('aria-label',atlas[v.id]+'. Стрелки перемещают, Delete удаляет.');
  const im=atoms[v.id].cloneNode();im.draggable=false;el.append(im);
  place(el,v);area.append(el);
  if(animate&&i===selected)el.classList.add('new');
  el.onpointerdown=e=>{
    if(drag||e.button!==0)return;
    highlight(i);el.classList.add('held');el.setPointerCapture(e.pointerId);
    drag={n:i,id:e.pointerId,x:e.clientX,y:e.clientY,sx:v.x,sy:v.y,w:area.clientWidth,h:area.clientHeight,record:false};
  };
  el.onpointermove=e=>{
    if(!drag||drag.n!==i||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.record){if(Math.abs(dx)+Math.abs(dy)<3)return;remember();drag.record=true;enable()}
    const rad=Math.PI/60,c=Math.cos(rad),s=Math.sin(rad);
    move(v,drag.sx+(dx*c+dy*s)/drag.w,drag.sy+(dy*c-dx*s)/drag.h);place(el,v)
  };
  el.onlostpointercapture=el.onpointercancel=el.onpointerup=e=>{
   if(drag?.id!==e.pointerId)return;
   drag=null;el.classList.remove('held');say('Можно добавить ещё наклейку или сохранить открытку.')
  };
  el.onclick=()=>highlight(i);
  el.onkeydown=e=>{
   if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();highlight(i);remove();return}
   const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!d)return;
   e.preventDefault();remember();highlight(i);move(v,v.x+.025*d[0],v.y+.035*d[1]);place(el,v);enable()
  }
 });
 highlight(selected);enable()
}
function remove(){
 if(!card.items.length)return;
 remember();card.items.splice(selected<0?card.items.length-1:selected,1);selected=-1;drag=null;render();say('Наклейка снята. Её можно вернуть кнопкой отмены.')
}
$('#erase').onclick=remove;
$('#rotate').onclick=()=>{
 if(!card.items.length)return;
 remember();if(selected<0)highlight(card.items.length-1);
 const item=card.items[selected];item.a=(item.a+30)%360;place(area.children[selected],item);enable()
};
$('#undo').onclick=()=>{
 if(!history.length)return;
 Object.assign(card,JSON.parse(history.pop()));selected=-1;drag=null;render();paint();say(originalTip)
};
area.addEventListener('pointerdown',e=>{if(e.target===area)highlight(-1)});
function linesFor(text,size){
 ctx.font='650 '+size+'px '+greetingFont;
 const words=text.trim().split(/\s+/),lines=[];let line='';
 for(let word of words){
  if(ctx.measureText(line+' '+word).width>657&&line){lines.push(line);line=''}
  for(let ch of word){
   if(ctx.measureText(line+ch).width>657){lines.push(line.trim());line=''}
   line+=ch
  }
  line+=' '
 }
 if(line.trim())lines.push(line.trim());return lines;
}
function writeCard(){
 ctx.drawImage(photos[card.scene],0,0,1536,1024);
 const text=prompt.value.trim();
 ctx.save();ctx.translate(398,355);ctx.rotate(-.05);ctx.textAlign='center';ctx.textBaseline='middle';
 let size=116,lines=linesFor(text,size);
 while(size>44&&(lines.length>3||lines.length*size>336)){size-=3;lines=linesFor(text,size)}
 for(let j=0;j<lines.length;j++){
  ctx.fillStyle=j===lines.length-1?'#a23c1f':'#224536';
  ctx.fillText(lines[j],0,(j-(lines.length-1)/2)*size*1.04,655)
 }
 if(text){ctx.beginPath();const y=lines.length*size*.53+12;ctx.moveTo(-155,y);ctx.quadraticCurveTo(0,y-18,155,y+1);ctx.lineWidth=4;ctx.strokeStyle='#b35732';ctx.stroke()}
 ctx.restore();
}
async function paint(){
 const token=++drawing;ready=false;enable();
 const n=card.scene,img=photos[n];
 $$('.palette button').forEach((b,j)=>b.setAttribute('aria-pressed',String(n===j)));
 base.setAttribute('aria-label','Открытка с '+backgrounds[n]+'. '+prompt.value.trim());
 if(!img.src)img.src=loadAsset(tones[n]+'.webp');
 try{
  await Promise.all([img.decode(),document.fonts.load('650 84px Caveat','Привет')]);
  if(token!==drawing)return;
  writeCard();ready=true;enable()
 }catch(err){if(token===drawing)say('Не получилось загрузить фон. Выбери другое время года или обнови страницу.')}
}
prompt.addEventListener('input',paint);
$$('.palette button').forEach((b,i)=>b.onclick=()=>{
 if(i===card.scene&&ready)return;
 remember();card.scene=i;paint();
 if(!calm.matches)$('.cardStage').animate([{transform:'rotate(3deg)'},{transform:'rotate(-1deg) translateY(-9px)'},{transform:'rotate(3deg)'}],{duration:480,easing:'ease-out'})
});
$('#saveCard').onclick=async()=>{
 if(!ready)return;
 const items=card.items.map(it=>({...it}));const out=document.createElement('canvas');out.width=1608;out.height=1096;
 const c=out.getContext('2d');c.fillStyle='#fff7e2';c.fillRect(0,0,out.width,out.height);c.drawImage(base,36,36);
 try{
  await Promise.all(items.map(it=>atoms[it.id].decode()));
  c.beginPath();c.rect(36,36,1536,1024);c.clip();
  const w=1536*.17;
  for(const it of items){
   c.save();c.translate(36+it.x*1536,36+it.y*1024);c.rotate(it.a*Math.PI/180);
   c.shadowColor='#43241466';c.shadowOffsetY=4;c.shadowBlur=5;c.drawImage(atoms[it.id],-w/2,-w/2,w,w);c.restore();
  }
  const link=document.createElement('a');link.download='Lesnaya-pochta.png';
  const blob=await new Promise(r=>out.toBlob(r,'image/png'));if(!blob)throw Error();
  link.href=URL.createObjectURL(blob);document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
  say('Открытка готова! Можно сделать ещё одну.');highlight(-1)
 }catch{say('Не удалось сохранить открытку. Проверь загрузку картинок и попробуй снова.')}
};
render();
const stars=$('.stars');
if(!calm.matches)for(let k=0;k<23;k++){
 const spark=document.createElement('i');spark.style.cssText='--x:'+Math.random()*99+'%;--y:'+(k<12?Math.random()*84:78+Math.random()*21)+'%;--d:-'+Math.random()*6+'s';stars.append(spark)
}
const visibility=new IntersectionObserver(entries=>{
 for(const en of entries){
  en.target.classList.toggle('loomOff',!en.isIntersecting);
  if(!en.isIntersecting)continue;
  if(en.target.id==='atelier'&&!started){started=true;paint()}
  if(en.target.matches('figure'))en.target.classList.add('seen')
 }
},{rootMargin:'120px'});
[$('figure'),$('#atelier'),$('.hero'),$('.mailbox')].forEach(el=>visibility.observe(el));
const notes=[
 'Кто-то сегодня очень обрадуется твоему «привет». Даже если вы живёте в соседних комнатах.',
 'Рецепт тихого вечера от Медвежонка. Две кружки чая, одно одеяло и история, которую вы ещё не рассказывали друг другу.',
 'Зайчонок оставил тебе задание. Напиши на открытке одну вещь, за которую хочешь сказать спасибо.',
 'Секрет Лисёнка. Если соскучился, можно начать письмо прямо с этого слова.'
];
let noteIndex=0;
function showNote(){const n=$('#note');n.textContent=notes[noteIndex++%notes.length];if(!calm.matches)n.animate([{opacity:0,transform:'rotate(-2deg)'},{opacity:1,transform:'none'}],{duration:400})}
$('.mailbox').onclick=()=>{showNote();$('#secret').showModal();rustle()};
$('#another').onclick=showNote;
$$('[data-craft]').forEach(b=>b.onclick=()=>{shut();$('#atelier').scrollIntoView();prompt.focus({preventScroll:true})});
$$('.author').forEach(b=>b.addEventListener('click',()=>{
 const env=$('.envelope');env.classList.remove('inked');requestAnimationFrame(()=>requestAnimationFrame(()=>env.classList.add('inked')))
}));
const submit=$('#builder');
submit.addEventListener('submit',()=>{
 if(!$('#bag').open||calm.matches)return;
 const row=$('#contents .line:last-of-type')||$('#contents .line');
 if(row)row.animate([{opacity:0,transform:'translateX(-22px) rotate(-4deg)'},{opacity:1,transform:'none'}],{duration:410,delay:140,fill:'both',easing:'ease-out'});rustle()
});
})();
