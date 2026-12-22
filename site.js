(function(){
'use strict';
var root=document.documentElement, still=matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---- Menu and theme ---- */
var nav=document.querySelector('.nav'), menu=document.querySelector('.menu'), theme=document.querySelector('.theme'), onTheme=[];
if(menu)menu.addEventListener('click',function(){menu.setAttribute('aria-expanded',nav.classList.toggle('open'))});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&nav.classList.contains('open')){nav.classList.remove('open');menu.setAttribute('aria-expanded',false);menu.focus()}});
nav.querySelectorAll('li a').forEach(function(a){a.addEventListener('click',function(){nav.classList.remove('open');menu.setAttribute('aria-expanded',false)})});
function label(){theme.setAttribute('aria-label',root.dataset.theme==='dark'?'Switch to light':'Switch to dark')}
theme.addEventListener('click',function(){root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';try{localStorage.setItem('theme',root.dataset.theme)}catch(e){}label();onTheme.forEach(function(f){f()})});label();

/* ---- The brain ----
   A real cortical surface (FreeSurfer fsaverage5). Every point carries a region number,
   so a project can light the area of the brain it belongs to. No libraries. */
var canvas=document.querySelector('canvas[data-brain]');
if(!canvas||!window.BRAIN)return;
var gl=canvas.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true});
if(!gl)return;
var NV=20484, bytes=Uint8Array.from(atob(window.BRAIN),function(c){return c.charCodeAt(0)});
var V=new Int16Array(bytes.buffer,0,NV*4), I=new Uint16Array(bytes.buffer,NV*8);
var P=new Float32Array(NV*3), N=new Float32Array(NV*3), i, j;
for(i=0;i<NV;i++)for(j=0;j<3;j++)P[i*3+j]=V[i*4+j]/20000;
for(i=0;i<I.length;i+=3){
  var a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3;
  var ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2];
  var n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];
  for(j=0;j<3;j++){N[a+j]+=n[j];N[b+j]+=n[j];N[c+j]+=n[j]}
}
/* centre of each region on the left side, used by the label and the wave */
var centre=[[0,.1,0]];
for(var r=1;r<8;r++){
  var s=[0,0,0],k=0;
  for(i=0;i<NV/2;i++)if((V[i*4+3]&7)===r){s[0]+=P[i*3];s[1]+=P[i*3+1];s[2]+=P[i*3+2];k++}
  var m=[s[0]/k,s[1]/k,s[2]/k],best=9,at=m;
  for(i=0;i<NV/2;i++)if((V[i*4+3]&7)===r&&V[i*4+3]>>3<110){var d=Math.hypot(P[i*3]-m[0]+(r===2?0:.12),P[i*3+1]-m[1],P[i*3+2]-m[2]);if(d<best){best=d;at=[P[i*3],P[i*3+1],P[i*3+2]]}}
  centre.push(at);
}
var VS='#version 300 es\nprecision highp float;layout(location=0)in vec4 a;layout(location=1)in vec3 n;'+
'uniform mat3 uR;uniform vec4 uV;uniform float uAspect,uSplit,uG[8];uniform vec4 uW;out vec3 vN,vP;out float vS,vG,vD;flat out float vR;'+
'mat2 rot(float t){float c=cos(t),s=sin(t);return mat2(c,-s,s,c);}'+
'void main(){vec3 p=a.xyz/20000.;int k=int(a.w);int reg=k&7;vS=float(k>>3)/255.;vR=float(reg);vG=reg>0?uG[reg]:0.;vD=distance(p,uW.xyz);'+
'float h=gl_VertexID<10242?-1.:1.;vec3 q=p,m=normalize(n);if(uSplit>0.){float c=h*.4;q.x-=c;mat2 M=rot(h*1.5708*uSplit);q.xz=M*q.xz;m.xz=M*m.xz;q.x+=c+h*.62*uSplit;}'+
'q=uR*q;vN=uR*m;vP=q;float z=5.2-q.z;gl_Position=vec4(q.x*uV.z*5.2/uAspect+uV.x*z,q.y*uV.z*5.2+uV.y*z,(z-3.)/6.*z*2.-z,z);}';
var FS='#version 300 es\nprecision highp float;in vec3 vN,vP;in float vS,vG,vD;flat in float vR;uniform vec3 uBase,uDeep,uRim,uBlue;uniform vec4 uW;uniform float uAmp,uAll,uPick;out vec4 o;'+
'void main(){if(uPick>.5){o=vec4((vR+1.)/8.,0.,0.,1.);return;}vec3 n=normalize(vN),e=normalize(vec3(0,0,5.2)-vP);'+
'float k=max(dot(n,normalize(vec3(-.5,.75,.6))),0.),f=.5+.5*n.y,ao=mix(1.,.3,smoothstep(.36,.78,vS));'+
'float l=(k*.78+f*.26)*ao;vec3 c=mix(uDeep,uBase,clamp(l,0.,1.));'+
'float sp=pow(max(dot(n,normalize(normalize(vec3(-.5,.75,.6))+e)),0.),26.)*.2*ao;float fr=pow(1.-max(dot(n,e),0.),3.);c+=uRim*(fr*.55*ao+sp);'+
'float g=clamp(vG,0.,1.);vec3 lit=uBlue*(.56+.62*l)+sp;c=mix(c,lit,g*.94);'+
'float ring=exp(-pow((vD-uW.w)/.075,2.))+.35*exp(-pow(max(uW.w-vD,0.)/.3,2.))*step(vD,uW.w);c=mix(c,uBlue*(.6+.6*l),clamp(ring*uAmp,0.,.9));c=mix(c,lit,uAll*.35*ao);'+
'o=vec4(c,1.);}';
function sh(t,src){var x=gl.createShader(t);gl.shaderSource(x,src);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(x));return x}
var pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);gl.useProgram(pr);
var U={};['uR','uV','uAspect','uSplit','uG','uW','uBase','uDeep','uRim','uBlue','uAmp','uAll','uPick'].forEach(function(x){U[x]=gl.getUniformLocation(pr,x)});
function buf(t,d){gl.bindBuffer(t,gl.createBuffer());gl.bufferData(t,d,gl.STATIC_DRAW)}
buf(gl.ARRAY_BUFFER,V);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.SHORT,false,0,0);
buf(gl.ARRAY_BUFFER,N);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,0,0);
buf(gl.ELEMENT_ARRAY_BUFFER,I);gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);
var fbo=gl.createFramebuffer(),ftex=gl.createTexture(),frb=gl.createRenderbuffer(),FW=0,FH=0;

