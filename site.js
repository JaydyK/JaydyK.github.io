// Reveal on scroll
(function(){
  var els=document.querySelectorAll('.reveal');
  if(!('IntersectionObserver' in window)){els.forEach(function(e){e.classList.add('in')});return;}
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}})},{threshold:.12});
  els.forEach(function(e){io.observe(e)});
})();

// Drifting neural network behind the name
(function(){
  var c=document.getElementById('net');if(!c)return;var x=c.getContext('2d'),dpr=Math.min(window.devicePixelRatio||1,2),W,H,pts=[];
  var still=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function size(){
    W=c.clientWidth;H=c.clientHeight;c.width=W*dpr;c.height=H*dpr;x.setTransform(dpr,0,0,dpr,0,0);
    var n=Math.max(34,Math.round(W*H/14000));pts=[];
    for(var i=0;i<n;i++)pts.push({x:Math.random()*W,y:Math.random()*H,vx:(Math.random()-.5)*.25,vy:(Math.random()-.5)*.25,r:Math.random()*1.6+.8});
  }
  function draw(){
    x.clearRect(0,0,W,H);
    var ink=getComputedStyle(document.body).color;
    for(var i=0;i<pts.length;i++){
      var p=pts[i];
      if(!still){p.x+=p.vx;p.y+=p.vy;if(p.x<0||p.x>W)p.vx*=-1;if(p.y<0||p.y>H)p.vy*=-1;}
      for(var j=i+1;j<pts.length;j++){
        var q=pts[j],d=Math.hypot(p.x-q.x,p.y-q.y);
        if(d<120){x.globalAlpha=(1-d/120)*.35;x.strokeStyle=ink;x.lineWidth=.6;x.beginPath();x.moveTo(p.x,p.y);x.lineTo(q.x,q.y);x.stroke();}
      }
    }
    for(var k=0;k<pts.length;k++){var p2=pts[k];x.globalAlpha=k%7===0?.9:.5;x.fillStyle=k%7===0?'#2F5BE0':ink;x.beginPath();x.arc(p2.x,p2.y,p2.r,0,6.283);x.fill();}
    x.globalAlpha=1;
    if(!still)requestAnimationFrame(draw);
  }
  size();draw();
  window.addEventListener('resize',function(){size();if(still)draw();});
})();
