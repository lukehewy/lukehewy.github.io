'use strict';
const $ = (selector) => document.querySelector(selector);
const menu = $('#menu'), nav = $('#navigation');
function showMenu(open) {
  menu.setAttribute('aria-expanded',String(open));
  menu.setAttribute('aria-label',open?'Close menu':'Open menu');
  nav.classList.toggle('open',open);
}
menu.addEventListener('click',e=>{
  const open=!nav.classList.contains('open');
  showMenu(open);
  if(open&&e.detail===0)nav.firstElementChild.focus();
});
document.addEventListener('click',e=>{if(!menu.contains(e.target))showMenu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){showMenu(false);menu.focus()}});
document.addEventListener('focusin',e=>{if(!e.target.closest('.bar'))showMenu(false)});
const links = [...nav.children];
function highlight(){
  const marker = $('.mast').offsetHeight+20;
  for(const link of links){
    const box=$(link.hash).getBoundingClientRect();
    const active=box.top<=marker&&box.bottom>marker;
    link.classList.toggle('active',active);
    if(active)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll',highlight,{passive:true});highlight();
let statusTimer;
$('#copy').addEventListener('click',async()=>{
  const address=$('.email'),notice=$('#copied');
  let done=false;
  try{ await navigator.clipboard.writeText(address.textContent.trim()); done=true; }catch{
    const selection=window.getSelection(),range=document.createRange();
    range.selectNodeContents(address);selection.removeAllRanges(); selection.addRange(range);
    try{done=document.execCommand('copy')}catch{}
    if(done)selection.removeAllRanges();
  }
  notice.textContent=done?'Email address copied.':'Email selected. Use Copy to save it.';
  clearTimeout(statusTimer);statusTimer=setTimeout(()=>{notice.textContent=''},3200);
});

// The display is a synthetic engineering illustration, independent of camera input.
const canvas=$('#gear'),ctx=canvas.getContext('2d'),slider=$('#lift');
const tau=Math.PI*2;
const samples=[];
function point(r,a,z,shade){
  const x=r*Math.cos(a),y=r*Math.sin(a);
  samples.push({x,y,z,shade,depth:y+.48*z});
}
const teeth=24;
function profile(t){
  const f=Math.abs(t-Math.round(t));
  return 64+8*Math.max(0,Math.min(1,(.39-f)*8));
}
for(let j=0;j<teeth*16;j++){
  const a=tau*j/(teeth*16),r=profile(j/16);
  const sh=.58+.37*Math.cos(2*a-.38);
  for(let k=0;k<=15;k++){
    const z=28*k/15;
    point(r,a,z,k===0||k===15?1:sh*(.4+.54*k/15));
    if(j%2===0)point(28,a,z,.4+.25*k/15);
  }
  for(let ri=29;ri<=r;ri+=1.65){
    if(ri<48&&j%2===1)continue;
    point(ri,a,28,.55+.4*(ri-29)/43);
  }
  point(28,a,28,.98);
}
samples.sort((a,b)=>a.depth-b.depth);
function render(){
  const pxRatio=Math.min(window.devicePixelRatio||1,2),w=canvas.clientWidth,h=canvas.clientHeight;
  if(w<2||h<2)return;
  if(canvas.width!==Math.round(w*pxRatio)||canvas.height!==Math.round(h*pxRatio)){
    canvas.width=Math.round(w*pxRatio);canvas.height=Math.round(h*pxRatio);
  }
  ctx.setTransform(pxRatio,0,0,pxRatio,0,0);ctx.clearRect(0,0,w,h);
  const val=+slider.value;
  $('#value').textContent=val+' mm';
  slider.setAttribute('aria-valuetext',val+' millimetres');
  const k=w/255,cx=w*.47,cy=h*.716;
  const project=(x,y,z)=>[cx+x*k,cy+(.415*y-.84*z)*k];
  function line(a,b,color,width=1){
    ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);
    ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
  }
  const rotate=(a,b)=>project((a-b)*.7071,(a+b)*.7071,0);
  for(let g=-80;g<=80;g+=10){
    line(rotate(g,-80),rotate(g,80),'rgba(148,169,198,.23)',.65);
    line(rotate(-80,g),rotate(80,g),'rgba(148,169,198,.23)',.65);
  }
  ctx.fillStyle='#0e121871';ctx.beginPath();ctx.ellipse(cx,cy,66*k,26*k,0,0,tau);ctx.fill();
  ctx.setLineDash([3,4]);ctx.strokeStyle='#f57241';ctx.lineWidth=1;
  ctx.beginPath();ctx.ellipse(cx,cy,72*k,72*.415*k,0,0,tau);ctx.stroke();
  line(project(0,0,0),project(91,0,0),'#fc814c94');
  if(val>0)line(project(63,0,val),project(91,0,val),'#fc814c94');
  ctx.setLineDash([]);
  line(project(91,0,0),project(91,0,val),'#ff723a',1.6);
  for(const v of [0,val])line(project(87,0,v),project(95,0,v),'#ff723a',1.6);
  for(const p of samples){
    const [x,y]=project(p.x,p.y,p.z+val);
    const dot=Math.max(.73,k*.72);
    ctx.globalAlpha=p.shade;
    ctx.fillStyle=p.z===0?'#ff7e44':'#e9f4ff';
    ctx.fillRect(x-dot/2,y-dot/2,dot,dot);
  }
  ctx.globalAlpha=1;
}
const run=$('#run-cycle'),statusText=$('#cycle-state');
let cycle=0;
function stopLift(label){
  cancelAnimationFrame(cycle);
  cycle=0;
  run.textContent='Run lift cycle';
  statusText.textContent=label;
}
slider.addEventListener('input',()=>{stopLift('Manual control');render()});
run.addEventListener('click',()=>{
  if(cycle){stopLift('Stopped');return}
  const startingHeight=+slider.value;
  const start=performance.now();
  run.textContent='Stop cycle';
  function move(now){
    // A quintic profile brings the simulated workpiece to rest at each end.
    const elapsed=Math.max(0,now-start);
    const phase=elapsed<1600?'Lifting':elapsed<2200?'Holding':'Lowering';
    if(statusText.textContent!==phase)statusText.textContent=phase;
    const u=Math.min(1,Math.max(0,(elapsed<2200?elapsed:elapsed-2200)/1600));
    const distance=u*u*u*(10+u*(-15+6*u));
    const mm=elapsed<2200?startingHeight+(60-startingHeight)*distance:60*(1-distance);
    const value=Math.round(mm);
    if(+slider.value!==value){slider.value=value;render()}
    if(elapsed>=3800){stopLift('Cycle complete');return}
    cycle=requestAnimationFrame(move);
  }
  cycle=requestAnimationFrame(move);
});
new ResizeObserver(render).observe(canvas);render();