/* where the camera sits for each chapter: turn, tilt, size, split */
var VIEW=[[2.2,.2,1.04,0],[1.62,.55,1,0],[0,-.2,.455,1],[1.98,.04,1.01,0],[2.45,.42,1.02,0],[1.02,.6,1,0],[.42,.08,1.02,0],[1.66,-.1,1,0]];
var LAB=[1.3,.12,1,0];
var tour=document.querySelector('.tour'), secs=tour?[].slice.call(tour.querySelectorAll('.hero,.chapter')):[];
var regionOf=secs.map(function(x){return +(x.dataset.region||0)});
var fixed=canvas.dataset.region?+canvas.dataset.region:-1;
var W=0,H=0,cur=null,vel=[0,0,0,0],drag=[0,0],dv=[0,0],held=null,glow=[0,0,0,0,0,0,0,0],all=0,hover=0,active=-1,tops=[],wave={t:9,c:[0,0,0]},last=0,seen=true,t0=performance.now();
var css={};
function rgb(h){h=h.trim();return[1,3,5].map(function(k){return parseInt(h.substr(k,2),16)/255})}
function colours(){var dk=root.dataset.theme==='dark';css.base=dk?[.64,.66,.71]:[.90,.915,.945];css.deep=dk?[.04,.047,.062]:[.27,.30,.37];css.rim=dk?[.40,.45,.58]:[.55,.58,.64];css.blue=dk?rgb('#6f90ff'):rgb('#2f5be0')}
colours();onTheme.push(function(){colours();kick()});
function size(){
  var d=Math.min(devicePixelRatio||1,2);W=canvas.clientWidth;H=canvas.clientHeight;canvas.width=W*d;canvas.height=H*d;
  tops=secs.map(function(x){return x.offsetTop+x.offsetHeight/2});
  FW=Math.max(1,W>>1);FH=Math.max(1,H>>1);gl.bindTexture(gl.TEXTURE_2D,ftex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,FW,FH,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.bindRenderbuffer(gl.RENDERBUFFER,frb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,FW,FH);gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,ftex,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,frb);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  kick();
}
function viewOf(k){return k===0?VIEW[0]:regionOf[k]===0?LAB:VIEW[regionOf[k]]}
function mix(a,b,t){return a.map(function(x,k){return x+(b[k]-x)*t})}
function target(){
  if(fixed>=0)return{v:VIEW[fixed],n:0,p:1};
  var mid=scrollY+innerHeight/2-tour.offsetTop,k=0;while(k<tops.length-1&&mid>tops[k+1])k++;
  if(k>=tops.length-1)return{v:viewOf(tops.length-1),n:tops.length-1,p:1};
  var t=Math.min(1,Math.max(0,(mid-tops[k])/(tops[k+1]-tops[k]))),e=Math.min(1,Math.max(0,(t-.18)/.64));e=e*e*(3-2*e);
  return{v:mix(viewOf(k),viewOf(k+1),e),n:t>.5?k+1:k,p:k?1:e};
}
var R=new Float32Array(9),place=[0,0,1];
function rotation(y,p){var c=Math.cos(y),s=Math.sin(y),d=Math.cos(p),e=Math.sin(p);
  R.set([c,s*e,-s*d, 0,d,e, s,-c*e,c*d]);}
