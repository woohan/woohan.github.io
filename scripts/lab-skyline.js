// Master for the skyline behind the roof and railway. Render once on a blank
// canvas, then export as WebP. This file is excluded from the Jekyll build.
// The first 1200 units of the roof are visible up to the parapet (y = 820).
// To regenerate, load this script in a blank browser page, call
// drawLabSkyline(document.body.appendChild(document.createElement("canvas")))
// and save the canvas as harbour.png. From assets/lab/previews run
// cwebp -m 6 -q 79 -resize 1200 0 harbour.png -o harbour.webp
// cwebp -m 6 -q 79 -resize 760 0 harbour.png -o harbour-small.webp
function drawLabSkyline(canvas, scale = 1.5) {
  const w = 1200, h = 820, ctx = canvas.getContext("2d");
  canvas.width = w * scale;
  canvas.height = h * scale;
  ctx.scale(scale,scale);
  let seed = 703;
  function rnd() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }
  const between = (a,b) => a + (b-a)*rnd();
  const limit = n => Math.min(1,Math.max(0,n));
  function box(x,y,width,height,color) {
    ctx.fillStyle = color;
    ctx.fillRect(x,y,width,height);
  }
  function line(x,y,u,v,color,width=1) {
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(u,v);
    ctx.stroke();
  }
  function poly(points,color) {
    ctx.fillStyle=color;
    ctx.beginPath();
    for (let i=0;i<points.length;i+=2) ctx.lineTo(points[i],points[i+1]);
    ctx.closePath();
    ctx.fill();
  }
  function glow(x,y,rx,ry,color) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(rx,ry);
    const grad=ctx.createRadialGradient(0,0,0,0,0,1);
    grad.addColorStop(0,color);
    grad.addColorStop(1,color.slice(0,7)+"00");
    box(-1,-1,2,2,grad);
    ctx.restore();
  }
  function wash(y1,y2,...colors) {
    const grad=ctx.createLinearGradient(0,y1,0,y2);
    colors.forEach((color,i)=>grad.addColorStop(i/(colors.length-1),color));
    return grad;
  }

  // Fine bands of cirrus, with a gap in the cloud bank over the harbour.
  const grid=Float32Array.from({length:65536},rnd);
  function noise(x,y){
    const a=Math.floor(x),b=Math.floor(y);
    const i=(a+b*257)&65535;
    x-=a;y-=b;
    x=x*x*(3-2*x); y=y*y*(3-2*y);
    return ((1-x)*grid[i]+x*grid[(i+1)&65535])*(1-y)+
           ((1-x)*grid[(i+257)&65535]+x*grid[(i+258)&65535])*y;
  }
  function vapor(x,y){
    let a=.52,t=0;
    for(let i=0;i<7;i++){
      t+=noise(x,y)*a;
      [x,y]=[1.76*x+.99*y,1.76*y-.99*x];
      a*=.5;
    }
    return t;
  }
  box(0,0,w,h,wash(0,680,'#041123','#326181','#254364'));
  const sky=ctx.createImageData(canvas.width,Math.round(495*scale));
  for(let j=0;j<sky.height;j++){
    for(let i=0;i<sky.width;i++){
      const x=i/scale,y=j/scale,k=(j*sky.width+i)*4;
      const d=Math.hypot(x-220,y-125);
      const column=noise(x/178,y/115);
      const cloud=vapor(x/213+6.2,(y+.14*x-56*column)/93);
      const storm=limit((cloud-.33)*3.8);
      const rim=Math.exp(-45*(cloud-.4)**2);
      const moon=Math.exp(-d/82);
      const cloudLight=(1-.65*storm+.36*rim);
      const depth=limit(y/428);
      const v=(.24+.92*depth**1.5)*cloudLight;
      const scatter=moon*(1.25+.44*rim-.68*storm);
      const opening=.53*Math.exp(-(((x-404)/346)**2+((y-388)/175)**2));
      const n=between(-1.8,1.8);
      sky.data[k]=1+18*v+64*scatter+opening*40+n;
      sky.data[k+1]=8+64*v+120*scatter+opening*58+n;
      sky.data[k+2]=18+102*v+134*scatter+opening*67+n;
      sky.data[k+3]=255;
    }
  }
  ctx.putImageData(sky,0,0);
  glow(220,125,84,84,'#7dbdf54d');
  glow(220,125,39,39,'#afebff40');
  ctx.beginPath();
  ctx.arc(220,125,26,0,2*Math.PI);
  ctx.fillStyle='#274c6966';ctx.fill();
  ctx.beginPath();
  ctx.arc(220,125,26,-1.25,2.53);
  ctx.bezierCurveTo(230,154,250,119,228,100);
  ctx.fillStyle='#e8faff';ctx.fill();
  glow(238,133,19,22,'#bbecff66');
  // Very thin, broken cloud edges cross the moon.
  for(let i=0;i<67;i++){
    const x=between(121,288);
    glow(x,146-.086*(x-211)+between(-2.5,2.5),between(12,62),between(1,3),'#33547131');
  }
  function lamp(x,y,red=false,r=1) {
    const color=red?'#fc5f43':'#ffc682';
    glow(x,y,14*r,13*r,color+'42');
    glow(x,y,5*r,5*r,color+'98');
    box(x-r,y-r*.7,2*r,1.4*r,red?'#ff8058':'#ffebbd');
  }

  // A tower has two visible faces. Floor lines converge at eye level on
  // both sides and upper setbacks pick up a thin strip of sky.
  const eye=455;
  function block(x,y,width,depth,split=.72,trim=false) {
    const corner=x+width*split;
    const side=x+width;
    const step=depth===0?3.3:depth===1?5.1:depth===2?7:10;
    const face=['#245172','#143656','#0b233a','#081729'][depth];
    const shadow=['#194261','#0f2a47','#091932','#040f1e'][depth];
    const light=depth<2?'#78bcd955':'#5595b068';
    const rise=(eye-y)/1200;
    const roofY=xx=>y+Math.abs(xx-corner)*rise*(xx>corner?1.42:.57);
    poly([x,h,x,roofY(x),corner,y,corner,h],face);
    poly([corner,h,corner,y,side,roofY(side),side,h],shadow);
    line(x,roofY(x),corner,y,light,.88);
    line(corner,y,side,roofY(side),light,.52);
    line(corner,y,corner,h,light,.48);
    for(let i=0;i<width/8;i++){
      const l=between(x+1,side-4);
      const a=roofY(l),b=between(1,step*.95);
      box(l,a-b,between(.8,5),b+1,shadow);
      if(rnd()>.88) line(l,a,l,a-between(8,19),shadow,.82);
    }
    const shift=between(.16,.58);
    const ww=step*between(.52,.94), sill=step*between(.16,.48);
    for(let top=y+step;top<Math.min(y+412,h);top+=step){
      const offset=(eye-top)/1200;
      const lineY=xx=>top+Math.abs(xx-corner)*offset*(xx>corner?1.42:.57);
      if(depth>0 && rnd()>.32){
        line(x,lineY(x),corner,top,'#01091368',step*.64);
        line(corner,top,side,lineY(side),'#01081688',step*.53);
      }
      const open=rnd();
      const bright=open>.93;
      const warm=rnd()>.54;
      const dot=warm?'#ffcd8c':'#a6e0f0';
      for(let xx=x+1;xx<side-2;){
        const half=xx>corner?.59:1;
        const n=ww*half,winY=lineY(xx);
        if(xx<corner&&xx+n>corner){xx=corner+1;continue;}
        const visible=bright||rnd()>shift+.37;
        ctx.globalAlpha=visible?between(.3,.99)*(depth===0?.58:1):between(.04,.17);
        if(open>.37 || rnd()>.87){
          box(xx,winY,n*.77,sill,visible?dot:'#5994bf');
          if(visible&&depth>=2)glow(xx,winY,n*2,4,dot+'3c');
        }
        ctx.globalAlpha=1;
        xx+=n;
      }
      if(depth>0 && rnd()>.91)line(x,lineY(x)+sill+1,corner,top+sill+1,'#5884a451',.65);
    }
    if(trim){
      for(let xx=x+4;xx<corner-1;xx+=ww*2.5){
        box(xx,roofY(xx),2,415,shadow);
        box(xx,roofY(xx),.56,411,light);
      }
      box(corner+3,roofY(corner+3),3,416,'#030c1b');
    }
  }
  for(let x=-15;x<1200;){
    const width=between(9,38);
    block(x,between(280,390)+Math.sin(x*.018)*19,width,0);
    x+=width*between(.6,1);
  }
  box(0,228,1200,450,wash(228,482,'#8acdea00','#87cae93f','#418abd9c'));
  for(let x=-24;x<1200;){
    const width=between(18,53);
    block(x,between(295,381)-Math.cos(x*.024)*23,width,1);
    x+=width*between(.6,.97);
  }

  // Distinct landmarks, with just a few aircraft warning lights.
  block(338,270,57,1,.3,true);
  block(315,302,53,1);
  block(555,221,55,1,.42,true);
  box(576,202,3,81,'#173d5e');
  line(577,202,577,166,'#214056',1.2);
  lamp(577,166,true,.85);
  block(877,172,58,1,.6,true);
  poly([882,179,882,165,914,143,930,152,930,181],'#16334b');
  line(882,165,914,143,'#6998ae',.9);
  line(914,143,914,184,'#5794af',.8);
  block(844,195,70,1,.8,true);
  block(939,233,45,1,.51);
  box(0,162,w,h,wash(162,565,'#509dc100','#84cee518','#4581acb9','#203c62'));
  glow(432,385,244,117,'#9bbec876');
  for(let x=-18;x<1200;){
    const width=between(32,74);
    block(x,between(320,430)+Math.sin(x*.02)*22,width,2,between(.28,.84));
    x+=width*between(.64,1.22);
  }
  block(45,236,96,2,.77,true);
  block(98,289,84,2,.52);
  block(215,322,45,2,.33);
  block(487,273,67,2,.8,true);
  box(492,258,57,18,'#112940');
  box(495,252,20,7,'#132e45');
  box(523,238,8,23,'#0e263d');
  line(527,238,527,214,'#0e263d',1.1);
  for(let k=0;k<4;k++)line(492,261+3*k,549,259+3*k,'#527790',.7);
  block(782,259,70,2,.32,true);
  block(908,316,114,2,.6,true);
  box(0,180,w,h,wash(180,550,'#72d3ff00','#45769c17','#36618ecb'));
  glow(919,290,135,131,'#2962a253');
  // The relay tower. A service shaft connects two offset high rises.
  block(649,148,64,2,.68,true);
  block(687,179,61,2,.53,true);
  block(635,237,63,2,.82);
  poly([642,239,646,193,657,175,657,237],'#112239');
  line(642,237,646,193,'#628d9f',.9);
  box(684,147,7,251,'#091827');
  box(688,164,1.8,78,'#ff915f');
  glow(688,202,14,99,'#ff6a355d');
  for (let j=0;j<3;j++) {
    const y=183+34*j;
    poly([646,y+2,691,y,716,y+6,716,y+12,691,y+7,646,y+11],'#091625');
    line(646,y+2,691,y,'#3d728d',.8);
    line(650,y+8,673,y+6,'#db8947',1.6);
  }
  line(674,158,674,87,'#06182d',2);
  line(672,149,680,120,'#10293d',1);
  box(662,134,20,19,'#0d253d');
  line(668,133,668,115,'#17344a');
  line(671,114,678,114,'#17344a',2);
  lamp(674,87,true,1.65);
  lamp(719,172,true,.87);
  // Steel truss links across the two sides of the canal.
  for (const [x,y,u,v] of [[211,347,493,335],[515,299,660,302],[697,292,961,316],[13,454,920,475]]){
    const level=X=>y+(X-x)*(v-y)/(u-x);
    line(x,y,u,v,'#0b2036',8);
    for(let X=x+5;X<u;X+=6){
      line(X,level(X)-1,X+2,level(X)-1,rnd()>.73?'#ebb87f':'#34617b',1.45);
      if((X-x)%3===0)line(X,level(X)+4,X+6,level(X)+10,'#11253a');
    }
    line(x,y+10,u,v+10,'#0d2032',1.5);
  }
  box(0,277,w,h,wash(277,656,'#5287a700','#2a618496','#112642'));
  for(let x=-32;x<1200;){
    const width=between(43,112);
    block(x,between(395,587),width,3,between(.32,.84),true);
    x+=width*between(.6,1.09);
  }
  // Nearest rooftop and a cropped service core on the west side.
  block(-9,191,78,3,.55,true);
  block(8,284,84,3,.67,true);
  box(24,172,34,21,'#061425');
  box(34,155,14,22,'#0a1e34');
  line(39,155,39,100,'#041224',1.6);
  for(let i=0;i<7;i++)line(27,174+i*2,52,173+i*2,'#3d5d71',.55);
  box(42,196,5,321,'#061327');
  line(47,198,47,271,'#4b98a8',1.4);
  box(23,221,4,47,'#102a40');
  block(729,336,105,3,.26,true);
  block(835,394,70,3,.74);
  block(872,559,100,3,.54,true);
  box(0,318,w,h,wash(318,802,'#35649700','#27578242','#0c2539a3','#040f20ee'));
  glow(341,339,135,66,'#7397af41');
  glow(501,351,148,88,'#e7ab7c2b');
  glow(857,440,112,218,'#3884ba4f');
  // Break gradients into fine, non-moving film grain before compression.
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
  for(let i=0;i<pixels.data.length;i+=4){
    const n=(rnd()+rnd()-1)*7;
    for(let c=0;c<3;c++)pixels.data[i+c]+=n;
  }
  ctx.putImageData(pixels,0,0);
}
