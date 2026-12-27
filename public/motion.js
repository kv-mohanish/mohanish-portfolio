(() => {
'use strict';
const canvas=document.querySelector('#scene'),ctx=canvas.getContext('2d',{alpha:true});
const sections=[...document.querySelectorAll('[data-scene]')];
const progress=document.querySelector('#progress'),chapter=document.querySelector('#chapter'),sceneLabel=document.querySelector('#sceneName'),button=document.querySelector('#motionToggle'),motionText=document.querySelector('#motionText');
const names=['ORIGIN','PROFILE','SYSTEMS','TRAINING','PROJECTS','FUTURE LAB'];
let paused=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let W=innerWidth,H=innerHeight,DPR=1,active=0,target=0,nowShape=0,cx=0,cy=0,aimX=0,aimY=0,dx=0,dy=0,last=0,elapsed=0,frame=0;
const N=1550, points=[], rand=(()=>{let s=913547;return()=>((s=(s*1664525+1013904223)>>>0)/4294967296)})();
const shapes=[];
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t;
const sphere=(i,n)=>{const y=1-2*(i+.5)/n, r=Math.sqrt(1-y*y),a=i*2.39996323;return [r*Math.cos(a),y,r*Math.sin(a)]};
const randomish=Array.from({length:N},()=>[rand(),rand(),rand(),rand()]);
for(let k=0;k<6;k++){
 const arr=[];
 for(let i=0;i<N;i++){
  const [a,b,c,d]=randomish[i];let p,t=a*Math.PI*2,u=b*Math.PI*2;
  if(k===0){ // sculptural nested torus, a living core
    if(i<1050){let R=.93,r=.32; const twist=u+2*t; p=[(R+r*Math.cos(twist))*Math.cos(t),r*Math.sin(twist), (R+r*Math.cos(twist))*Math.sin(t)]}
    else {const q=sphere(i-1050,N-1050);p=q.map(v=>v*.51)}
  } else if(k===1){ // three-sided crystalline field
    const q=sphere(i,N);const max=Math.max(...q.map(Math.abs));p=q.map(v=>v/max*.88); if(i%5===0)p=p.map(v=>v*.65)
  } else if(k===2){ // layered agent workflow
    let layer=i%5;let an=t;let r=.79+.30*b; p=[Math.cos(an)*r,(layer-2)*.43,Math.sin(an)*r];if(i%7===0){p=[(a-.5)*.65,(c-.5)*1.9,(b-.5)*.65]}
  } else if(k===3){ // abstract media-vision lens
    const r=.35+Math.pow(a,.45)*.86; p=[r*Math.cos(u), r*Math.sin(u), .18*Math.cos(r*10)+.18*(c-.5)];
    if(i%12===0){p[2]=(c-.5)*1.8}
  } else if(k===4){ // intertwined helix
    const q=(i%2)?Math.PI:0;let y=(a-.5)*2.55;let th=y*3.1+q;let rad=.66+.16*(b-.5);p=[rad*Math.cos(th),y,rad*Math.sin(th)];if(i%5===0){const z=(b-.5)*1.2;p=[z*Math.cos(th),y,z*Math.sin(th)]}
  } else { // community constellation sphere
    const q=sphere(i,N);const r=.65+.6*(i%9===0?d:.95);p=q.map(v=>v*r)
  }
  arr.push(p);
 }
 shapes.push(arr);
}
for(let i=0;i<N;i++){const p=shapes[0][i];points.push({x:p[0],y:p[1],z:p[2],r:randomish[i][3],i})}
const stars=Array.from({length:125},()=>({x:rand(),y:rand(),r:.3+rand()*1.2,s:rand()}));
function syncButton(){button.setAttribute('aria-pressed',String(paused));button.setAttribute('aria-label',paused?'Resume animation':'Pause animation');motionText.textContent=paused?'Paused':'Live'}
syncButton();
button.addEventListener('click',()=>{paused=!paused;syncButton();if(!paused){last=0;requestTick()}else{if(frame)cancelAnimationFrame(frame);frame=0;render(performance.now(),true)}});
function resize(){W=innerWidth;H=innerHeight;DPR=Math.min(devicePixelRatio||1,1.6);canvas.width=Math.round(W*DPR);canvas.height=Math.round(H*DPR);ctx.setTransform(DPR,0,0,DPR,0,0);cx=W<871?W*.5:W*.73;cy=H*(W<871?.26:.50);scroll();if(paused)render(performance.now(),true)}
function scroll(){
 const max=Math.max(1,document.documentElement.scrollHeight-H);progress.style.transform='scaleX('+clamp(scrollY/max,0,1)+')';
 const probe=scrollY+H*.48;
 let ix=0;
 sections.forEach((s,i)=>{if(s.offsetTop<=probe)ix=i});
 active=ix;target=+sections[ix].dataset.scene;chapter.textContent=String(target+1).padStart(2,'0');sceneLabel.textContent=names[target];
 document.querySelectorAll('nav a').forEach(a=>{const id=a.getAttribute('href').slice(1);const is=sections[ix].id===id||(sections[ix].id==='training'&&id==='experience');a.setAttribute('aria-current',String(is))});
 if(paused){for(let i=0;i<N;i++){const p=points[i],q=shapes[target][i];[p.x,p.y,p.z]=q}render(performance.now(),true)}else requestTick();
}
function project(x,y,z,rx,ry,scale){
 let x1=x*Math.cos(ry)+z*Math.sin(ry),z1=-x*Math.sin(ry)+z*Math.cos(ry);
 let y1=y*Math.cos(rx)-z1*Math.sin(rx),z2=y*Math.sin(rx)+z1*Math.cos(rx);
 const s=4.6/(4.6-z2);
 return {x:cx+x1*scale*s,y:cy+y1*scale*s,z:z2,s};
}
function orbit(rx,ry,scale,rad,angle,opacity){
 ctx.beginPath();
 for(let i=0;i<=112;i++){let t=i/112*Math.PI*2;let q=project(rad*Math.cos(t),rad*Math.sin(t)*Math.sin(angle),rad*Math.sin(t)*Math.cos(angle),rx,ry,scale);if(i===0)ctx.moveTo(q.x,q.y);else ctx.lineTo(q.x,q.y)}
 ctx.strokeStyle='rgba(150,255,223,'+opacity+')';ctx.lineWidth=.7;ctx.stroke();
}
function render(ts,force=false){
 if(!ctx)return;
 if(!paused){if(last)elapsed+=Math.min(ts-last,40)/1000;last=ts}
 const mobile=W<871;
 const right=sections[active]?.classList.contains('right');
 const full=sections[active]?.classList.contains('projects');
 const tx=mobile?W*.5:full?W*.80:right?W*.25:W*.73;
 const ty=mobile?H*.26:H*.50;
 cx=paused?tx:lerp(cx,tx,.035);cy=paused?ty:lerp(cy,ty,.035);
 dx=lerp(dx,aimX,.07);dy=lerp(dy,aimY,.07);
 const scale=mobile?Math.min(W*.30,H*.175):Math.min(W*.195,H*.31);
 const rotation=elapsed*.23+(target*.26);
 const rx=.37+Math.sin(elapsed*.19)*.15+(mobile?0:dy*.20);
 const ry=rotation+(mobile?0:dx*.32);
 const morph=paused?1:.055;
 ctx.clearRect(0,0,W,H);
 // Soft illuminated atmosphere, grid and stars
 const halo=ctx.createRadialGradient(cx,cy,scale*.12,cx,cy,scale*1.85);
 halo.addColorStop(0,'rgba(87,255,204,.16)');halo.addColorStop(.4,'rgba(22,108,112,.10)');halo.addColorStop(1,'rgba(8,16,20,0)');
 ctx.fillStyle=halo;ctx.fillRect(0,0,W,H);
 stars.forEach((s,i)=>{let a=.11+s.s*.35+(paused?0:.06*Math.sin(elapsed*.9+i));ctx.fillStyle='rgba(157,222,218,'+a+')';ctx.fillRect(s.x*W,s.y*H,s.r,s.r)});
 // Distant orbit guides, one wide graphic rather than UI clutter.
 orbit(.23,rotation*.25,scale,1.48,.7,.29);orbit(.62,rotation*.22+.4,scale,1.68,1.1,.12);
 orbit(.94,rotation*.27,scale,1.43,-.9,.18);
 let centerGlow=ctx.createRadialGradient(cx,cy,0,cx,cy,scale*.75);centerGlow.addColorStop(0,'rgba(132,255,218,.12)');centerGlow.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=centerGlow;ctx.fillRect(cx-scale,cy-scale,scale*2,scale*2);
 let projection=[];
 for(let i=0;i<N;i++){let p=points[i],q=shapes[target][i];p.x=lerp(p.x,q[0],morph);p.y=lerp(p.y,q[1],morph);p.z=lerp(p.z,q[2],morph);
  const l=1+.018*Math.sin(elapsed*1.7+p.r*12);
  let t=project(p.x*l,p.y*l,p.z*l,rx,ry,scale);t.i=i;t.r=p.r;projection.push(t)}
 projection.sort((a,b)=>a.z-b.z);
 // A sparse topology of strands in a three-dimensional frame.
 ctx.lineWidth=.75;
 for(let j=0;j<projection.length;j+=11){let a=projection[j];let b=projection[j+1];if(!b)break;let dist=Math.hypot(a.x-b.x,a.y-b.y);if(dist<scale*.22){ctx.strokeStyle='rgba(104,255,212,'+(.1+clamp((a.z+1.4)/3,0,1)*.17)+')';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()}}
 // Particle luminosity responds to depth and cursor.
 for(let p of projection){
  const depth=clamp((p.z+1.4)/2.8,0,1),sz=(.7+1.5*depth+ p.r*.6)*(mobile?.85:1);
  ctx.fillStyle='rgba('+Math.round(90+depth*99)+','+Math.round(184+depth*69)+','+Math.round(190+depth*51)+','+(.27+depth*.68)+')';
  ctx.beginPath();ctx.arc(p.x,p.y,sz,0,Math.PI*2);ctx.fill();
  if(p.i%73===0){ctx.shadowBlur=12;ctx.shadowColor='#8fffd4';ctx.fillStyle='#d9fff0';ctx.beginPath();ctx.arc(p.x,p.y,sz*1.7,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;}
 }
 if(!paused)requestTick();
}
function requestTick(){if(!frame&&!paused)frame=requestAnimationFrame(t=>{frame=0;render(t)})}
window.addEventListener('resize',resize,{passive:true});window.addEventListener('scroll',scroll,{passive:true});
window.addEventListener('pointermove',e=>{aimX=(e.clientX/W-.5)*2;aimY=(e.clientY/H-.5)*2},{passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&frame){cancelAnimationFrame(frame);frame=0}else if(!document.hidden&&!paused){last=0;requestTick()}});
resize();requestTick();
})();
