/* Lightweight perspective projection for browsers without accelerated WebGL. */
window.createAlternate=function(canvas){
 const c=canvas.getContext('2d',{alpha:false});
 const {sin,cos,PI,abs}=Math,tau=2*PI;
 const imgs=[...document.querySelectorAll('#entries img')];
 const color=['129,186,255','255,62,38','50,203,255','255,156,53'];
 let w,h,asp,cx,cy,cz,F,pan,tilt,front,ink,mid,sm,scale;
 const clamp=x=>Math.max(0,Math.min(x,1));
 const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
 function at(x,y,z){
  const k=F/Math.max(.15,cz-z);
  return [w/2+(x-cx)*k+pan,h/2-(y-cy)*k+tilt,k]
 }
 function poly(coords,fill,stroke,width=1){
  c.beginPath();for(let i=0;i<coords.length;i++){let p=coords[i];if(i)c.lineTo(p[0],p[1]);else c.moveTo(p[0],p[1])}if(fill){c.closePath();c.fillStyle=fill;c.fill()}if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
 }
 const q=(x,y,z)=>at(x,y,z);
 function span(a,b,col,width=1){poly([a,b],null,col,width)}
 function ring(x,y,r,fill,stroke,width=1){
  c.beginPath();c.arc(x,y,r,0,tau);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
 }
 function glow(x,y,r,col,a){
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+col+','+a+')');g.addColorStop(1,'rgba('+col+',0)');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
 }
 function tube(t,hold,progress,px,py){
   const parts=[];
   function v(x,y,z){
    let u=.52+cos(.27*t)*.28+px*.35,rx=cos(u)*x+sin(u)*z,rz=cos(u)*z-sin(u)*x;
    let a=.26+.26*sin(t*.4)+py*.3,ry=y*cos(a)-rz*sin(a);
    return [front+scale*(rx*.96-ry*.28),mid+scale*(ry*.96+rx*.28),scale*(rz*cos(a)+y*sin(a))]
   }
   for(let i=0;i<156;i++){
    const a=i/156*tau+t*.119,dt=t*.43+px*.36;
    const r=2.31+.25*cos(a*3.-dt)+progress*2.7;
    const b=a*1.5-dt*.87+.28*sin(a*3.+dt)+hold*.8+progress*2;
    const p=(u,l,th)=>{
     const R=r+u*cos(b)+l*sin(b);
     return v(R*cos(a)-th*sin(a),R*sin(a)+th*cos(a),.78*sin(2*a+dt)+u*sin(b)-l*cos(b))
    };
    const screen=(...v)=>at(...p(...v));
    let B=1+.2*sin(a*3-dt)+.38*hold;
    const corners=[[-B,-.39],[B,-.39],[B,.39],[-B,.39]];
    const k=cos(b*2+.6)+sin(a*4+t*.6);
    let wave=.5+.5*cos(3*a+t*1.5);
    const pts=corners.map(v=>screen(...v,.034)),back=corners.map(v=>screen(...v,-.034));
    const zz=p(0,0,0)[2];
    parts.push({zz,paint(){
      const g=c.createLinearGradient(...pts[0].slice(0,2),...pts[1].slice(0,2));
      g.addColorStop(0,'#cbe0f7');g.addColorStop(.045,'#51677d');g.addColorStop(.12,'#111922');
      g.addColorStop(.25,'#4e5964');g.addColorStop(.5,'#31180f');g.addColorStop(.7,'#16202a');g.addColorStop(.95,'#bec9d5');g.addColorStop(1,'#515a62');
      poly(back,g,'#080d17');
      for(let j=0;j<4;j++){
        const next=(j+1)%4,v=clamp(.27+.15*k+.67*Math.pow(.5+.5*Math.cos(a*4.+b+j*PI/2),5));
        poly([pts[j],back[j],back[next],pts[next]],'rgb('+[v*221,v*238,v*265].join(',')+')','#070b0e',.4)
      }
      poly(pts,g,'rgba(189,211,239,'+(.35+.25*sin(2*a))+')',.85);
      span(pts[3],pts[2],'rgba(208,233,252,'+clamp(.39+.35*k)+')',1.45);
      span(screen(.76,-.397,.035),screen(.76,.397,.035),'#ff612b',.85+1.1*wave);
      if(i%2===0)span(screen(.04,.391,.034),screen(-.12,.391,.034),'#ff7335',1.7)
    }});
   }
   parts.sort((a,b)=>a.zz-b.zz).forEach(o=>o.paint())
 }
 function pictures(n,t,p,hold){
  const tex=imgs[n-1];if(!tex?.naturalWidth)return;
  const len=n===1?32:48,b=n===1?12.4:n===2?15:24;
  let panels=[];
  for(let i=0;i<len;i++){
   let f=(i+.5)/len-.5;
   let a=t*.66+f*10;
   let x=front+(f*b+Math.sign(f)*p*6.9)*scale;
   let z=(n===1?.36*sin(a):n===2?-2.+f*f*11:-6)+p*sin(a);
   let y=mid+(n===1?.17*cos(a):0)+.7*hold*cos(a)+p*3*sin(a);
   let [X,Y,K]=at(x,y,z);
   let W=K*b*scale/len*(n===1?.97:1.027)*(1.-.91*p);
   let H=K*b*.5*scale;
   panels.push({z,paint(){c.drawImage(tex,i/len*tex.naturalWidth,0,tex.naturalWidth/len,tex.naturalHeight,X-W*.5,Y-H*.5,W,H)}})
  }
  panels.sort((a,b)=>a.z-b.z).forEach(o=>o.paint());
  if(n===2){
   for(let i=0;i<50;i++)for(let j=0;j<9;j++){
    const x=(i/49-.5)*14,y=2.4+.9*cos(x*.67+t+j*.39)+sin(t*.72+j+x*.53)*.34+hold;
    let a=at(front+x*scale,mid+(y+5*p)*scale,j*.55-1.6);
    let [u,v,k]=a;let l=c.createLinearGradient(u,v-3*k*scale,u,v);
    l.addColorStop(0,'#02bffc00');l.addColorStop(.92,'#54caff70');l.addColorStop(1,'#e1fffff9');
    span([u,v-3*k*scale],[u,v],l,1.3);ring(u,v,1.5,'#b7fbff')
   }
  }
  if(n===3){
   const [x,y,k]=at(front,mid+.1*sin(t),0),r=2.09*k*scale;
   glow(x,y,2.1*r,'255,141,48',1);ring(x,y,r,'#ffb156','#ffd399',3);
   c.save();c.translate(x,y);c.rotate(.3*sin(t*.33));
   for(let i=0;i<18;i++){
    const py=(i/18-.5)*2*r,dy=py*(hold*.47+.04+.034*sin(t*1.13));
    c.save();c.translate(sin(i*.5+t)*r*.067*hold,dy);c.beginPath();c.rect(-r,py,r*2,r/9-.8);c.clip();ring(0,0,r,'#171012','#ffac6e',3);c.restore();
   }
   for(let i=0;i<6;i++){
    c.strokeStyle=i%2?'#f68d39':'#fbdaae';c.lineWidth=1+i*.36;c.beginPath();c.ellipse(0,0,r*(1.17+i*.087),r*(.55+.47*cos(t*.27+i)),i+t*(i%2?.13:-.13),0,1.64*PI);c.stroke()
   }c.restore()
  }
 }
 const dust=Array.from({length:470},()=>[Math.random()*18-9,Math.random()*12,Math.random()*32,Math.random()]);
 function render(t,pos,vel,px,py,hold,load,kick){
  const n=Math.floor(pos),f=pos-n,a=sin(f*PI);
  F=h/(sm?1.09:.94);cx=-1.24*cos(pos*PI)+px*.54;cy=2.05+2.03*a+py*.3;
  cz=12.5-f*42-load*5;
  pan=cx*F/12.5;tilt=(3.8-cy)*F/12.5;
  ink=color[Math.round(pos)];
  c.fillStyle='#060b11';c.fillRect(0,0,w,h);
  glow(w*.53,h*.42,h*.83,ink,.45);
  const y=h/2+tilt;let grd=c.createLinearGradient(0,y,0,h);grd.addColorStop(0,'#14202d');grd.addColorStop(1,'#030508');
  c.fillStyle=grd;c.fillRect(0,y,w,h-y);
  for(let i=-21;i<=8;i++){
   let z=i*2.1;if(z>=cz)break;
   let k=at(0,0,z)[2],r=9.6;
   for(const s of [-1,1]){
    let side=r*s;
    poly([q(side,0,z),q(side,12,z),q(side,12,z+2.1),q(side,0,z+2.1)],i%2===0?'#151d29':'#202b39');
    span(q(side,0,z),q(side,12,z),'#0a1119',k*.41);
    span(q(side,.5,z),q(side,3.8,z),'#ee6b3b',k*.024);
    span(q(side,7,z),q(side,10.4,z),'#bcdaee',k*.042);
    span(q(side,8,z),q(s*6,11.8,z),'#080e13',k*.34);
    span(q(5*s,.02,z),q(5*s,.02,z+2),'rgba('+ink+',.32)',1.55)
   }
   span(q(-10,11.8,z),q(10,11.8,z),'#131b26',k*.36)
  }
  scale=sm?Math.min(1,asp*1.31):1;mid=sm?5.1:4.27;front=sm?0:1.23;
  if(f>.07&&n<3){
    c.save();c.globalAlpha=ease((f-.07)/.31);
    cz+=42;pictures(n+1,t,1-ease((f-.44)/.53),hold);cz-=42;c.restore();
  }
  if(f<.48||n===3){
   let p=ease((f-.035)/.31);
   c.save();c.globalAlpha=1-ease((f-.31)/.17);
   const v=at(front,mid,-3);glow(v[0],v[1],v[2]*8,ink,.65);
   if(n===0)tube(t,hold,p,px,py);else pictures(n,t,p,hold);
   c.restore()
  }
  const ridge=Math.max(h*.58,at(0,0,0)[1]);
  if(ridge<h&&f<.23){
   c.save();c.translate(0,ridge*2);c.scale(1,-1);c.globalAlpha=.31;
   for(let i=0;i<h-ridge;i+=3)c.drawImage(canvas,0,ridge-i,w,3,sin(i*.51)*3.2,ridge-i,w,3);
   c.restore()
  }
  if(f>.09&&f<.95){
   c.save();c.globalAlpha=ease((f-.09)/.25);
   for(let i=18;i>=0;i--){
    const z=-11-i*.81;if(z>=cz)continue;
    const [x,y,k]=q(0,4.2,z);c.save();c.translate(x,y);c.rotate(.27*sin(i*.36));
    c.lineWidth=k*.54;c.strokeStyle='#11161f';c.strokeRect(-k*3.78,-k*3.78,k*7.56,k*7.56);
    c.lineWidth=k*.043;c.strokeStyle=i%3?'rgb('+ink+')':'#ff793b';c.strokeRect(-k*3.51,-k*3.51,k*7.02,k*7.02);c.restore()
   }
   c.restore()
  }
  for(const [x,y,z,l] of dust){
    const zz=cz-((cz-z+132+t*.08)%32);
    let [u,v,k]=at(x+.1*sin(t+z),y,zz);ring(u,v,Math.min(2.2,k*.012*l),'rgba(214,232,255,'+.68*l+')')
  }
 }
 return {render,resize(W,H){let d=Math.min(devicePixelRatio,1.5,Math.sqrt(1760000/(W*H)));w=canvas.width=Math.round(W*d);h=canvas.height=Math.round(H*d);asp=w/h;sm=asp<.9}};
};
