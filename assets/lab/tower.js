(() => {
  const tower = document.getElementById('tower');
  if (!tower) return;
  const find = selector => tower.querySelector(selector);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const economical = navigator.connection?.saveData || navigator.hardwareConcurrency <= 4;
  const clamp = n => Math.max(0, Math.min(n, 1));
  const ease = n => (1 - Math.cos(Math.PI * clamp(n))) / 2;
  const between = (a,b) => a + Math.random() * (b-a);
  const visible = new Set();
  // Reserve the first connection for the skyline. Fetch lower artwork once,
  // shortly before the floor is visible, including visits to a fragment.
  const approach=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting) continue;
      entry.target.classList.add('ready');
      approach.unobserve(entry.target);
    }
  },{rootMargin:'320px 0px'});
  tower.querySelectorAll('#publication,#research-floor,#team').forEach(el=>approach.observe(el));
  const observer = new IntersectionObserver(entries => {
    entries.forEach(({target,isIntersecting}) => {
      if (isIntersecting) visible.add(target);
      else {
        visible.delete(target);
        if(target===roof) roof.dispatchEvent(new Event('tower-leave'));
      }
      target.classList.toggle('out', !isIntersecting);
    });
  });
  tower.querySelectorAll('.floor,#railway,.night').forEach(el => observer.observe(el));

  let nightTop=0,nightHeight=0,lastScroll=-1000;
  function scroll(){
    lastScroll=performance.now();
    nightTop=stage.origin-window.scrollY;
  }
  addEventListener('scroll',scroll,{passive:true});
  const rail=find('#railway'),train=find('#express');
  const signal=find('.rail-signal'), farCity=find('.rail-city'), track=find('.viaduct');
  // Positions of the two exposed steel edges in the 1600-unit viaduct.
  const piers=Array.from(rail.querySelectorAll('.pier-light'),(light,i)=>({
    light, edge:(i===0 ? 94 : 1343)/1600, brightness:0
  }));
  tower.querySelectorAll('.office,#express').forEach(btn=>btn.onclick=()=>{
    btn.setAttribute('aria-pressed',String(btn.getAttribute('aria-pressed')!=='true'));
  });
  let switchedAt=-10000;
  document.addEventListener('tower-power',()=>{
    if(reduced.matches) return;
    switchedAt=performance.now();
    tower.querySelectorAll('.office,.housing').forEach((el,i)=>{
      setTimeout(()=>el.classList.add('powered'),160+i*250);
      setTimeout(()=>el.classList.remove('powered'),2350+i*250);
    });
  });
  const roof=find('#roof'), sky=find('#midnight'), cat=find('#rooftop-cat');
  const foreground=find('.foreground');
  if(!document.documentElement.classList.contains('lab-has-visited')){
    roof.classList.add('intro');
    roof.addEventListener('animationend',function finishIntro(event){
      if(event.target!==roof || event.animationName!=='dawn') return;
      roof.classList.remove('intro');
      roof.removeEventListener('animationend',finishIntro);
    });
    switchedAt=performance.now();
  }
  let crossing=-.18, lightning=between(90,180);
  const journey=8.8;
  const project=x=>.866025*x/(1-.520833*x);
  let trackCrop=0;
  // Constant speed along the line. The perspective plane projects both the
  // leading car and its beam. Use that projection for the cat's eyeline too.
  function placeTrain(still=false){
    const x=still ? -.40 : -1.16+1.91*clamp(crossing/journey);
    train.style.transform='translate3d('+(x*100)+'%,0,0)';
    const nose=x+1;
    const headlight=project(nose);
    // The train crosses the whole window. The cat sees it in roof coordinates.
    if(stage.scale) stage.trainX=(stage.trackLeft+stage.trackWidth*headlight-stage.x)/stage.scale;
    for(const pier of piers){
      const distance=pier.edge-headlight;
      const brightness=Math.round(80*ease(1-Math.abs(distance)/(distance>0 ? .17 : .045)));
      if(pier.brightness!==brightness){
        pier.brightness=brightness;
        pier.light.style.opacity=brightness/100;
      }
    }
    // Keep the moving button out of tab order until it clears the phone crop.
    const tab=still || (headlight>trackCrop+.06 && project(x)<.94-trackCrop) ? 0 : -1;
    if(train.tabIndex!==tab) train.tabIndex=tab;
    const occupied=!still && crossing>=0 && crossing<journey;
    if(occupied!==signal.hasAttribute('aria-disabled')){
      if(occupied) signal.setAttribute('aria-disabled','true');
      else signal.removeAttribute('aria-disabled');
    }
  }
  signal.onclick=()=>{
    if(crossing<0 && running){crossing=0;placeTrain();}
  };
  let previousOffset;
  function transit(dt){
    if(visible.has(rail)){
      if(!train.matches(':focus-visible')){
        crossing+=dt;
        if(crossing>=0) placeTrain();
        if(crossing>=journey) crossing=-between(12,21);
      }
      const offset=Math.round((clamp((nightTop+stage.track)/stage.vh)-.5)*1200)/100;
      if(offset!==previousOffset){
        farCity.style.transform='translate3d(0,'+offset+'%,0)';
        previousOffset=offset;
      }
    }
    if(visible.has(roof) && (lightning-=dt)<0){
      lightning=between(90,180);
      document.dispatchEvent(new Event('distant-flash'));
      roof.classList.add('flash');
      setTimeout(()=>roof.classList.remove('flash'),1600);
    }
  }

  // Rain is drawn only over the visible part of the building, under the live displays.
  const canvas=find('#rain'), ctx=canvas.getContext('2d');
  let drops=[];
  const stage={};
  const reflected=[...tower.querySelectorAll('#neon .circuit')];
  const neon=['#61faff','#ff6146','#ffe2b6'];
  // Reflections are projected from the signs onto the horizontal, wet parapet.
  // Keep the fragments in place. It is the light that moves through the water.
  const fragments=Array.from({length:84},(_,i)=>({
    channel:i%3, x:[1154,1372,1586][i%3]+between(-65,65)*Math.random(),
    depth:between(.019,.049), width:between(3,28), phase:between(0,Math.PI*2)
  }));
  const screens=[...tower.querySelectorAll('.display')].map(el=>({
    el,glass:el.querySelector('.glass-light'),warm:!!el.closest('#news,#opportunities')
  }));
  // Project a profile outside the glass, keeping the other names accessible.
  // In a short viewport, use the side of the current row with more space.
  const directory=find('#team .housing');
  const names=directory.querySelector('.lab-name-list');
  const projection=directory.querySelector('.lab-projection');
  const openings=find('#opportunities');
  const header=document.querySelector('.lab-header');
  let profile=null;
  function positionProfile(){
    if(!profile) return;
    const {bio,link}=profile;
    const board=directory.getBoundingClientRect();
    const list=names.getBoundingClientRect();
    const row=link.getBoundingClientRect();
    const top=Math.max(header.getBoundingClientRect().bottom,rail.getBoundingClientRect().top);
    const next=openings.getBoundingClientRect().top;
    const bottom=Math.min(innerHeight, next>board.top+1 ? next : tower.getBoundingClientRect().bottom);
    const height=projection.offsetHeight;
    // A keyboard-focused name can stay focused after scrolling past the board.
    if(row.bottom<=top || row.top>=bottom || height>bottom-top){
      bio.classList.remove('is-visible');
      return;
    }
    let y;
    if(board.top-height-12>=top){
      y=board.top-height-12;
    } else if(board.bottom+height+12<=bottom){
      y=board.bottom+12;
    } else if(list.top-height-6>=top){
      y=list.top-height-6;
    } else if(list.bottom+height+6<=bottom){
      y=list.bottom+6;
    } else {
      y=row.top-top>bottom-row.bottom ? row.top-height-6 : row.bottom+6;
    }
    const position=y>=row.bottom?'below':'above';
    if(projection.dataset.position!==position) projection.dataset.position=position;
    const offset=Math.round(Math.min(bottom-height,Math.max(top,y))-board.top)+'px';
    if(projection.style.top!==offset) projection.style.top=offset;
    bio.classList.add('is-visible');
  }
  function showProfile(link){
    if(profile?.link===link) return;
    if(profile) profile.bio.classList.remove('is-visible');
    profile=null;
    if(!link) return;
    find('#team').classList.add('ready');
    const bio=document.getElementById(link.getAttribute('aria-describedby'));
    profile={link,bio};
    positionProfile();
  }
  for(const link of names.querySelectorAll('a')){
    link.addEventListener('pointerenter',e=>{
      if(e.pointerType!=='touch') showProfile(link);
    });
    link.addEventListener('pointerleave',()=>{
      if(profile?.link===link) showProfile(names.querySelector('a:focus-visible'));
    });
    link.addEventListener('focus',()=>{if(link.matches(':focus-visible')) showProfile(link);});
    link.addEventListener('blur',()=>{if(profile?.link===link) showProfile(null);});
  }
  document.addEventListener('keydown',e=>{if(e.key==='Escape') showProfile(null);});
  addEventListener('resize',positionProfile);
  addEventListener('scroll',positionProfile,{passive:true});

  // A warm reflection below the active News item catches on the wet ledge.
  const news=find('#news .entries');
  const lightPool={x:0,target:0,power:0,active:false};
  news.addEventListener('pointermove',event=>{
    if(reduced.matches || event.pointerType==='touch') return;
    lightPool.target=event.clientX;
    if(lightPool.power<.02) lightPool.x=event.clientX;
    lightPool.active=true;
  });
  news.addEventListener('pointerleave',()=>{lightPool.active=false;});

  // Only move the two highlights under the pointer. Updating inherited
  // variables on the display would invalidate every link and every glyph.
  let reflectionPoint=null;
  for(const screen of screens){
    screen.el.addEventListener('pointermove',event=>{
      if(!running || event.pointerType==='touch') return;
      reflectionPoint={screen,event};
    },{passive:true});
  }
  function reflect({screen,event}){
    const {left,right,top,bottom,rows,glass}=screen;
    const x=(event.clientX-left)/(right-left),y=(event.clientY-nightTop-top)/(bottom-top);
    glass.style.transform='translate3d('+((x-.5)*86)+'%,'+((y-.5)*74)+'%,0)';
    const entry=event.target.closest('.entries > *');
    if(entry) entry.style.setProperty('--glint-x',150*clamp(((event.clientX-rows.left)/rows.width-.2)/.6)+'%');
  }
  function measureLights(){
    const bounds=tower.getBoundingClientRect();
    const roofBox=roof.getBoundingClientRect();
    const trackBox=track.getBoundingClientRect();
    const skyBox=sky.getBoundingClientRect();
    const catBox=foreground.getBoundingClientRect();
    trackCrop=.5*(1-bounds.width/trackBox.width);
    nightHeight=bounds.height;
    nightTop=bounds.top;
    Object.assign(stage,{
      origin:bounds.top+window.scrollY,width:roofBox.width,
      track:rail.getBoundingClientRect().top-bounds.top,
      trackLeft:trackBox.left,trackWidth:trackBox.width,
      x:skyBox.left,y:skyBox.top-bounds.top,scale:skyBox.width/1728,
      catTop:catBox.top-bounds.top,header:header.offsetHeight,
      ledge:roofBox.bottom-bounds.top,
      cat:cat.getScreenCTM()?.inverse(),measuredAt:bounds.top
    });
    for(const light of screens){
      const box=light.el.getBoundingClientRect();
      light.rows=light.el.querySelector('.entries').getBoundingClientRect();
      Object.assign(light,{left:box.left,right:box.right,top:box.top-bounds.top,bottom:box.bottom-bounds.top});
    }
  }
  const lightObserver=new ResizeObserver(measureLights);
  [tower,sky,roof,foreground,header].forEach(el=>lightObserver.observe(el));
  function resize(){
    if(!running) return;
    stage.vw=innerWidth;
    stage.vh=innerHeight;
    // Cap the rain buffer independently of the sharp SVG and live text.
    const scale=Math.min(1,Math.sqrt((economical?430000:780000)/(innerWidth*innerHeight)));
    const width=Math.round(innerWidth*scale),height=Math.round(innerHeight*scale);
    // A phone's collapsing address bar can send a resize on every scroll frame.
    if(!canvas.width || !canvas.height || Math.abs(canvas.width-width)>48 || Math.abs(canvas.height-height)>96){
      canvas.width=width;
      canvas.height=height;
    }
    ctx.setTransform(canvas.width/innerWidth,0,0,canvas.height/innerHeight,0,0);
    const count=Math.ceil(Math.min(economical?120:240,innerWidth*.19));
    if(drops.length!==count) drops=Array.from({length:count},()=>({
      x:Math.random(),y:Math.random(),z:between(.25,1)
    }));
    measureLights();
  }
  function parapet(now,ledge,dt,lean){
    // Match the staggered ignition of the three channels on the wall.
    const pulse=[0,170,360].map((delay,i)=>{
      const ms=now-switchedAt-delay;
      return Math.max(ease(ms/420)*ease((2200-ms)/1200),reflected[i].classList.contains('lit') ? .75 : 0);
    });
    ctx.globalCompositeOperation='lighter';
    lightPool.power+=((lightPool.active?1:0)-lightPool.power)*(1-Math.exp(-6*dt));
    lightPool.x+=(lightPool.target-lightPool.x)*(1-Math.exp(-12*dt));
    if(lightPool.power>.01){
      ctx.save();
      ctx.translate(lightPool.x,ledge-stage.width*.032);
      ctx.scale(stage.width*.075,stage.width*.014);
      const gold=ctx.createRadialGradient(0,0,0,0,0,1);
      gold.addColorStop(0,'#ffc470');
      gold.addColorStop(1,'#ff8a1400');
      ctx.fillStyle=gold;
      ctx.globalAlpha=.28*lightPool.power;
      ctx.fillRect(-1,-1,2,2);
      for(let i=0;i<16;i++){
        ctx.globalAlpha=lightPool.power*(.12+.11*Math.sin(now*.004+i*2));
        ctx.fillRect(.27*Math.sin(i*28+now*.0015)-.18,i*.095-.8,.39,.046);
      }
      ctx.restore();
    }
    for(let i=0;i<fragments.length;i+=lean?2:1){
      const f=fragments[i];
      const k=Math.sin(f.phase+now*.003+f.depth*50);
      const x=stage.x+(f.x+k*3)*stage.scale;
      const y=ledge-f.depth*stage.width;
      ctx.fillStyle=neon[f.channel];
      ctx.globalAlpha=(.68+.32*k)*(.12+.22*pulse[f.channel]);
      ctx.fillRect(x,y,f.width*stage.scale,Math.max(.7,stage.scale));
    }
    ctx.globalCompositeOperation='source-over';
  }
  function ripples(now,edge,count){
    const radius=Math.min(11,stage.width*.014);
    for(let i=0;i<count;i++){
      // Each impact expands and fades once, then moves to a new location.
      const cycle=now*(.0008+.0006*(i*.57%1))+i*.37;
      const q=cycle%1, seed=i+Math.floor(cycle)*.71;
      const x=(seed*.618%1)*stage.vw;
      const y=edge-(.02+.024*(seed*.31%1))*stage.width;
      const u=(x-stage.x)/stage.scale;
      ctx.strokeStyle=u<0 || u>1728?'#6ab0dc':u<932?'#ffce83':neon[u<1201?0:u<1474?1:2];
      ctx.globalAlpha=.42*(1-q)*(1-q);
      ctx.beginPath();
      ctx.ellipse(x,y,q*radius,q*radius*.145,0,0,Math.PI*2);
      ctx.stroke();
    }
  }
  // Bucket drops by reflected light and opacity. One path per bucket avoids
  // a stroke and a canvas state change for every individual raindrop.
  const rainColors=['#91c8e8','#ffc676',...neon];
  const strokes=Array.from({length:rainColors.length*6},()=>[]);
  function weather(now,dt,lean){
    const w=stage.vw,h=stage.vh;
    ctx.clearRect(0,0,w,h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0,nightTop,w,nightHeight);
    ctx.clip();
    const gust=Math.sin(now*.00037),wind=.16+.045*gust;
    const count=Math.round(drops.length*density);
    for(let i=0;i<count;i++){
      const drop=drops[i];
      const y=(drop.y*h+now*drop.z*.73)%(h+35);
      const x=(drop.x*w-y*.18+gust*9+w)%w;
      const relative=y-nightTop;
      let color=0;
      for(const s of screens){
        if(x>s.left-55 && x<s.right+55 && relative>s.top-45 && relative<s.bottom+42){
          color=s.warm?1:2;
          break;
        }
      }
      // Sample the sloping light field in the SVG's own coordinates. Its
      // origin is off screen on phones where the camera crops the skyline.
      const u=(x-stage.x)/stage.scale;
      const v=(relative-stage.y)/stage.scale;
      const spill=u>932 && u<1728 ? clamp(1-Math.abs(v-417+.255*(u-932))/119) : 0;
      const alpha=(color ? .28 : .16+.27*spill)*drop.z;
      if(!color && spill) color=u<1201?2:u<1474?3:4;
      strokes[color*6+Math.floor(alpha*13)].push(x,y,drop.z*19);
    }
    for(let i=0;i<strokes.length;i++){
      const lines=strokes[i];
      if(!lines.length) continue;
      ctx.strokeStyle=rainColors[Math.floor(i/6)];
      ctx.globalAlpha=(i%6+.5)/13;
      ctx.beginPath();
      for(let j=0;j<lines.length;j+=3){
        ctx.moveTo(lines[j],lines[j+1]);
        ctx.lineTo(lines[j]+lines[j+2]*wind,lines[j+1]-lines[j+2]);
      }
      ctx.stroke();
      lines.length=0;
    }
    const ledge=nightTop+stage.ledge;
    if(ledge>0 && ledge<h+stage.width*.05){
      parapet(now,ledge,dt,lean);
      ripples(now,ledge,lean?12:35);
    }
    ctx.restore();
  }
  // A single display clock keeps the cat, aircraft, rain and train in phase.
  // Shed decorative work after repeated misses, then restore it gradually.
  let frame,last,running=false,inView=true,pressure=0,density=1;
  function loop(now){
    const elapsed=now-last;
    const dt=Math.max(0,Math.min(.12,elapsed/1000));
    last=now;
    pressure=Math.max(0,Math.min(1,pressure+(elapsed>23 ? .18 : -dt*.35)));
    const scrolling=now-lastScroll<130;
    const lean=economical||pressure>.5||scrolling;
    density+=((1-.55*pressure)-density)*Math.min(1,dt*4);
    if(reflectionPoint){
      reflect(reflectionPoint);
      reflectionPoint=null;
    }
    transit(dt);
    if(visible.has(roof) && nightTop+stage.ledge>stage.header){
      roof.dispatchEvent(new CustomEvent('tower-frame',{detail:{dt,stage,nightTop,lean,scrolling}}));
    }
    weather(now,dt,lean);
    frame=requestAnimationFrame(loop);
  }
  function sync(){
    cancelAnimationFrame(frame);
    running=inView&&!document.hidden&&!reduced.matches;
    tower.classList.toggle('resting',!running);
    if(running){
      resize();
      placeTrain();
      last=performance.now();
      frame=requestAnimationFrame(loop);
    }else{
      reflectionPoint=null;
      roof.dispatchEvent(new Event('tower-leave'));
      canvas.width=canvas.height=0;
      drops=[];
      if(reduced.matches){
        placeTrain(true);
        previousOffset=undefined;
        farCity.style.transform='';
      }
    }
  }
  new IntersectionObserver(([entry])=>{
    if(inView===entry.isIntersecting) return;
    inView=entry.isIntersecting;
    sync();
  }).observe(tower);
  addEventListener('resize',resize);
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  sync();
})();
