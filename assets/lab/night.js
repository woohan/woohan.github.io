(() => {
  const svg = document.getElementById('midnight');
  if (!svg) return;
  const $ = id => document.getElementById(id);
  const roof=$('roof');
  const all = selector => [...roof.querySelectorAll(selector)];
  const {sin, cos, PI, min, max, exp, hypot} = Math;
  const clamp = x => max(0,min(1,x));
  const ease = x => (1-cos(PI*clamp(x)))/2;
  const pulse = x => sin(PI*clamp(x));
  const random = (a,b) => a + Math.random()*(b-a);
  const attr = (el,key,value) => {
    if(el.getAttribute(key)!==String(value)) el.setAttribute(key,value);
  };
  const round = n => Math.round(n*100)/100;
  const move = (el,value) => attr(el,'transform',value);
  const pos = (x,y) => 'translate('+round(x)+' '+round(y)+')';
  const opacity = (el,v) => attr(el,'opacity',round(clamp(v)));
  const path = (el,d) => attr(el,'d',d);
  const layers=all('[data-depth]'),clouds=all('.cloud'),fog=all('.fog'),fans=all('.fan');
  const bulbs=all('.beacon'),panes=all('.pane'),lights=all('.light');
  const steam=all('#steam use'),props=all('.prop'),eyes=all('.gaze'),lids=all('.lids'),pupils=all('.pupil');
  document.addEventListener('distant-flash',()=>{alert=1;events.twitch.start=t;});
  const sign=$('neon');
  const circuits=all('#neon .circuit');
  const glint=$('sign-glint');
  const red=sign.querySelector('.red');
  const highlights=all('.neon-rim');
  let t=0, idle=0, alert=0, play=100, power=100, wake=100;
  let px=0,py=0,camX=0,camY=0,headX=0,headY=0,ear=0,lookX=0,lookY=0,near=0;
  let cursor=null, sleeping=0, turn=0;
  const moonX=220;
  const phone=matchMedia('(max-width: 760px)');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let paused=reduced.matches;
  let cleared=-10,dodge=-10,pose=0;
  const moonHalo=$('moon').firstElementChild;
  const rotors=fans.map((el,i)=>({
    el,control:el.parentNode.querySelector('.fan-control'),angle:i*15,rpm:6+i*2,boost:-10
  }));

  const intro=!reduced.matches&&!document.documentElement.classList.contains('lab-has-visited');
  const started=performance.now();
  const events={};
  function schedule(name,first,low,high){
    events[name]={start:first-1000,next:first,low,high};
  }
  schedule('blink',3,3,8);
  schedule('twitch',2,3,8);
  schedule('flick',4,4,8);
  schedule('flight',0,13,23);
  schedule('vent',1,11,24);
  schedule('dip',13,31,55);
  schedule('pass',61,62,116);
  schedule('wave',86,64,115);
  schedule('stretch',18,32,55);
  schedule('wash',8,21,31);
  schedule('glance',10,11,21);
  let double=false,side=1,landing=false,direction=1;
  function tick(){
    for(const [key,event] of Object.entries(events)){
      if(t<event.next) continue;
      event.start=t;
      event.next=t+random(event.low,event.high);
      if(key==='blink') double=Math.random()<.24;
      if(key==='twitch') side*=-1;
      if(key==='flight'){landing=!landing; direction=landing?1:-1;}

      if(key==='wave' && power>4) energize();
    }
  }
  const age=name=>t-events[name].start;
  function city(){
    layers.forEach(el=>move(el,pos(-camX*el.dataset.depth,-camY*el.dataset.depth*.48)));
    opacity(moonHalo,paused && cleared===t ? 1 : pulse((t-cleared)/4));
    clouds.forEach((el,i)=>{
      const x=220*pulse((t-cleared)/4)+(t*(4+i*2)+[850,1160,600][i])%2420-740;
      move(el,pos(x,123+i*55+sin(.16*t+i)*8)+' scale('+(1.1-i*.12)+' '+(.5+i*.31)+')');
    });
    fog.forEach((el,i)=>{
      const y=345, shift=sin(t*.086+i)*85;
      let d='M-200 '+y;
      for(let j=0;j<6;j++){
        const v=sin(t*.24+i+j*1.7)*14;
        d+=' q85 '+(v-30)+' 186 '+v+' t130 '+(-v);
      }
      path(el,d+'l-360 12 -150 -5 -131 9 -450 -6 -600 12Z');
      move(el,pos(shift,9*sin(t*.19+i)));
    });
    move($('radar'),'rotate('+(-4+18*sin(t*.43))+') scale('+(1-.75*ease(sin(t*.35)))+' 1)');
    bulbs.forEach((el,i)=>opacity(el,.24+.76*ease(sin(t*(2+i*.08)+i*2))));
    lights.forEach((el,i)=>opacity(el,.23+.75*ease(.6+sin(t*.28+i*2))));
    steam.forEach((el,i)=>{
      const v=clamp((age('vent')-i*.6)/5);
      opacity(el,.26*pulse(v));
      if(v===1 || v===0) return;
      move(el,pos(1678-v*180,767-v*108)+' scale('+(v*.55+.04)+' '+(.2+v)+')');
    });
    red.classList.toggle('under-voltage', !paused && age('dip')<.19);
    if(power<2.7) sign.classList.add('activated');
    sign.classList.toggle('energized',power<2.7);

    panes.forEach((el,i)=>{
      const n=power-i*.14;
      const a=power<3?.17+.83*ease(n*5):.24+.62*ease(.52+sin(t*.23+i*7.8));
      const value=power>=3&&power<4?1+(a-1)*ease(power-3):a;
      opacity(el,value*.23);
    });
  }
  function aircraft(dt,stage){
    // Leave and re-enter beyond the *visible* skyline on wide displays.
    const west=stage ? max(0,stage.x/stage.scale) : 0;
    const pass=age('pass')/12;
    $('airliner').style.display=pass>1?'none':'';
    if(pass<1) move($('airliner'),pos(moonX+740-pass*max(1700,1060+west),155+pass*43)+' scale(-.82 .82)');
    for(const rotor of rotors){
      const u=t-rotor.boost;
      const accelerated=ease(u/.53)*(1-ease((u-1.4)/2.5));
      rotor.angle=(rotor.angle+dt*6*(rotor.rpm+accelerated*41))%360;
      move(rotor.el,'rotate('+round(rotor.angle)+')');
      if(!paused && u<4) rotor.control.style.strokeOpacity=accelerated;
    }
    const f=clamp(age('flight')/11);
    $('drone').style.display=f>=1?'none':'';
    if(f>=1) return {watch:false};
    // Brake briefly to survey the roof. Keep the rotors turning while hovering.
    const k=.55*ease(f/.46)+.45*ease((f-.54)/.46);
    const x=917-(1020+west)*(direction===1?1-k:k);
    const y=221-83*pulse((t-dodge)/1.7)-68*sin(PI*k)+10*sin(t*2.1)+(landing?65*ease((f-.73)/.26):0);
    opacity($('drone'),clamp((917-x)/97));
    move($('drone'),pos(x,y)+' rotate('+(direction*(7*sin(PI*k*2)+2*sin(t*1.6)))+') scale(.75)');
    props.forEach((el,i)=>move(el,pos(i?34:-34,0)+' scale('+(.55+.45*sin(t*44+i))+' 1) '+pos(i?-34:34,0)));
    return {x,y,watch:f<1&&x>260&&x<940};
  }
  // Time, wrist (x,y), wrist rotation, shoulder (x,y), head tilt.
  // The swat lands on the wet parapet. Washing brings the wrist in front of the cheek.
  const rest=[5,178,0,0,0,0];
  const swat=[
    [0,...rest],[.23,5,178,0,5,6,-9],[.46,-19,122,-36,2,9,-12],
    [.64,-58,107,-17,-15,4,-8],[.79,-93,177,3,-37,25,-3],
    [.89,-93,178,0,-40,28,-1],[1.1,-79,148,-22,-29,16,5],
    [1.46,-41,138,-35,-14,6,11],[1.82,3,178,0,-4,3,4],[2.18,...rest]
  ];
  const wash=[
    [0,...rest],[.25,5,178,0,5,4,-4],[.61,-32,99,-46,4,0,-7],
    [.9,-6,56,29,1,10,-5],[1.14,-8,61,25,0,5,-4],
    [1.36,-6,56,29,1,10,-5],[1.6,-12,64,19,0,4,-5],
    [1.95,-38,3,62,-3,13,-16],[2.38,-44,64,24,-6,9,-7],
    [2.65,-33,19,55,-4,12,-12],[3.02,-37,81,12,0,5,-5],
    [3.43,5,178,0,2,2,3],[3.8,...rest]
  ];
  // Shoulder advances while the hindquarters stay seated. Paws slide
  // to full extension before the weight settles; the head comes up first.
  const reach=[
    [0,...rest],[.5,5,178,0,4,-6,-6],[1.1,-46,166,-8,-15,14,3],
    [1.66,-98,178,0,-44,54,9],[2.28,-101,178,0,-45,59,7],
    [2.87,-91,178,0,-32,35,0],[3.38,-29,157,-14,-6,1,-8],
    [3.85,5,178,0,2,-4,2],[4.22,...rest]
  ];
  // Follow the insect first. Transfer weight to the rear paw, then reach
  // up just as it darts away. The wrist lands after the shoulder settles.
  const catchMoth=[
    [0,...rest],[.6,5,178,0,3,-2,6],[1.14,5,178,0,-2,4,-10],
    [1.55,-18,139,-23,2,5,-13],[1.88,-33,93,-38,-7,-2,-7],
    [2.08,-69,45,-48,-16,-8,1],[2.24,-74,60,-31,-17,-6,5],
    [2.65,-41,100,-44,-5,1,10],[3.09,4,178,0,2,5,4],[3.65,...rest]
  ];
  const yawn=[
    [0,...rest],[.37,5,178,0,1,5,1],[.85,5,178,0,3,-5,5],
    [1.31,5,178,0,3,-7,7],[1.67,5,178,0,0,3,-2],[2.08,...rest]
  ];
  const actions=[swat,swat,wash,reach,catchMoth,yawn];
  const gestures=[4,1,2,5,3];
  const moth=$('moth'),wings=all('#moth .wing'),mouth=roof.querySelector('.yawn');
  const flight=[
    [0,200,-49],[.57,83,-92],[1.04,-29,-104],[1.55,-88,-30],
    [1.85,-85,28],[2.02,-80,38],[2.28,-111,-22],[2.68,-57,-97],
    [3.08,82,-91],[3.55,200,-118]
  ];
  function flutter(){
    // Interpolate the flight path through its waypoints with continuous tangents.
    const i=flight.findIndex(k=>k[0]>play)-1;
    if(i<0){opacity(moth,0);return null;}
    const a=flight[max(0,i-1)],b=flight[i],c=flight[i+1],d=flight[min(i+2,flight.length-1)];
    const interval=c[0]-b[0],u=(play-b[0])/interval;
    const at=j=>b[j]+u*u*(3-2*u)*(c[j]-b[j])+
      interval*u*(1-u)*((1-u)*(c[j]-a[j])/(c[0]-a[0])-u*(d[j]-b[j])/(d[0]-b[0]));
    const x=at(1),y=at(2)+4*sin(play*13);
    const beat=sin(play*39);
    move(moth,pos(x,y)+' rotate('+round(24*sin(play*3.2)-9*beat)+')');
    wings.forEach((wing,j)=>move(wing,'scale('+round((j?1:-1)*(.59+.4*beat))+' 1)'));
    opacity(moth,ease(play/.3)*ease((3.55-play)/.52));
    return {x,y};
  }
  const duration=()=>actions[pose].at(-1)[0];
  function sample(track){
    const i=track.findIndex(key=>key[0]>play);
    if(i<1) return rest;
    const a=track[i-1], b=track[i];
    const u=ease((play-a[0])/(b[0]-a[0]));
    return rest.map((_,j)=>a[j+1]+(b[j+1]-a[j+1])*u);
  }
  const drops=all('#splash circle');
  function splash(age){
    const q=clamp(age/.56);
    opacity($('splash'),age<0?0:1-q);
    if(age<0||q===1) return;
    move($('splash'),pos(-103,191));
    attr($('ring'),'rx',8+68*q);
    attr($('ring'),'ry',1+7*q);
    drops.forEach((drop,i)=>{
      const h=19+8*(i%3);
      move(drop,pos((i%2?-1:1)*(14+9*i)*q,-4*h*q*(1-q)));
    });
  }
  let lastClick=0,queued=false,pet=-10;
  function gesture(){
    opacity(moth,0);
    pose=gestures[lastClick++%gestures.length];
    play=0;queued=false;alert=1;
  }
  function cat(dt,drone,trainX){
    const follow=(a,b,speed)=>a+(b-a)*(1-exp(-speed*dt));
    const railway=trainX>80&&trainX<703;
    if(queued && play>=duration()) gesture();
    if(idle>5 && idle<28 && play>duration()+1){
      if(age('wash')<.1){pose=2;play=0;}
      else if(age('stretch')<.1){pose=3;play=0;}
      else if(idle>25 && idle<25.25){pose=5;play=0;}
    }
    const washing=pose===2;
    const insect=pose===4?flutter():null;
    const yawning=pose===5?ease((play-.32)/.62)*ease((1.72-play)/.45):0;
    const purr=play>duration()?pulse((t-pet)/1.25):0;
    move(mouth,'translate(0 24) scale(1 '+round(yawning)+')');
    const end=duration();
    const [wristX,wristY,roll,shift,dip,nod]=sample(actions[pose]);
    const lean=pose<4?ease(play/.32)*ease((end-play)/.5):0;
    const lick=washing?pulse((play-.76)/.32)+pulse((play-1.22)/.32):0;
    const scrub=washing?ease((play-.52)/.43)*ease((3.23-play)/.42):0;
    const curious=idle>3&&idle<28&&(railway||drone.watch||age('glance')<2);
    splash(pose===1?play-.79:-1);
    const stretch=pose===3?ease((play-.6)/1.26)*ease((3.75-play)/1.15):0;
    move($('support-leg'),'translate('+(-38*stretch)+' 0) skewX('+(11*stretch)+') translate('+(-34*stretch)+' 0)');
    sleeping=follow(sleeping,idle>28&&!curious&&play>end?1:0,wake<.18?.55:4);
    turn=follow(turn,idle>15&&idle<24&&!curious&&play>end?1:0,2.7);
    let dx=0,dy=0;
    if(cursor && idle<5){
      dx=cursor.x;
      dy=cursor.y;
    }
    if(curious||turn>.2){
      dx=drone.watch?drone.x-905:railway?trainX-905:age('glance')<2?500:-370;
      dy=drone.watch?drone.y-655:railway?30:-170;
    }
    // Briefly turn toward the sign as it lights up, then return to tracking.
    const orient=ease(power/.25)*ease((1.5-power)/.55);
    dx+=(440-dx)*orient;
    dy+=(-410-dy)*orient;
    // Reflected light arrives first. The eyes adjust a little later.
    const bounce=ease(power/.43)*ease((2.15-power)/1.14);
    if(power<2.3 || paused) highlights.forEach(el=>opacity(el,.82*bounce));
    const constrict=ease((power-.23)/.32)*ease((1.88-power)/.85);
    dx+=( (washing?-18:-103)-dx)*lean;
    dy+=( (washing?74:191)-dy)*lean;
    if(insect){
      const attention=ease(play/.18)*ease((3.55-play)/.48);
      dx+=(insect.x-dx)*attention;
      dy+=(insect.y-dy)*attention;
    }
    const distance=max(82,hypot(dx,dy));
    near=follow(near,cursor&&idle<15?clamp(1-distance/300):0,6);
    lookX=follow(lookX,dx/distance,17);
    lookY=follow(lookY,dy/distance,17);
    headX=follow(headX,lookX,4);
    headY=follow(headY,lookY,4);
    ear=follow(ear,headX,2.6);
    const breathing=sin(t*1.84)*1.35;
    const rise=round(breathing+dip+23*sleeping);
    // Anchor the hip to the ledge and let the spine follow the shoulder.
    path($('back'),'M'+(22+shift)+' '+(32+rise)+' C'+(93+shift*.6)+' '+(48+rise*.75)+
      ' 142 106 136 154Q134 190 109 193H6Q-3 180 16 175L'+(shift+6)+' '+(rise+82)+'Z');
    move($('chest'),pos(shift,rise));
    const tilt=-3+headX*5+near*7*(1-lean)+nod-7*sleeping+purr*11;
    move($('head'),pos(headX*10-turn*6+purr*4,headY*8+23*sleeping-4*alert+10*lick+4*scrub-6*purr-5*yawning)+' rotate('+round(tilt)+' 0 41)');
    move($('tongue'),pos(0,24)+' scale(1 '+lick+') '+pos(0,-24));
    const twitch=pulse(age('twitch')/.34)*13+8*pulse((t%9-5.6)/.42);
    const perk=alert*5+(drone.watch?4:0)+pulse(wake/.42)*10;
    move($('ear-left'),'rotate('+round(ear*6+perk-10*sleeping-(side<0?twitch:0))+' -44 -35)');
    move($('ear-right'),'rotate('+round(ear*6-perk+10*sleeping+(side>0?twitch:0))+' 43 -35)');
    // Solve the elbow from the moving shoulder and planted wrist.
    const sx=shift+10, sy=rise+85;
    const vx=wristX-sx, vy=wristY-sy, length=max(1,hypot(vx,vy));
    // The elbow moves behind the chest when the forearm points at the viewer.
    const bend=Math.sqrt(max(0,48*48-length*length/4))*ease((length-16)/43);
    const ex=(sx+wristX)/2+bend*vy/length*(1-.66*scrub);
    const ey=(sy+wristY)/2-bend*vx/length;
    const limb='M'+sx+' '+sy+' L'+(.35*sx+.65*ex)+' '+(.35*sy+.65*ey)+
      ' Q'+ex+' '+ey+' '+(.65*ex+.35*wristX)+' '+(.65*ey+.35*wristY)+' L'+wristX+' '+wristY;
    move($('paw'),pos(-shift,-rise));
    path($('foreleg'),limb);
    path($('foreleg-rim'),limb);
    move($('foreleg-rim'),pos(-9,-2));
    move($('wrist'),pos(wristX,wristY)+' rotate('+roll+')');
    move($('face'),pos(headX*7-turn*9,headY*4));
    eyes.forEach((eye,i)=>{
      const far=(i===1?1:-1)*headX < 0;
      move(eye.parentNode.parentNode,pos((i===1?1:-1)*27,1)+' scale('+(far?round(1-.17*Math.abs(headX)):1)+' 1) rotate('+(i===1?-8:8)+')');
    });
    const blink=age('blink');
    eyes.forEach((eye,i)=>{
      const b=blink-i*.028;
      const close=max(intro&&!paused?1-ease((performance.now()-started-800)/340):0,sleeping,pulse(b/.21),double?pulse((b-.32)/.2):0,scrub,pulse((play-end+.48)/.28),ease(yawning*2),ease(purr*1.34));
      // Eyelids slide over the iris; the pupil retains its shape.
      const q=(1-close)*(1-.62*stretch);
      const edge=3*close;
      const openness=12+near*3+alert*4;
      const top=round(edge-openness*q), bottom=round(edge+(openness-2)*q);
      path(lids[i],'M-16 0C-14 '+top+' 14 '+top+' 16 0C14 '+bottom+' -14 '+bottom+' -16 0Z');
      move(eye,pos(lookX*6,lookY*4));
      attr(pupils[i],'rx',round(5+near*3+alert*2-1.65*constrict));
    });
    // Successive joints inherit a delayed wave and a stronger flick near the tip.
    const flick=age('flick');
    // Forward kinematics keeps the curl continuous and preserves tail length.
    const joints=[[106,177]];
    let angle=.055;
    const bends=[0,-.19,-.33,.07,.42,.35,.16,-.25,-.32];
    for(const [j,bend] of bends.entries()){
      const [x,y]=joints[j];
      const swing=sin(t*1.22-j*.38);
      const release=washing?0:pulse((play-.14-j*.056)/1.38);
      angle+=bend+.042*swing-.14*pulse((flick-j*.058)/.85)
        -.11*release-.05*scrub-.062*stretch-.37*sleeping;
      // Curl the tip back into the frame on narrow screens.
      if(phone.matches) angle-=.35*(1-sleeping);
      const length=24-j*1.16;
      joints.push([x+length*cos(angle),min(181,y+length*sin(angle))]);
    }
    // Midpoints join the quadratic segments with a continuous tangent.
    let d='M116 180';
    for(let j=1;j<joints.length-1;j++){
      const [x,y]=joints[j], [u,v]=joints[j+1];
      d+=' Q'+x+' '+y+' '+(x+u)/2+' '+(y+v)/2;
    }
    d+=' L'+joints.at(-1).join(' ');
    path($('tail'),d);
    path($('tail-edge'),d);
    path($('tail-shade'),d);
  }
  let cityTime=-1,pendingPoint=null;
  const haze=$('haze'),district=$('district'),farLights=$('far-lights');
  // The skyline moves behind a fixed cutout in the roof. Project its lights
  // and the clickable moon with the same crop, including 2% of overscan.
  let lastX,lastY;
  function skyline(stage,nightTop){
    const travel=stage && !paused ? clamp((stage.header-nightTop)/(stage.scale*530)) : 0;
    const x=round(-12-(paused?0:max(-1,min(1,camX))*8));
    const y=round(-8.2-(paused?0:camY*4)+travel*61);
    if(lastX===x && lastY===y) return;
    lastX=x;lastY=y;
    district.style.transform='translate3d('+x/12+'%,'+y/8.2+'%,0) scale(1.02)';
    move(farLights,pos(x,y)+' scale(1.02)');
  }
  function render({dt=0,stage,nightTop=0,lean=false,scrolling=false}={}){
    if(pendingPoint && stage){point(pendingPoint,stage,nightTop);pendingPoint=null;}
    t+=dt; idle+=dt; play+=dt; power+=dt; wake+=dt;
    alert*=exp(-dt*2.8);
    camX+=(px-camX)*(1-exp(-dt*3.4));
    camY+=(py-camY)*(1-exp(-dt*3.4));
    tick();
    // Slow haze and distant windows don't need a new path on every frame.
    skyline(stage,nightTop);
    move(haze,pos(0,paused ? 0 : max(-34,nightTop*.054)));
    if(!dt || (!scrolling && t-cityTime>=(lean ? .15 : .075)) || power<.12){
      city();
      cityTime=t;
    }
    // On a short screen the cat and the aircraft may never be visible together.
    const skyVisible=!stage || nightTop+stage.y+300*stage.scale>stage.header;
    const drone=skyVisible ? aircraft(dt,stage) : {watch:false};
    if(!stage || nightTop+stage.catTop<stage.vh) cat(dt,drone,stage?.trainX || 0);
  }
  function active(){
    if(idle>15) wake=0;
    idle=0;
  }
  let lit=null;
  function illuminate(circuit){
    if(lit===circuit) return;
    lit?.classList.remove('lit');
    lit=circuit;
    lit?.classList.add('lit');
  }
  function point(event,stage,nightTop){
    if(paused) return;
    const x=(event.clientX-stage.x)/(1728*stage.scale);
    const y=(event.clientY-nightTop-stage.y)/(910*stage.scale);
    px=x*2-1;py=y*2-1;
    if(hypot(event.movementX,event.movementY)>24) alert=1;
    if(stage.cat) cursor=new DOMPoint(event.clientX,event.clientY+stage.measuredAt-nightTop).matrixTransform(stage.cat);
    if(sign.contains(event.target)){
      const u=x*1728;
      attr(glint,'gradientTransform',pos(u,y*910));
      illuminate(circuits[u<1201?0:u<1474?1:2]);
    }
    if($('head').contains(event.target) && t-pet>2.2 && play>=duration()) pet=t;
  }
  function queuePoint(event){
    if(paused || roof.classList.contains('out')) return;
    pendingPoint=event;active();
  }
  sign.addEventListener('pointerleave',()=>illuminate(null));
  roof.addEventListener('pointermove',queuePoint,{passive:true});
  roof.addEventListener('pointerdown',queuePoint,{passive:true});
  roof.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch'){pendingPoint=cursor=null;px=py=0;}});
  function action(el,fn){
    el.addEventListener('click',()=>{active();fn();if(paused){
      // Show a static response without starting motion.
      if(el===sign) power=sign.classList.contains('energized')?4:1.66;
      if(el===$('rooftop-cat')) play=.75;
      render();
    }});
    el.addEventListener('keydown',e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();el.dispatchEvent(new Event('click'));}
    });
  }
  action($('rooftop-cat'),()=>{
    events.twitch.start=t;
    events.flick.start=t;
    if(play<duration()&&!paused){queued=true;return;}
    gesture();
  });
  action($('moon'),()=>{cleared=t;});
  action($('drone'),()=>{dodge=t;alert=1;});
  rotors.forEach(rotor=>action(rotor.control,()=>{
    rotor.boost=t;
    if(paused){
      rotor.angle+=18;
      rotor.control.style.strokeOpacity=.7;
    }
  }));
  function energize(){
    if(power<2.7 && !paused) return;
    power=0;alert=1;events.twitch.start=t;
    document.dispatchEvent(new Event('tower-power'));
  }
  action(sign,energize);
  reduced.addEventListener('change',()=>{paused=reduced.matches;pendingPoint=null;render();});
  roof.addEventListener('tower-frame',event=>render(event.detail));
  roof.addEventListener('tower-leave',()=>{pendingPoint=cursor=null;px=py=0;illuminate(null);});
  move($('moon'),pos(moonX,125));
  render();
})();