function project(q){ /* model point (left side) to screen pixels */
  var x=q[0],y=q[1],z=q[2],s=cur[3];if(s>0){var t=-1.5708*s,c=Math.cos(t),n=Math.sin(t),X=x+.4;x=c*X+n*z-.4-.62*s;z=-n*X+c*z}
  var a=R[0]*x+R[3]*y+R[6]*z,b=R[1]*x+R[4]*y+R[7]*z,d=5.2-(R[2]*x+R[5]*y+R[8]*z),f=place[2]*5.2/d;
  return[(a*f*H/W+place[0]+1)/2*W,(1-(b*f+place[1]))/2*H];
}
function draw(pick){
  gl.uniform1f(U.uPick,pick?1:0);gl.uniform1f(U.uAspect,W/H);gl.uniform4f(U.uV,place[0],place[1],place[2],0);gl.uniformMatrix3fv(U.uR,false,R);gl.uniform1f(U.uSplit,cur[3]);
  gl.uniform1fv(U.uG,glow);gl.uniform1f(U.uAll,all);gl.uniform4f(U.uW,wave.c[0],wave.c[1],wave.c[2],wave.t*1.25);gl.uniform1f(U.uAmp,Math.max(0,.85-wave.t*.42));
  gl.uniform3fv(U.uBase,css.base);gl.uniform3fv(U.uDeep,css.deep);gl.uniform3fv(U.uRim,css.rim);gl.uniform3fv(U.uBlue,css.blue);
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.drawElements(gl.TRIANGLES,I.length,gl.UNSIGNED_SHORT,0);
}
var px=new Uint8Array(4);
function regionAt(x,y){gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,FW,FH);draw(true);gl.readPixels(Math.round(x/W*FW),Math.round((1-y/H)*FH),1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);gl.bindFramebuffer(gl.FRAMEBUFFER,null);return px[3]?Math.round(px[0]/255*8)-1:-1}

