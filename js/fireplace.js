/* Original illustrated game view. Coordinates use logical pixels, with DPR scaling. */
(function(){
'use strict';
const colors = [
  ['#ca6470','#91404e','#f7dc9b'],['#83b8a0','#407c68','#f2e5b1'],
  ['#d7a85b','#9d713a','#f7eed8'],['#8da6cc','#526d9f','#f5d6a3'],
  ['#b18dc0','#77578b','#f3dfad']
];
const lerp=(a,b,t)=>a+(b-a)*t;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function round(ctx,x,y,w,h,r) {
  r=Math.min(r,w/2,h/2); ctx.beginPath(); ctx.moveTo(x+r,y);
  ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();
}
function rect(ctx,x,y,w,h,r,fill,stroke=null,line=1) {
  round(ctx,x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke();}
}
function line(ctx,x1,y1,x2,y2,color,width=1) {
  ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}
function poly(ctx,pts,fill,stroke=null,width=1) {
  ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
  ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
}
function ellipse(ctx,x,y,rx,ry,fill) {ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();}
function gift(ctx,s,variant){
  const [base,edge,ribbon]=colors[variant%colors.length];const q=s/2;
  rect(ctx,-q,-q+4,s,s-3,5,edge);
  const g=ctx.createLinearGradient(-q,-q,q,q);g.addColorStop(0,base);g.addColorStop(1,edge);
  rect(ctx,-q+1,-q+3,s-2,s-7,5,g);
  rect(ctx,-q-1,-q+3,s+2,s*.24,3,base);
  rect(ctx,-s*.083,-q+3,s*.166,s-3,1,ribbon);
  rect(ctx,-q+1,-s*.055,s-2,s*.15,1,ribbon);
  line(ctx,-s*.064,-q+4,-s*.064,q-4,'#ffffff50',1.3);
  ctx.lineWidth=Math.max(2.2,s*.056);ctx.strokeStyle=ribbon;ctx.beginPath();
  ctx.moveTo(0,-q+4);ctx.bezierCurveTo(-s*.40,-q-s*.26,-s*.42,-q+s*.07,0,-q+4);
  ctx.bezierCurveTo(s*.40,-q-s*.26,s*.42,-q+s*.07,0,-q+4);ctx.stroke();
  ellipse(ctx,0,-q+3,s*.075,s*.06,ribbon);
  line(ctx,-q+5,-q+s*.27,q-5,-q+s*.27,'#00000019',1);
}
function coal(ctx,s,variant){
  const q=s/2;const t=(variant%3)*.025;
  const pts=[[-q*.88,-q*.22],[-q*.48,-q*.85],[q*.16,-q*(.94-t)],[q*.80,-q*.54],[q*.95,q*.11],[q*.50,q*.79],[-q*.24,q*.92],[-q*.87,q*.43]];
  poly(ctx,pts,'#3c3d44','#b7b5b3',Math.max(1.6,s*.025));
  poly(ctx,[pts[0],pts[1],pts[2],[q*.13,-q*.32],[-q*.32,q*.12]],'#666770');
  poly(ctx,[pts[2],pts[3],pts[4],[q*.37,q*.19],[q*.13,-q*.32]],'#50515a');
  poly(ctx,[[-q*.32,q*.12],[q*.13,-q*.32],[q*.37,q*.19],pts[5],pts[6]],'#2c2d33');
  poly(ctx,[pts[0],[-q*.32,q*.12],pts[6],pts[7]],'#464850');
  line(ctx,-q*.48,-q*.82,q*.16,-q*.92,'#a8a8ae',1.1);
}
function object(ctx,item,x,y,size,angle=0,opacity=1){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalAlpha=opacity;
  ctx.shadowColor='#0008';ctx.shadowBlur=7;ctx.shadowOffsetY=3;
  if(item.type==='gift')gift(ctx,size,item.variant);else coal(ctx,size,item.variant);
  ctx.restore();
}
function arch(ctx,x,y,w,h,leg=0) {
  const radius=Math.min(w*.24,88);
  ctx.beginPath();ctx.moveTo(x,y+h);ctx.lineTo(x,y+radius);
  ctx.quadraticCurveTo(x,y,x+radius,y);ctx.lineTo(x+w-radius,y);
  ctx.quadraticCurveTo(x+w,y,x+w,y+radius);ctx.lineTo(x+w,y+h);ctx.closePath();
}
class Fireplace {
  constructor(canvas) {
    this.canvas=canvas;this.ctx=canvas.getContext('2d');this.w=760;this.h=560;
    this.visualTime=0;this.piles={coal:[],gift:[]};this.flights=[];this.pulses=[];
    this.back=document.createElement('canvas'); this.bgKey='';
  }
  reset(){this.piles={coal:[],gift:[]};this.flights=[];this.pulses=[];this.visualTime=0;}
  resize(){
    const b=this.canvas.getBoundingClientRect(); if(!b.width||!b.height)return;
    const dpr=Math.min(window.devicePixelRatio||1,2.5);const w=Math.round(b.width*dpr),h=Math.round(b.height*dpr);
    if(w!==this.canvas.width||h!==this.canvas.height){this.canvas.width=w;this.canvas.height=h;this.bgKey='';}
    this.w=560*b.width/b.height; this.h=560;
  }
  layout(){
    const w=this.w, h=this.h;const size=clamp(w*.100,39,56);
    return {w,h,cx:w/2,top:98,bottom:465,size,coalX:w*.235,giftX:w*.765,floor:510};
  }
  itemPoint(item){const l=this.layout();return {x:l.cx,y:lerp(l.top,l.bottom,clamp(item.progress,0,1)),size:l.size};}
  event(ev){
    if(ev.kind!=='correct'&&ev.kind!=='mistake')return;
    this.flights.push({item:ev.item,from:clamp(ev.item.progress,0,1),side:ev.side,correct:ev.kind==='correct',reason:ev.reason,t:0});
  }
  tick(dt){
    this.visualTime+=dt;
    this.flights=this.flights.filter(f=>{
      f.t+=dt;
      if(f.t<.30)return true;
      if(f.correct){const p=this.piles[f.side];p.push(f.item);if(p.length>12)p.shift();}
      this.pulses.push({side:f.side,t:0,correct:f.correct});
      return false;
    });
    this.pulses=this.pulses.filter(p=>(p.t+=dt)<.36);
  }
  renderBackground(dark){
    const {w,h,cx,floor}=this.layout(), b=this.back, ctx=b.getContext('2d');
    b.width=this.canvas.width;b.height=this.canvas.height;ctx.setTransform(b.width/w,0,0,b.height/h,0,0);
    const wall=ctx.createLinearGradient(0,0,0,h);wall.addColorStop(0,dark?'#523d3e':'#b57f67');wall.addColorStop(1,dark?'#322c34':'#8f5f51');
    ctx.fillStyle=wall;ctx.fillRect(0,0,w,h);
    const mortar=dark?'#49383b':'#a36f5e';const bricks=dark?['#765355','#815c59','#6c4b50','#8d625c']:['#c28e77','#d09c81','#bd846e','#bc8a76'];
    let bw=Math.max(61,w/9),bh=40;
    for(let r=0;r<15;r++)for(let i=-1;i<Math.ceil(w/bw)+1;i++){
      const x=i*bw+(r%2?bw/2:0);
      rect(ctx,x+2,r*bh+2,bw-4,bh-4,3,bricks[((r*13+i*7)%4+4)%4],mortar,1);
      line(ctx,x+6,r*bh+5,x+bw-7,r*bh+5,dark?'#ffffff0b':'#ffffff1a',1);
    }
    // Tall chimney and roomy opening.
    const openX=w*.085, openW=w*.83, openY=67;
    arch(ctx,openX-10,openY-8,openW+20,445);ctx.fillStyle=dark?'#4a3738':'#825344';ctx.fill();
    arch(ctx,openX,openY,openW,437);
    const interior=ctx.createRadialGradient(cx,345,40,cx,345,Math.max(w*.52,320));
    interior.addColorStop(0,dark?'#302d35':'#3a353d');interior.addColorStop(1,'#17161c');ctx.fillStyle=interior;ctx.fill();
    ctx.save();arch(ctx,openX,openY,openW,437);ctx.clip();
    ctx.globalAlpha=.14;
    for(let y=105;y<490;y+=36){line(ctx,openX,y,openX+openW,y,'#c8aaa0',1);for(let x=openX+(y%72===33?32:0);x<openX+openW;x+=64)line(ctx,x,y,x,y+36,'#c8aaa0',1);}
    ctx.restore();
    // The central channel has subtle guides and a bottom sorting line.
    const channel=w*.16;
    rect(ctx,cx-channel/2,60,channel,432,12,'#16141a55');
    ctx.save();ctx.setLineDash([5,9]);line(ctx,cx,95,cx,463,'#f5dbbe20',1.3);
    line(ctx,cx-channel*.96,465,cx+channel*.96,465,'#e8bb8190',2);ctx.restore();
    // Hearth and two distinct empty trays.
    const hearth=ctx.createLinearGradient(0,490,0,h);hearth.addColorStop(0,dark?'#5c4547':'#966c59');hearth.addColorStop(1,dark?'#352e32':'#67433c');
    rect(ctx,0,494,w,66,0,hearth);
    const trayW=w*.30;
    for(const [x,type] of [[w*.235,'coal'],[w*.765,'gift']]){
      rect(ctx,x-trayW/2,455,trayW,57,8,type==='coal'?'#292b32':'#543c39',type==='coal'?'#73737a':'#b89375',2);
      line(ctx,x-trayW/2+7,502,x+trayW/2-7,502,type==='coal'?'#aaa9af50':'#e0bba250',2);
    }
    line(ctx,cx,480,cx,511,'#ab8371',3);
    // Solid wooden mantel with faceted trim; no real fire behind the sorting area.
    const mantel=ctx.createLinearGradient(0,24,0,64);mantel.addColorStop(0,dark?'#806456':'#d1a382');mantel.addColorStop(.45,dark?'#594640':'#a36f52');mantel.addColorStop(1,dark?'#3a2b2e':'#734c3d');
    rect(ctx,0,29,w,35,0,mantel);line(ctx,0,34,w,34,'#fff3d840',2);line(ctx,0,61,w,61,'#0006',3);
    rect(ctx,cx-w*.087,0,w*.174,40,3,'#201c23');
    rect(ctx,cx-w*.091,36,w*.182,7,2,dark?'#735c55':'#b28465');
    // String of warm, restrained bulbs along the mantle on either side.
    for(const side of [-1,1]){
      const start=cx+side*w*.13,end=cx+side*w*.46;
      ctx.beginPath();ctx.moveTo(start,40);ctx.quadraticCurveTo((start+end)/2,62,end,40);ctx.strokeStyle='#493f39';ctx.lineWidth=1.2;ctx.stroke();
      for(let i=0;i<7;i++){
        const t=i/6,x=lerp(start,end,t),y=40+4*t*(1-t)*12;
        ellipse(ctx,x,y+3,6,6,'#e8b96620');ellipse(ctx,x,y+3,2.7,3.6,i%3===0?'#d8dfb6':'#ffe2a0');
      }
    }
    // Narrow outer frame and subtle vignette.
    const vignette=ctx.createRadialGradient(cx,h*.46,Math.min(w,h)*.34,cx,h*.46,Math.max(w,h)*.83);
    vignette.addColorStop(0,'#0000');vignette.addColorStop(1,'#130b174f');
    ctx.fillStyle=vignette;ctx.fillRect(0,0,w,h);
  }
  draw(game,dark){
    this.resize();const ctx=this.ctx,l=this.layout(),{w,h,cx,top,bottom,size}=l;
    if(!this.canvas.width||!this.canvas.height)return;
    const key=[this.canvas.width,this.canvas.height,dark].join(':');
    if(key!==this.bgKey){this.renderBackground(dark);this.bgKey=key;}
    ctx.setTransform(this.canvas.width/w,0,0,this.canvas.height/h,0,0);
    ctx.drawImage(this.back,0,0,w,h);
    // Neatly pile the most recent gifts/coal. Counter always reflects total sorts.
    for(const type of ['coal','gift']){
      const stack=this.piles[type],baseX=type==='coal'?l.coalX:l.giftX;
      const psize=Math.min(w*.082,42),spacing=psize*.80;
      for(let i=0;i<stack.length;i++){
        const cols=3,row=Math.floor(i/cols),col=i%cols;
        const x=baseX+(col-1)*spacing+(row%2?psize*.10:0);
        const y=492-row*psize*.69-psize*.14;
        object(ctx,stack[i],x,y,psize,((stack[i].id%5)-2)*.045);
      }
      ctx.fillStyle='#f6e8d7';ctx.textAlign='center';ctx.font='700 18px system-ui,sans-serif';
      ctx.fillText((type==='coal'?'Coal':'Presents')+' · '+game.counts[type],baseX,538);
    }
    if(game.state==='ready'){
      object(ctx,{type:'coal',variant:1},cx,163,size,-.16,.64);
      object(ctx,{type:'gift',variant:0},cx,298,size,.10,.92);
    }
    // The earliest item is always the active one, indicated by a restrained halo.
    for(let i=game.items.length-1;i>=0;i--){
      const item=game.items[i],p=this.itemPoint(item);
      const alpha=i===0?1:.84;
      if(i===0){
        ctx.beginPath();ctx.arc(p.x,p.y,size*.73,0,Math.PI*2);ctx.strokeStyle='#f5cf91d0';ctx.lineWidth=2.3;ctx.stroke();
        ellipse(ctx,p.x,p.y+size*.60,size*.37,3.3,'#0004');
      }
      object(ctx,item,p.x,p.y,p.size,Math.sin(item.progress*4+item.id)*.095,alpha);
    }
    for(const f of this.flights){
      const t=clamp(f.t/.30,0,1),ease=1-Math.pow(1-t,2.5);
      const x=lerp(cx,f.side ? (f.side==='coal'?l.coalX:l.giftX):cx,ease);
      const y=lerp(lerp(top,bottom,f.from),488,ease)-Math.sin(t*Math.PI)*20;
      object(ctx,f.item,x,y,lerp(size,size*.65,t),t*(f.side==='coal'?-.8:.8),f.correct?1:1-t*.85);
    }
    for(const p of this.pulses){
      const x=p.side?(p.side==='coal'?l.coalX:l.giftX):cx;
      ctx.beginPath();ctx.ellipse(x,485,14+p.t*80,8+p.t*35,0,0,Math.PI*2);
      ctx.strokeStyle=p.correct?'rgba(242,218,149,'+(1-p.t/.36)*.55+')':'rgba(255,116,110,'+(1-p.t/.36)*.90+')';ctx.lineWidth=2;ctx.stroke();
    }
  }
}
window.NoCoalGoalFireplace=Fireplace;
})();
