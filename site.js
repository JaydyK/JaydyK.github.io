// Reveal on scroll
(function(){
  var els=document.querySelectorAll('.reveal');
  if(!('IntersectionObserver' in window)){els.forEach(function(e){e.classList.add('in')});return;}
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}})},{threshold:.12});
  els.forEach(function(e){io.observe(e)});
})();

// Neural network behind the name: signals travel layer to layer and light up the nodes
(function(){
  var c=document.getElementById('net');if(!c)return;
  var x=c.getContext('2d'),dpr=Math.min(window.devicePixelRatio||1,2),W=0,H=0,layers=[],edges=[],pulses=[];
  var t=0,last=0,spawn=0,running=false,visible=true,ink='#151311',accent='#2F5BE0';
  var still=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  c.style.opacity=1;

  function colours(){
    ink=getComputedStyle(document.body).color;
    accent=getComputedStyle(document.documentElement).getPropertyValue('--coral').trim()||accent;
  }
  function build(){
    W=c.clientWidth;H=c.clientHeight;
    c.width=Math.round(W*dpr);c.height=Math.round(H*dpr);x.setTransform(dpr,0,0,dpr,0,0);
    var wide=W>=820,counts=wide?[4,7,8,7,4]:(W>=520?[3,5,6,5,3]:[3,4,5,4,3]);
    var x0=wide?W*0.54:28,x1=W-(wide?40:28),top=H*0.14,bot=H*0.86;
    layers=[];edges=[];pulses=[];
    counts.forEach(function(n,li){
      var lx=x0+(x1-x0)*li/(counts.length-1),col=[];
      for(var i=0;i<n;i++){
        var by=top+(bot-top)*(n===1?.5:i/(n-1));
        col.push({bx:lx,by:by,x:lx,y:by,ph:Math.random()*6.283,sp:.25+Math.random()*.35,amp:2+Math.random()*4,glow:0,r:2.6+Math.random()*1.6,out:[]});
      }
      layers.push(col);
    });
    for(var l=0;l<layers.length-1;l++)for(var a=0;a<layers[l].length;a++)for(var b=0;b<layers[l+1].length;b++){
      var e={a:layers[l][a],b:layers[l+1][b]};edges.push(e);layers[l][a].out.push(e);
    }
  }
  function fire(n,limit){
    n.glow=1;
    if(!n.out.length||pulses.length>70)return;
    var k=1+Math.floor(Math.random()*limit),pool=n.out.slice();
    while(k-->0&&pool.length){
      var e=pool.splice(Math.floor(Math.random()*pool.length),1)[0];
      pulses.push({e:e,p:0,v:.5+Math.random()*.35});
    }
  }
  function step(dt){
    t+=dt;spawn-=dt;
    if(spawn<=0){fire(layers[0][Math.floor(Math.random()*layers[0].length)],3);spawn=.55+Math.random()*.7;}
    layers.forEach(function(col){col.forEach(function(n){
      n.x=n.bx+Math.sin(t*n.sp+n.ph)*n.amp;n.y=n.by+Math.cos(t*n.sp*.8+n.ph)*n.amp;
      n.glow=Math.max(0,n.glow-dt*1.1);
    });});
    for(var i=pulses.length-1;i>=0;i--){
      var p=pulses[i];p.p+=p.v*dt;
      if(p.p>=1){var nb=p.e.b;pulses.splice(i,1);if(Math.random()<.85)fire(nb,2);else nb.glow=1;}
    }
  }
  function draw(){
    x.clearRect(0,0,W,H);
    var dim=W<820?.5:1;
    x.lineCap='round';x.lineWidth=.7;x.strokeStyle=ink;x.globalAlpha=.11*dim;
    x.beginPath();
    edges.forEach(function(e){x.moveTo(e.a.x,e.a.y);x.lineTo(e.b.x,e.b.y);});
    x.stroke();
    x.strokeStyle=accent;x.lineWidth=1.8;x.globalAlpha=.85*dim;
    pulses.forEach(function(p){
      var ax=p.e.a.x,ay=p.e.a.y,dx=p.e.b.x-ax,dy=p.e.b.y-ay,h=Math.min(1,p.p),t0=Math.max(0,h-.16);
      x.beginPath();x.moveTo(ax+dx*t0,ay+dy*t0);x.lineTo(ax+dx*h,ay+dy*h);x.stroke();
    });
    layers.forEach(function(col){col.forEach(function(n){
      if(n.glow>0){x.globalAlpha=n.glow*.22*dim;x.fillStyle=accent;x.beginPath();x.arc(n.x,n.y,n.r+4+n.glow*8,0,6.283);x.fill();}
      x.globalAlpha=(.4+n.glow*.5)*dim;x.fillStyle=n.glow>.05?accent:ink;
      x.beginPath();x.arc(n.x,n.y,n.r+n.glow*1.2,0,6.283);x.fill();
    });});
    x.globalAlpha=1;
  }
  function paintStill(){
    layers.forEach(function(col){col.forEach(function(n){if(Math.random()<.18)n.glow=.8;});});
    draw();
  }
  function frame(ts){
    if(!running)return;
    var dt=Math.min(.05,(ts-last)/1000||0);last=ts;
    step(dt);draw();requestAnimationFrame(frame);
  }
  function start(){if(still||running||!visible||document.hidden)return;running=true;last=performance.now();requestAnimationFrame(frame);}
  function stop(){running=false;}

  colours();build();
  if(still)paintStill();else start();
  window.addEventListener('resize',function(){build();if(still)paintStill();});
  document.addEventListener('visibilitychange',function(){if(document.hidden)stop();else start();});
  if('IntersectionObserver' in window)new IntersectionObserver(function(es){visible=es[0].isIntersecting;if(visible)start();else stop();}).observe(c);
  var mq=window.matchMedia('(prefers-color-scheme: dark)');
  var onScheme=function(){colours();if(still)draw();};
  if(mq.addEventListener)mq.addEventListener('change',onScheme);else if(mq.addListener)mq.addListener(onScheme);
})();