var pin=document.querySelector('.pin'),dot=pin&&pin.querySelector('circle'),line=pin&&pin.querySelector('polyline'),rail=document.querySelector('.regions');
var links=[].slice.call(document.querySelectorAll('.regions a')),names=secs.map(function(x){return x.querySelector('.where b')});
if(tour)tour.classList.add('js');
function setActive(n){
  if(n===active)return;active=n;var g=fixed>=0?fixed:regionOf[n];
  wave.c=centre[g]||centre[0];wave.t=(still||g===undefined)?9:0;
  links.forEach(function(a,k){if(k===n-1)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current')});
  secs.forEach(function(x,k){x.classList.toggle('now',k===n)});
  if(rail)rail.classList.toggle('on',n>0);
  if(pin){pin.classList.remove('on');if(g>0&&names[n])setTimeout(function(){if(active===n)pin.classList.add('on')},still?0:450)}
}
/* the callout runs level from the region's name, then turns once to meet the region */
function callout(q){
  var a=names[active].getBoundingClientRect(),x=a.right+14,y=a.top+a.height/2+1,dy=q[1]-y,turn=Math.max(x+20,q[0]-Math.abs(dy)*.7);
  line.setAttribute('points',x+','+y+' '+turn+','+y+' '+q[0]+','+q[1]);dot.setAttribute('cx',q[0]);dot.setAttribute('cy',q[1]);
}
var raf=0;
function kick(){if(!raf&&seen){last=0;raf=requestAnimationFrame(frame)}}
function frame(now){
  raf=0;if(!W)return;
  var dt=Math.min(.05,last?(now-last)/1000:.016);last=now;
  var g=target(),want=g.v.slice(),small=W<901;setActive(g.n);
  if(!cur){cur=want.slice();if(!still)cur[0]-=.9}
  /* critically damped springs, so a change of direction never jumps */
  var busy=false;
  for(var k=0;k<4;k++){if(still){cur[k]=want[k];continue}var w=k===0||k===1?6.2:7,x=cur[k]-want[k],acc=-w*w*x-2*w*vel[k];vel[k]+=acc*dt;cur[k]+=vel[k]*dt;if(Math.abs(x)>.0005||Math.abs(vel[k])>.0005)busy=true}
  if(!held){for(k=0;k<2;k++){drag[k]+=dv[k]*dt;dv[k]*=Math.exp(-dt*3.2);if(scrolled)drag[k]*=Math.exp(-dt*2.6)}}
  drag[1]=Math.max(-.9,Math.min(.9,drag[1]));
  if(cur[3]<.002)cur[3]=0;
  var sway=still?0:Math.sin((now-t0)/3100)*.05;
  rotation(cur[0]+drag[0]+sway,cur[1]+drag[1]);
  var unit=small?Math.min(.76,W/H*1.32):Math.min(1,W/H*.72);
  if(fixed>=0)place=[small?.26:.5,small?.3:-.05,unit*(small?.66:1.02)*cur[2]];
  else if(small)place=[0,lerp(H<740?.36:.27,H<740?.44:.33,g.p),unit*lerp(.8,.72,g.p)*(H<740?.84:1)*cur[2]];
  else place=[lerp(.14,.37,g.p),lerp(.2,.05,g.p),unit*lerp(.84,.92,g.p)*cur[2]];
  var on=fixed>=0?fixed:regionOf[g.n];
  for(k=1;k<8;k++){var goal=k===on?1:k===hover?.5:0;glow[k]+=(goal-glow[k])*(still?1:1-Math.exp(-dt*(goal?4.5:7)))}
  all+=(((secs[g.n]&&secs[g.n].dataset.region==='0')?1:0)-all)*(still?1:1-Math.exp(-dt*3));
  wave.t+=dt;if(!still&&wave.t>7&&(on===0)){wave.t=0;wave.c=centre[1+Math.floor(Math.random()*7)]}
  gl.viewport(0,0,canvas.width,canvas.height);draw(false);
  if(pin&&on>0&&!small&&names[active])callout(project(centre[on]));
  canvas.classList.add('on');
  if(!still||busy||held)raf=requestAnimationFrame(frame);
}
function lerp(a,b,t){return a+(b-a)*t}
var scrolled=false,st=0;
addEventListener('scroll',function(){scrolled=true;clearTimeout(st);st=setTimeout(function(){scrolled=false},1200);kick()},{passive:true});
addEventListener('resize',size);
if('ResizeObserver'in window&&tour)new ResizeObserver(size).observe(tour);
if('IntersectionObserver'in window)new IntersectionObserver(function(e){seen=e[0].isIntersecting;if(seen)kick();else if(raf){cancelAnimationFrame(raf);raf=0}}).observe(canvas);
canvas.addEventListener('pointerdown',function(e){canvas.setPointerCapture(e.pointerId);held={x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,t:e.timeStamp};dv=[0,0];canvas.classList.add('held');kick()});
var lastPick=0;
canvas.addEventListener('pointermove',function(e){
  if(held){var s=4.2/Math.min(W,H),dx=(e.clientX-held.x)*s,dy=(e.clientY-held.y)*s*.7,t=Math.max(8,e.timeStamp-held.t)/1000;drag[0]+=dx;if(e.pointerType==='mouse')drag[1]+=dy;dv=[dv[0]*.6+dx/t*.4,e.pointerType==='mouse'?dv[1]*.6+dy/t*.4:0];held.x=e.clientX;held.y=e.clientY;held.t=e.timeStamp;kick();return}
  if(e.pointerType!=='mouse'||!tour||e.timeStamp-lastPick<70)return;lastPick=e.timeStamp;
  var b=canvas.getBoundingClientRect(),g=regionAt(e.clientX-b.left,e.clientY-b.top);hover=g>0?g:0;canvas.classList.toggle('hit',g>0);kick();
});
canvas.addEventListener('pointerleave',function(){hover=0;canvas.classList.remove('hit')});
function up(e){if(!held)return;var tap=Math.hypot(e.clientX-held.sx,e.clientY-held.sy)<6;if(e.timeStamp-held.t>90)dv=[0,0];held=null;canvas.classList.remove('held');
  if(tap&&tour&&e.type==='pointerup'){var b=canvas.getBoundingClientRect(),g=regionAt(e.clientX-b.left,e.clientY-b.top),n=regionOf.indexOf(g);if(g>0&&n>0)secs[n].scrollIntoView({behavior:still?'auto':'smooth'})}kick()}
canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
size();
})();
