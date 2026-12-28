/* FAZA | spatial installation study. Distances are in metres. */
'use strict';
window.createFaza = function createFaza(canvas) {
 const T=window.THREE, pi=Math.PI, tau=2*pi, sin=Math.sin, cos=Math.cos;
 const sat=x=>Math.min(1,Math.max(0,x)),mix=(a,b,t)=>a+(b-a)*t;
 function ramp(a,b,x){x=sat((x-a)/(b-a));return x*x*(3-2*x)}
 let seed=81481;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const gpu = new T.WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance',stencil:false});
 const simple=matchMedia('(pointer:coarse)').matches||navigator.hardwareConcurrency<=4;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(48,1,.12,80),mirrorCam=camera.clone();
 const world=new T.Group();scene.add(world);
 const look=new T.Vector3(),reverse=new T.Vector3();
 const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
 const each=(n,fn)=>{for(let i=0;i<n;i++)fn(i)};
 const uni=value=>({value});
 const glNoise=new Uint8Array(256*256*4);
 for(let i=0;i<glNoise.length;i++)glNoise[i]=Math.floor(rnd()*256);
 const noise=new T.DataTexture(glNoise,256,256,T.RGBAFormat);
 noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.generateMipmaps=true;
 noise.magFilter=T.LinearFilter;noise.minFilter=T.LinearMipMapLinearFilter;noise.needsUpdate=true;
 const U={time:uni(0),drive:uni(0),motion:uni(0),charge:uni(0),impulse:uni(0),
  shade:uni(vec()),fire:uni(vec()),grit:uni(noise),res:uni(new T.Vector2()),aim:uni(new T.Vector2()),narrow:uni(0)};
 const common=`
  uniform float time,drive,motion,charge,impulse,narrow;
  uniform vec3 shade,fire;
  uniform sampler2D grit;
  uniform vec2 res,aim;
  #define PI 3.14159265
  #define TAU 6.28318531
  float satur(float x){return clamp(x,0.,1.);}
  float sq(float x){return x*x;}
  float wave(float x){return .5+.5*cos(x);}
  mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
  float spot(float d,float w){return exp(-abs(d)*w);}
  vec3 air(vec3 c,vec3 p){
   float d=distance(cameraPosition,p);
   float haze=satur(1.-exp(-.0009*sq(max(0.,d-4.))));
   return mix(c,shade*.34,haze);
  }
  vec3 studio(vec3 view,vec3 n,float r){
   vec3 refl=reflect(view,n);float y=refl.y;
   float f=1.-abs(dot(view,n));
   vec3 steel=vec3(.08,.106,.145)+vec3(.2,.25,.32)*smoothstep(-.32,.68,y);
   steel*=.6+.4*smoothstep(-.12,-.07,y);
   float stripe=y+.17*sin(4.*refl.z+refl.x);
   steel+=vec3(.71,.81,1.)*(spot(stripe-.35,6.)+spot(stripe-.42,45.)*.6);
   steel+=vec3(1.,.98,.93)*smoothstep(.77,.8+r,y)*1.12;
   steel+=vec3(.45,.61,.8)*spot(abs(refl.x)-.88,12.);
   steel*=.28+.72*smoothstep(.04,.055+r,abs(stripe+.13));
   steel+=fire*(.24*spot(y+.6,5.)+1.3*spot(refl.z+.22,38.)*smoothstep(.1,.5,-y));
   return steel+vec3(.29,.32,.4)*f*f;
  }`;
 const vert=`
 varying vec3 vP,vN;varying vec2 vUv;
 void main(){
   vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=mat3(modelMatrix)*normal;vUv=uv;
   gl_Position=projectionMatrix*viewMatrix*p;
 }`;
 const vars='varying vec3 vP,vN; varying vec2 vUv;\n';
 function mat(v,f,u={},opts={}){
  return new T.ShaderMaterial({vertexShader:common+v,fragmentShader:common+f,
   uniforms:{...U,...Object.fromEntries(Object.entries(u).map(([k,val])=>[k,uni(val)]))},...opts});
 }
 const luminous={blending:T.AdditiveBlending,transparent:true,depthWrite:false,side:T.DoubleSide};
 function place(g,o,x=0,y=0,z=0){g.add(o);o.position.set(x,y,z);return o}
 function mesh(g,geo,material,x,y,z){return place(g,new T.Mesh(geo,material),x,y,z)}
 function group(g,x,y,z){return place(g,new T.Group(),x,y,z)}
 function setScale(obj,x,y=x,z=x){obj.scale.set(x,y,z);return obj}
 const cube=new T.BoxGeometry(),plane=new T.PlaneGeometry();
 function rect(g,m,x,y,z,w,h,d){return setScale(mesh(g,cube,m,x,y,z),w,h,d)}
 function panel(g,m,x,y,z,w,h){return setScale(mesh(g,plane,m,x,y,z),w,h,1)}
 // The gallery is built from instanced walls, seams, rail lights and ceiling beams.
 const build=new Map();
 function beam(g,m,x,y,z,w,h,d,az=0,ay=0,ax=0){
   if(!build.has(g))build.set(g,new Map());
   const set=build.get(g);if(!set.has(m))set.set(m,[]);
   const obj=new T.Object3D();obj.position.set(x,y,z);obj.scale.set(w,h,d);
   obj.rotation.set(ax,ay,az);obj.updateMatrix();set.get(m).push(obj.matrix);
 }
 function batch(){
   build.forEach((set,g)=>set.forEach((a,m)=>{
    const it=new T.InstancedMesh(cube,m,a.length);
    a.forEach((mt,i)=>it.setMatrixAt(i,mt));it.frustumCulled=false;g.add(it);
   }));build.clear()
 }
 const archV=vars+`varying vec3 vDim;
 void main(){
   mat4 mm=modelMatrix;
   #ifdef USE_INSTANCING
   mm=mm*instanceMatrix;
   #endif
   vec4 p=mm*vec4(position,1.);
   vP=p.xyz;vN=mat3(mm)*normal;vUv=uv;vDim=position;
   gl_Position=projectionMatrix*viewMatrix*p;
 }`;
 const architecture=vars+`
  uniform float kind;
  varying vec3 vDim;
  void main(){
   vec3 p=vP; vec3 n=normalize(vN);
   float d=length(cameraPosition-p);
   float loc=mod(p.z+26.,42.)-26.;
   float pass=abs(p.z-cameraPosition.z+8.);
   if(kind>1.5){
    float on=.55+.45*wave(loc*.4+time*.85);
    vec3 col=kind>4.5?shade*(.58+.32*on):kind>3.5?vec3(.8,.92,1.)*1.35:kind>2.5?shade*2.7:fire*(on*.57+.52+spot(pass,1.));
    gl_FragColor=vec4(air(col,p),1.);return;
   }
   vec2 st=(abs(n.x)>.7?p.zy:(abs(n.y)>.7?p.xz:p.xy));
   vec4 nr=texture2D(grit,st*vec2(.036,.024));
   vec3 big=texture2D(grit,st*vec2(.005,.0027)).rgb;
   float pores=.3*texture2D(grit,st*.83).r+.2*nr.g+.24*big.r+.26*texture2D(grit,st*vec2(.22,.003)).r;
   float surf=.38+pores*pores*1.24;
   vec2 id=fract(st/vec2(2.4,1.2));
   vec2 dy=abs(id-.5);
   float joints=smoothstep(.492,.5,max(dy.x,dy.y));
   float holes=1.-smoothstep(.012,.019,length((dy-vec2(.42,.34))*vec2(2.,1.)));
   if(kind<.5)surf*=1.-.52*joints-.5*holes;
   float topLight=exp(-.019*loc*loc-.019*sq(p.x-2.)-.028*sq(p.y-9.));
   float windowLight=exp(-.013*sq(loc+7.)-.036*sq(p.x)-.025*sq(p.y-6.));
   float sideLight=exp(-.095*sq(p.y-5.))*spot(abs(p.x)-9.8,.26)*(.25+.75*wave(p.z*1.496));
   vec3 c=shade*(.103+topLight*.72+sideLight*.52+windowLight*.58)*surf;
   c+=fire*(.068*exp(-sq(p.y-.7)*.7)+.13*spot(abs(p.x)-3.4,2.)*spot(loc+10.,.28));
   vec3 dir=normalize(p-cameraPosition);
   float rim=1.-abs(dot(n,dir));
   if(kind>.5)c=c*.44+studio(dir,n,.25)*(.04+.17*rim*rim)*surf;
   c+=shade*.12*rim;
   c*=.53+.47*smoothstep(.0,1.2,p.y);
   c+=shade*.14*spot(pass,.23);
   gl_FragColor=vec4(air(c,p),1.);
  }`;
 const [concrete,steel,amber,ice,white,skylight]=[0,1,2,3,4,5].map(kind=>mat(archV,architecture,{kind}));
 const glows=mat(vert,vars+`
  uniform float strength;
  void main(){
   vec2 uv=2.*vUv-1.;float radial=length(uv);
   vec3 light=mix(fire,shade,step(0.,strength));
   float w=max(0.,1.-radial);
   gl_FragColor=vec4(light*abs(strength)*(w*w*w+.05*w)*(1.-smoothstep(4.,42.,length(vP-cameraPosition))),1.);
  }`,{strength:1},luminous);
 function glow(g,x,y,z,w,h,k){
  const m=glows.clone();m.uniforms={...U,strength:uni(k)};
  return panel(g,m,x,y,z,w,h)
 }
 const halls=[],arts=[],gates=[],gaps=[],clocks=[],artFades=[];
 function canvasMap(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const texture=new T.CanvasTexture(c);texture.anisotropy=2;return texture;
 }
 const markMat=(map)=>mat(vert,vars+`
 uniform sampler2D map;
 void main(){vec4 c=texture2D(map,vUv);gl_FragColor=vec4(c.rgb*shade*.65,c.a*exp(-.045*distance(vP,cameraPosition)));}`,{map},luminous);
 const hallNames=['PHASE','VEIL','TIDE','ORBIT'];
 const rays=mat(vert,vars+`
 void main(){
  vec2 u=vUv;
  float r=smoothstep(.0,.32,u.x)*(1.-smoothstep(.7,1.,u.x));
  float s=texture2D(grit,vec2(u.x*.095+time*.0009,u.y*.001)).r;
  float f=smoothstep(0.,.65,u.y);
  gl_FragColor=vec4(shade*r*f*(.12+.29*s),1.);
 }`,{},luminous);
 for(let j=0;j<4;j++){
  const z=-42*j,g=group(world,0,0,z);halls.push(g);
  const art=group(g,0,0,0);arts.push(art);const gate=[];gates.push(gate);
  const code=markMat(canvasMap(512,512,(c,w,h)=>{
    c.fillStyle='#fff';c.font='bold 320px Arial';c.fillText('0'+j,41,333);
    c.font='bold 37px Arial';c.fillText('FAZA    /    '+hallNames[j],62,409);
    c.fillRect(60,40,360,3);c.fillRect(60,455,360,3)
  }));
  for(const s of [-1,1]){
    beam(g,concrete,s*10.45,6,2,.75,12,28);
    beam(g,steel,s*9.98,.34,2,.35,.68,28);
    beam(g,ice,s*9.77,.57,2,.055,.046,27.5);
    beam(g,concrete,s*7.9,11.73,2,7,.6,28);
    each(7,i=>{
     let zz=14.1-i*4.2;
     beam(g,steel,s*9.6,5.9,zz,.6,11.8,.72);
     beam(g,concrete,s*9.1,5.9,zz,.57,11.8,.92);
     beam(g,steel,s*8.81,5.8,zz,.045,11.6,.69);
     beam(g,amber,s*8.76,1.34,zz,.04,1.55,.058);
     beam(g,steel,s*7.08,10.45,zz,5.12,.66,.55);
     beam(g,steel,s*7.58,9.12,zz,4.14,.36,.33,s*.79);
     if(i%2===1){
      beam(g,white,s*8.79,7.85,zz+.49,.055,3.54,.034);
      glow(g,s*8.72,7.89,zz+.51,1.8,6,.58)
     }
    });
    each(6,k=>beam(g,steel,s*(5.7+k*.21),10.2,2,.128,.145,27.4));
    beam(g,steel,s*4.4,10.62,2,.28,.96,27.7);
    beam(g,white,s*4.22,10.25,2,.07,.07,27.7);
    beam(g,concrete,s*7.22,5.97,-10.65,7,12.,1.16);
    beam(g,steel,s*3.94,4.2,-9.88,.56,8.4,.72);
    beam(g,ice,s*3.62,4.21,-9.54,.085,8.4,.02);
    const door=group(g,s*1.81,0,-10.31);gate.push(door);
    beam(door,steel,0,4.2,0,3.618,8.4,.46);
    each(9,i=>beam(door,concrete,s*(.184+i*.393-1.756),4.15,.25,.344,8.3,.125));
    beam(door,amber,-s*1.777,4.18,.34,.03,8.3,.025);
    panel(g,code,s*6.45,4.7,-10.04,3.44,3.44);
    const track=group(g,0,0,0);
    beam(track,steel,5.1*s,.035,3,.18,.07,26);
    each(42,i=>beam(track,i%4===0?amber:steel,5.28*s,.047,15-i*.6,i%4===0?.34:.145,.035,.033));
  }
  beam(g,concrete,0,10.05,-10.7,8.,3.5,1.07);
  beam(g,white,0,8.25,-9.5,7.4,.064,.05);
  beam(g,concrete,0,13,2,10.,.5,28);
  each(13,i=>beam(g,steel,0,11.46,15-i*2.08,9.,.52,.23));
  each(12,i=>beam(g,skylight,0,12.36,14-i*2.08,8.6,.08,1.7));
  glow(g,0,8.36,-9.42,16,5.5,.51);
  glow(g,1.1,6.6,-7.3,25,17,.83);
  for(let i=0;i<3;i++){let p=panel(g,rays,i*3-3.4,5.72,-5.+i*.95,4.46,14);p.rotation.z=-.49}
  if(j===3)continue;
  const tunnel=group(g,0,0,0);gaps.push(tunnel);
  for(const s of [-1,1]){
    beam(tunnel,steel,s*6.2,5,-18.5,.65,10,16.3);
    beam(tunnel,amber,s*3.36,.063,-18,.062,.1,15);
    beam(tunnel,ice,s*5.6,5.8,-18,.072,.077,15);
  }
  beam(tunnel,steel,0,9.2,-18,13,.4,16);
  each(19,i=>{
    const t=-11-i*.81;
    const ring=group(tunnel,0,4.21,t);ring.rotation.z=.33*sin(i*.36+j*2);
    const a=3.45+.32*cos(.5*i);
    for(const s of [-1,1]){
      beam(ring,steel,s*a,0,0,.24,a*2,.24);
      beam(ring,steel,0,s*a,0,a*2+.24,.24,.24);
      beam(ring,i%3===0?white:ice,s*(a-.13),0,.085,.043,a*1.99,.052);
      beam(ring,i%3===0?amber:ice,0,s*(a-.13),.082,a*1.96,.045,.054);
    }
    // Merge the repeating baffles into a single draw for each material.
    ring.updateMatrix();
    for(const [m,ms] of build.get(ring)){
     if(!build.has(tunnel))build.set(tunnel,new Map());
     const set=build.get(tunnel);if(!set.has(m))set.set(m,[]);
     ms.forEach(mt=>set.get(m).push(mt.premultiply(ring.matrix)));
    }
    build.delete(ring);tunnel.remove(ring)
  });
 }
 batch();

 // Every vane has its own moving Frenet frame. Rounded edges share normals across faces.
 function rounded(dim,r=.075){
  const g=new T.BoxGeometry(...dim,4,4,4);
  const a=g.attributes.position,b=g.attributes.normal;
  const half=vec(...dim).multiplyScalar(.5),inner=half.clone().addScalar(-r),min=inner.clone().negate();
  for(let i=0;i<a.count;i++){
   let p=vec().fromBufferAttribute(a,i);
   for(const k of ['x','y','z'])if(Math.abs(Math.abs(p[k])-half[k]*.5)<.00001)p[k]=Math.sign(p[k])*(half[k]-r*.47);
   const v=p.clone().clamp(min,inner),n=p.clone().sub(v).normalize();
   p.copy(v).addScaledVector(n,r);a.setXYZ(i,p.x,p.y,p.z);b.setXYZ(i,n.x,n.y,n.z);
  }return g
 }
 function repeat(root,geo,m,count,extra=[]){
  const geom=new T.InstancedBufferGeometry().copy(geo);
  geom.instanceCount=count;
  let ids=new Float32Array(count*4);each(count,i=>ids.set([i/count,i,rnd(),rnd()],i*4));
  geom.setAttribute('elem',new T.InstancedBufferAttribute(ids,4));
  extra.forEach(([key,arr,k])=>geom.setAttribute(key,new T.InstancedBufferAttribute(new Float32Array(arr),k)));
  const o=mesh(root,geom,m,0,0,0);o.frustumCulled=false;return o
 }
 const bladeMat=mat(vars+`
  attribute vec4 elem;uniform float count;
  varying vec4 raw;varying float energy;
  void main(){
   float a=elem.x*TAU+time*.114;
   float t=time*.43+aim.x*.36;
   float fold=drive*1.6;
   float q=a*1.5-t*.87+.28*sin(a*3.+t);
   float swing=.5+.5*sin(a*3.-t*1.42);
   float r=2.31+.25*cos(a*3.-t)+fold+impulse*.17;
   vec3 path=vec3(r*cos(a),r*sin(a),.78*sin(2.*a+t)+.14*sin(a*4.-t));
   vec3 R=normalize(vec3(cos(a),sin(a),0.));
   vec3 A=normalize(vec3(-sin(a),cos(a),(.7*cos(a*2.+t)+.19*cos(4.*a-t))));
   vec3 B=cross(R,A);
   float pulse=pow(wave(2.*a+time*1.66),8.);
   q+=drive*(2.+.45*sin(a*6.))+pulse*.13+charge*.65;
   mat3 basis=mat3(A,cos(q)*R+sin(q)*B,sin(q)*R-cos(q)*B);
   vec3 dim=vec3(1.+.18*swing,1.+.18*swing+.5*charge,1.);
   vec3 p=path+basis*(position*dim);
   vec4 wp=modelMatrix*vec4(p,1.);
   vN=normalize(mat3(modelMatrix)*basis*(normal/dim));vP=wp.xyz;
   energy=pulse;
   raw=vec4(position,elem.y);
   vUv=uv;
   gl_Position=projectionMatrix*viewMatrix*wp;
  }`,vars+`
  varying vec4 raw;varying float energy;
  void main(){
   vec3 view=normalize(vP-cameraPosition), n=normalize(vN);
   float u=abs(raw.y),v=abs(raw.z);
   float end=max(smoothstep(.911,.99,u),smoothstep(.341,.389,v));
   float ao=mix(.18,1.,smoothstep(.0,.4,v)*.62+smoothstep(.0,.94,u)*.38);
   ao=mix(ao,1.,end);
   float thread=texture2D(grit,raw.yz*vec2(.6,2.)).r;
   vec3 c=studio(view,n,.04)*vec3(.98,1.,1.05)*ao*(.9+.15*thread);
   float shoulder=smoothstep(.78,.89,u);
   float conductor=1.-smoothstep(.008,.025,abs(u-.815));
   float pin=smoothstep(.74,.97,v*2.52);
   float strength=.09+.82*energy+.93*charge+.9*drive;
   c+=fire*strength*(.55*spot(u-.81,6.)+1.6*conductor+.23*end);
   c+=fire*(.42+.56*strength)*(1.-smoothstep(.08,.38,u))*(1.-pin);
   c=mix(c,c*.5,step(.91,fract(raw.w*.071))*shoulder);
   c+=vec3(.35,.52,.78)*pow(max(dot(n,normalize(vec3(-.2,.82,.4))),0.),14.)*ao;
   c*=.81;
   c=min(c,vec3(.61))+.38*(1.-exp(-2.2*max(vec3(0.),c-.61)));
   gl_FragColor=vec4(air(c,vP),1.);
  }`,{count:156});
 const center=group(arts[0]);
 const blades=repeat(center,rounded([.073,1.98,.78],.021),bladeMat,156);
 const filament=mat(vars+`
  void main(){
   float a=position.x+time*.114,t=time*.43+aim.x*.36;
   float r=2.31+.25*cos(a*3.-t)+drive*1.6+impulse*.17;
   vec3 p=vec3(r*cos(a),r*sin(a),.78*sin(2.*a+t)+.14*sin(a*4.-t));
   p+=vec3(cos(a),sin(a),0.)*position.y+vec3(0.,0.,position.z);
   vec4 wp=modelMatrix*vec4(p,1.);vP=wp.xyz;vUv=uv;
   gl_Position=projectionMatrix*viewMatrix*wp;
  }`,vars+`
  void main(){gl_FragColor=vec4(fire*(.93+.47*wave(16.*vUv.x+time*3.))+vec3(.12,.06,.02),1.);}`,{},{side:T.DoubleSide});
 let spine=new T.PlaneGeometry(1,1,190,10),spineP=spine.attributes.position;
 for(let i=0;i<spineP.count;i++){
  const uv=spine.attributes.uv,a=uv.getX(i)*tau,b=uv.getY(i)*tau;
  spineP.setXYZ(i,a,.133*cos(b),.133*sin(b))
 }
 mesh(center,spine,filament).frustumCulled=false;
 const shadowGlow=glow(arts[0],0,-3.18,0,10,5,-.35);shadowGlow.rotation.x=-pi/2;
 clocks.push((t,p,v)=>{
  center.rotation.set(.16+.27*sin(t*.42)+v.y*.24,.42+.32*cos(t*.27)+v.x*.34+.65*U.drive.value,.36+.14*sin(t*.32));
  center.position.y=.12*sin(t*.9);
 });
 const pictures=['silk','tide','eclipse'];
 const tex=new T.TextureLoader();
 const maps=pictures.map((file,i)=>{
  const t=tex.load(window.embeddedArt?.[i]||file+'.webp',()=>{canvas.dispatchEvent(new Event('paintready'))});
  t.anisotropy=4;return t
 });
 // Real sliding projection vanes. Only the construction moves, UV samples stay in print registration.
 const screenV=vars+`
 attribute vec4 elem;uniform float hall,count;
 varying vec3 local;varying float edge;
 void main(){
  float i=elem.y, side=sign(i-count*.5+.5);
  float q=(i+.5)/count;
  float cx=q-.5;
  float shake=sin(q*14.+time*.72);
  float start=.13*abs(cx);
  float lock=smoothstep(start,.93+start,drive);
  float breadth=hall<1.5?13.5:hall<2.5?17.2:28.;
  float ht=hall<1.5?6.68:hall<2.5?8.51:13.9;
  float arc=hall<1.5?.92:hall<2.5?1.64:0.;
  float theta=-arc*cx+side*lock*1.52;
  if(hall<1.5)theta+=shake*.095+.19*aim.x*cos(q*12.)+charge*.79*sin(q*TAU*1.8-time*2.);
  vec3 p=position*vec3(breadth/count*(hall<1.5?.98:1.012),ht,.094);
  local=position;vUv=vec2(q+position.x/count,position.y+.5);
  p.xz=turn(-theta)*p.xz;
  vec3 N=normal;N.xz=turn(-theta)*N.xz;
  vN=mat3(modelMatrix)*N;
  p.x+=cx*breadth+side*lock*(6.7-abs(cx)*4.5);
  p.z+=arc*cx*cx*breadth*.5+lock*3.*sin(q*9.);
  p.y+=lock*3.4*cos(q*16.);
  if(hall<1.5){
   p.z+=.24*shake+.44*charge*sin(q*TAU*1.2+time);
   p.y+=.105*cos(q*18.+time)+.35*impulse*sin(q*16.);
  }
  vec4 wp=modelMatrix*vec4(p,1.);vP=wp.xyz;
  edge=step(.51,normal.z);
  gl_Position=projectionMatrix*viewMatrix*wp;
 }`;
 const screenF=vars+`
 uniform sampler2D printMap;uniform float hall;
 varying vec3 local;varying float edge;
 void main(){
  vec3 img=texture2D(printMap,clamp(vUv,vec2(.002),vec2(.998))).rgb;
  vec3 v=normalize(vP-cameraPosition);
  vec3 c=img;
  c*=.98+.09*wave(.62*time+vUv.x*7.);
  if(hall<1.5){
   c+=vec3(.11,.013,.008)*smoothstep(.6,.95,c.r);
   c+=vec3(.34,.26,.23)*pow(wave(vUv.x*12.-time*.61),27.)*.26;
  }
  if(hall>2.5)c*=.9;
  c=mix(studio(v,normalize(vN),.2)*.31+fire*.085,c,edge);
  gl_FragColor=vec4(mix(c,air(c,vP),.48),1.);
 }`;
 const shutters=[];
 for(let j=1;j<4;j++){
  const n=[0,32,64,48][j],m=mat(screenV,screenF,{printMap:maps[j-1],hall:j,count:n,drive:0});
  shutters.push(m.uniforms.drive);
  let wall=repeat(arts[j],cube,m,n);
  wall.position.z=[0,0,-2.8,-7.2][j];
  wall.position.y=[0,.0,.3,1.3][j];
  if(j===1){
   glow(arts[j],0,-3.66,.08,16,2,-.54);
   glow(arts[j],0,0,-1.,28,18,-1.65)
  }
  if(j===2)glow(arts[j],0,3.8,.35,18,8,.38);
 }
 // Moving threads on either side of the textile panel.
 const ribbon=mat(vars+`
  attribute vec4 elem;
  void main(){
    float side=elem.y<18.?-1.:1.;
    float phase=elem.z*TAU;
    float s=uv.x;
    float y=(s-.5)*8.+sin(4.*s+phase+time*.51)*.75;
    float radius=5.8+1.8*elem.w+drive*1.7;
    vec3 p=vec3(side*(radius+.83*sin(5.*s+time*.63+phase)+position.y*.029),
      y,2.4*sin(3.*s+time*.6+phase)+.9);
    vec4 wp=modelMatrix*vec4(p,1.);vP=wp.xyz;vUv=vec2(s,elem.w);
    gl_Position=projectionMatrix*viewMatrix*wp;
  }`,vars+`
    void main(){gl_FragColor=vec4(fire*(.3+.7*wave(10.*vUv.x+vUv.y*16.+time))*sin(PI*vUv.x),1.);}
  `,{},luminous);
 repeat(arts[1],new T.PlaneGeometry(1,1,60,1),ribbon,36);
 // Suspended light rods follow a two-dimensional travelling wave.
 const fiberV=vars+`
  attribute vec4 elem; uniform float cols;varying float phase,twig;
  void main(){
   float u=mod(elem.y,cols)/cols;float v=floor(elem.y/cols)/18.;
   float x=(u-.5)*15.;
   float z=(v-.32)*8.;
   float fold=sin(x*.83-time*1.03+z*.57)+.53*cos(x*.61+time*.75+z*.84);
   float d=distance(vec2(x,z),vec2(aim.x*6.,aim.y*4.));
   float b=sin(1.7*d-time*2.)*exp(-.51*d);
   float y=2.45+.91*fold+charge*(.48+1.12*sin(1.34*d-time*3.1))+b*.7+impulse*.6;
   float veil=smoothstep(0.,1.,abs(x)*.21);
   y-=veil*1.05;
   float tip=2.9+1.22*sin(7.*u+time*.7)+.6*elem.w;
   float rope=uv.y;twig=1.-rope;
   vec3 p=vec3(x+.018*position.x+drive*sign(x+.01)*4.4+.12*sin(time+z),
    y+tip*rope+drive*4.7,z+.02*position.z);
   phase=fold*.16+elem.z*.27+.68;
   vUv=uv;
   vec4 wp=modelMatrix*vec4(p,1.);vP=wp.xyz;
   gl_Position=projectionMatrix*viewMatrix*wp;
  }`;
 const fiber=mat(fiberV,vars+`
  varying float phase,twig;
  void main(){
   vec3 col=mix(vec3(.075,.58,.9),vec3(.8,1.,1.),smoothstep(.5,.96,twig));
   float e=.13+pow(twig,9.)*1.36+.29*pow(wave(13.*twig+time*1.8+phase*2.),9.);
   gl_FragColor=vec4(col*e*phase,1.);
  }`,{cols:simple?46:68},luminous);
 repeat(arts[2],plane,fiber,(simple?46:68)*18);
 const pool=glow(arts[2],0,-3.31,1.,16,5,1.4);pool.rotation.x=-pi/2;
 // The last chamber: cut basalt strata around a hot core and geared orbital rails.
 const orb=group(arts[3],0,0,.4);
 const basalt=mat(vert,vars+`
  void main(){
   vec3 N=normalize(vN);vec3 V=normalize(vP-cameraPosition);
   vec3 stone=texture2D(grit,vUv*vec2(.24,.14)).rgb;
   float dust=texture2D(grit,vUv*vec2(2.,1.)).x;
   float rim=pow(satur(1.-abs(dot(N,V))),3.);
   float sun=pow(satur(dot(N,normalize(vec3(.86,.64,-.33)))),2.);
   vec3 col=vec3(.025,.017,.021)+vec3(.086,.048,.026)*sq(stone.g)*dust;
   col+=vec3(1.,.51,.13)*(.53*sun*(stone.r+.3)+1.55*rim);
   gl_FragColor=vec4(col,1.);
  }`);
 const molten=mat(vert,vars+`
 void main(){gl_FragColor=vec4(1.,.58+.21*wave(vP.y*26.+time),.23,1.);}`);
 const chrome=mat(vert,vars+`
 void main(){gl_FragColor=vec4(studio(normalize(vP-cameraPosition),normalize(vN),.1)*vec3(1.,.69,.36),1.);}`);
 const core=mesh(orb,new T.SphereGeometry(1.75,60,44),molten);
 const peels=[];
 each(18,i=>{
  let seg=group(orb);
  const g=new T.SphereGeometry(2.07,88,7,0,tau,pi*i/18,pi/18-.004);
  mesh(seg,g,basalt);
  peels.push(seg);
 });
 const arcs=[];
 each(6,i=>{
  const cradle=group(orb);
  const g=new T.TorusGeometry(2.45+i*.195,i%2===0?.025:.063,7,150,tau*(.79+.02*i));
  mesh(cradle,g,i%2===0?molten:chrome);
  const radius=2.45+i*.195;
  const o=mesh(cradle,new T.SphereGeometry(.065+i*.013,16,12),molten,radius,0,0);
  arcs.push(cradle);
 });
 const eclipseGlow=glow(arts[3],0,0,-1.,14,14,-1.36);
 clocks.push((t,p,v)=>{
   const stretch=U.charge.value;
   orb.rotation.set(.17+.16*sin(.54*t)+v.y*.29,-.15+v.x*.6,.41*sin(.37*t)+.18);
   orb.position.y=.16*sin(t*.67);
   core.scale.setScalar(1.-.4*stretch);
   peels.forEach((s,i)=>{
    const u=i/18;
    s.position.y=(.5-u)*(.28+.26*sin(t*.95)+stretch*2.);
    s.position.x=.05*sin(i*.5+t)+stretch*.34*sin(i*.7+t);
    s.rotation.y=t*.072+u*.14*cos(t);
   });
   arcs.forEach((a,i)=>a.rotation.set(.68*sin(t*.34+i*2.4),.84*cos(t*.38+i),i*.96+(i%2===0?-1:1)*(.18*t+stretch*2.5)))
 });


 // Planar reflection pass and rippled polished stone.
 const buffer=(depth=true)=>new T.WebGLRenderTarget(1,1,{depthBuffer:depth,stencilBuffer:false,
 minFilter:T.LinearFilter,magFilter:T.LinearFilter});
 const reflect=buffer(),beauty=buffer(),bright=buffer(false),ping=buffer(false);
 const floorMat=mat(vert,vars+`
  uniform sampler2D reflection;uniform float contact;
  void main(){
   vec2 st=vP.xz;
   vec2 screen=gl_FragCoord.xy/res;
   vec3 V=normalize(cameraPosition-vP);
   float graze=pow(1.-satur(V.y),2.);
   vec2 m=vec2(1.,.34);
   vec3 broad=texture2D(grit,st*vec2(.004,.006)).rgb;
   vec4 ripples=texture2D(grit,st*vec2(.08,.29));
   vec4 patches=texture2D(grit,st*vec2(.015,.048));
   vec2 grain=texture2D(grit,st*vec2(.49,.89)).xy;
   float wet=smoothstep(.15,.83,broad.g*.58+patches.b*.42);
   vec2 offset=(ripples.rg-.5)*.021+(patches.gr-.5)*.018+(grain-.5)*.008;
   offset*=vec2(.38,1.9)*(1.-wet*.88);
   vec2 coord=vec2(screen.x,1.-screen.y)+offset;
   float rough=.001+.024*(1.-wet)*(1.-.78*graze);
   vec2 dy=vec2(.0,rough);
   vec3 mirror=.34*texture2D(reflection,coord).rgb;
   mirror+=.22*(texture2D(reflection,coord+dy).rgb+texture2D(reflection,coord-dy).rgb);
   mirror+=.11*(texture2D(reflection,coord+dy*2.7).rgb+texture2D(reflection,coord-dy*2.7).rgb);
   vec2 line=abs(fract(st/vec2(2.4,3.8)+.5)-.5);
   float seam=smoothstep(.497,.4998,max(line.x,line.y));
   float ao=exp(-.108*dot(vP.xz-vec2(1.,contact),vP.xz-vec2(1.,contact)));
   float etch=spot(abs(vP.x)-5.13,8.);
   vec3 c=shade*(.081+.055*ripples.x)*(.42+.68*patches.z)+mirror*(.23+.40*wet+.29*graze);
   c+=fire*etch*.24;
   c*=1.-.34*seam;
   c*=1.-.4*ao;
   gl_FragColor=vec4(air(c,vP),1.);
  }`,{reflection:reflect.texture,contact:0});
 const floor=panel(world,floorMat,0,-.015,-63,36,195);floor.rotation.x=-pi/2;
 // Free particles in world coordinates with a radial acceleration near the camera.
 const dots=new T.BufferGeometry(),dust=[];
 each(simple?1250:2550,()=>dust.push((rnd()-.5)*21,rnd()*12,rnd()*32,rnd()));
 dots.setAttribute('position',new T.Float32BufferAttribute(dust.filter((v,i)=>i%4!==3),3));
 dots.setAttribute('gain',new T.Float32BufferAttribute(dust.filter((v,i)=>i%4===3),1));
 const motes=mat(`
  attribute float gain;varying vec3 col;varying float strength;
  void main(){
   vec3 p=position;
   p.x+=sin(time*.36+p.z+p.y*.43)*.45;
   p.y=mod(p.y+time*(.05+gain*.1),12.);
   p.z=cameraPosition.z-mod(cameraPosition.z-p.z-time*.041,32.);
   float d=distance(cameraPosition,p);
   float s=1.+.72*impulse;
   vec4 v=viewMatrix*vec4(p,1.);
   strength=smoothstep(.3,2.,d)*(1.-smoothstep(14.,26.,d))*(.36+.56*wave(time*2.+gain*255.));
   col=mix(vec3(.44,.67,.91),fire,step(.88,gain))*s;
   gl_Position=projectionMatrix*v;
   gl_PointSize=clamp(res.y*(.004+.019*gain)*s/max(1.,-v.z),1.,7.);
  }`,`
  varying vec3 col;varying float strength;
  void main(){float w=length(gl_PointCoord-.5);
   gl_FragColor=vec4(col*strength*(1.-smoothstep(.0,.48,w)),1.);
  }`,{},luminous);
 const dustCloud=new T.Points(dots,motes);world.add(dustCloud);dustCloud.frustumCulled=false;
 const fullScene=new T.Scene(),screenCam=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const ss='varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy*2.,0.,1.);}';
 const quad=mesh(fullScene,plane,null);quad.frustumCulled=false;
 const blur=mat(ss,`
 varying vec2 vUv; uniform vec2 stepper;uniform sampler2D img;uniform float cutoff;
 void main(){
   vec3 c=vec3(0.);
   for(int i=-4;i<=4;i++){
    float q=float(i);
    vec3 b=texture2D(img,vUv+stepper*q).rgb;
    float lum=max(max(b.r,b.g),b.b);
    c+=b*(1.-cutoff+cutoff*smoothstep(.34,.95,lum))*.183*exp(-q*q*.1);
   }
   gl_FragColor=vec4(c,1.);
 }`,{stepper:new T.Vector2(),img:beauty.texture,cutoff:1});
 const finish=mat(ss,`
 varying vec2 vUv;uniform sampler2D colorMap,halo;
 void main(){
   vec2 delta=vUv-.5;float r=dot(delta,delta);
   float fast=motion*motion;
   vec2 ca=delta*r*(.0038+.034*fast);
   vec3 src=texture2D(colorMap,vUv).rgb;
   src.r=texture2D(colorMap,vUv+ca).r;
   src.b=texture2D(colorMap,vUv-ca).b;
   if(fast>.015){
    vec2 shift=delta*fast*.022;
    src=src*.55+.25*texture2D(colorMap,vUv-shift).rgb+.2*texture2D(colorMap,vUv-2.*shift).rgb;
   }
   vec3 bloom=texture2D(halo,vUv).rgb;
   vec3 c=src+bloom*(.34+.32*motion);
   c+=shade*.045*exp(-dot(delta,delta)*6.);
   c=(c-.17)*1.06+.17;
   c*=1.-r*.78;
   c=min(c,vec3(.805))+.205*(1.-exp(-5.*max(vec3(0.),c-.805)));
   c+=.027*(texture2D(grit,gl_FragCoord.xy/256.+vec2(fract(time*.44),0.)).r-.5);
   gl_FragColor=vec4(c,1.);
 }`,{colorMap:beauty.texture,halo:bright.texture});
 function post(target,m){quad.material=m;gpu.setRenderTarget(target);gpu.render(fullScene,screenCam)}
 let W=1,H=1,aspect=1,narrow=0,quality=1,mobile=false;
 function resize(w,h,ratio=1){
  aspect=w/h;mobile=aspect<.9;narrow=1-ramp(.5,1.4,aspect);quality=ratio;
  U.narrow.value=narrow;
  const px=Math.min(devicePixelRatio||1.1,simple?1.55:1.75,Math.sqrt((simple?1100000:2350000)/(w*h)))*ratio;
  W=Math.max(2,Math.round(w*px));H=Math.max(2,Math.round(h*px));
  gpu.setSize(W,H,false);U.res.value.set(W,H);
  // Multisample hard edges only on full quality desktop targets. The mirror stays inexpensive.
  const samples=gpu.capabilities.isWebGL2&&!simple&&ratio>.96&&W*H<2050000?Math.min(gpu.capabilities.maxSamples,4):0;
  if(samples!==beauty.samples){beauty.dispose();beauty.samples=samples}
  beauty.setSize(W,H);reflect.setSize(Math.ceil(W*(simple?.4:.52)),Math.ceil(H*(simple?.4:.52)));
  const f=simple?7:5;
  bright.setSize(Math.ceil(W/f),Math.ceil(H/f));ping.setSize(bright.width,bright.height);
  camera.aspect=mirrorCam.aspect=aspect;
 }
 const ambients=[[.36,.51,.73],[.51,.19,.175],[.12,.51,.7],[.71,.405,.206]].map(v=>vec(...v));
 const accents=[[1,.255,.058],[1,.075,.014],[.18,.88,1],[1,.42,.055]].map(v=>vec(...v));
 function render(t,pos,vel,px,py,hold,loadIn=0,surge=0,sweep=0){
  const n=Math.min(3,Math.floor(pos)),q=pos-n,other=Math.min(n+1,3);
  // Spread the arrival across the whole approach. The slats ease once in the shader.
  const cross=ramp(.25,.87,q),flying=sin(q*pi)**2;
  const aperture=sat((q-.035)/.31)*sat((.97-q)/.53);
  const through=ramp(0,1,aperture);
  U.time.value=t;U.motion.value=Math.min(1,Math.abs(vel)*1.64);
  U.drive.value=through;U.aim.value.set(px,py);
  for(const u of shutters)u.value=aperture;
  U.charge.value=hold;U.impulse.value=surge;
  U.shade.value.copy(ambients[n]).lerp(ambients[other],cross);
  U.fire.value.copy(accents[n]).lerp(accents[other],cross);
  const stop=13.45;
  const z=stop-pos*42-loadIn*7;
  const a=1.-ramp(.03,.31,q),b=ramp(.64,1.,q);
  const pan=a+b;
  const focus=mobile?0:1.62*(1.-narrow);
  let lateral=mix(-1.29,1.29,n%2)+.32*sin(t*.31);
  const shake=sin(q*tau*1.5)*flying;
  const cx=(a*lateral+b*(-lateral+.64*sin(t*.31)))*(1.-narrow*.54)
   +shake*.93+px*(.29+hold*.58)+loadIn*1.44+sweep*(2.85-1.6*narrow);
  const level=3.12+.68*narrow+.13*sin(t*.45)+py*.25+sweep*.98;
  const cy=mix(4.18,level,pan)+flying*.38*sin(q*11.)+loadIn*1.64;
  camera.position.set(cx,cy,z);
  const ty=3.39+.12*narrow+py*.14+.09*sin(t*.45)+hold*.22;
  const tx=focus*.025+px*.26+loadIn*.25;
  look.set(tx+flying*.38,ty+flying*.41,z-stop+loadIn*4);
  const roll=(.088*sin(tau*q*1.43)+.055*sin(q*tau))*flying+.17*loadIn+sweep*.064;
  camera.up.set(0,1,0);camera.lookAt(look);camera.rotateZ(roll);
  camera.fov=46+6*narrow+flying*7-3.1*hold;
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
  mirrorCam.position.copy(camera.position);mirrorCam.position.y=-cy;
  mirrorCam.fov=camera.fov;mirrorCam.updateProjectionMatrix();reverse.copy(look);reverse.y*=-1;
  mirrorCam.lookAt(reverse);mirrorCam.rotateZ(-roll);
  for(let i=0;i<4;i++){
    const offset=z+42*i;
    const show=offset>-27.&&offset<53.;
    halls[i].visible=show;
    if(!show)continue;
    if(i<3)gaps[i].visible=offset>=-27.&&offset<10.;
    const sc=mobile?Math.min(1,aspect*(i===0?1.56:i===3?1.52:1.22)):1.-.09*narrow;
    const scale=mix(sc,1.,ramp(.09,.43,q)*(1-ramp(.48,.97,q)));
    const eyemobile=mobile?.89:0;
    const ax=i===0||i===3?focus:focus*.52;
    arts[i].position.set(ax,4.27+eyemobile,0);
    arts[i].scale.setScalar(scale);
    arts[i].visible=offset>-5.8&&offset<47;
    gates[i].forEach((door,k)=>{
      const open=i<3?ramp(.085,.51,pos-i):0;
      door.position.x=(1.81+open*4.4)*(k===0?-1:1);
    });
  }
  floorMat.uniforms.contact.value=-42*Math.round(pos);
  clocks.forEach(fn=>fn(t,pos,U.aim.value));
  gpu.setClearColor(new T.Color(U.shade.value.x*.19,U.shade.value.y*.19,U.shade.value.z*.19));
  floor.visible=false;dustCloud.visible=false;
  gpu.setRenderTarget(reflect);gpu.render(scene,mirrorCam);
  floor.visible=true;dustCloud.visible=true;
  gpu.setRenderTarget(beauty);gpu.render(scene,camera);
  const bu=blur.uniforms;
  bu.img.value=beauty.texture;bu.cutoff.value=1;bu.stepper.value.set(1.7/bright.width,0);post(bright,blur);
  bu.img.value=bright.texture;bu.cutoff.value=0;bu.stepper.value.set(0,1.7/bright.height);post(ping,blur);
  post(null,finish);
 }
 return {render,resize,gpu};
};

