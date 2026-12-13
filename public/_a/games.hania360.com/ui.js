/* shared screen helpers for the newer games */
const $=s=>document.querySelector(s);
const UI={
  canvas(onSize){const cv=$('#c'),g=cv.getContext('2d'),v={cv,g,W:0,H:0};const size=()=>{const d=Math.min(devicePixelRatio||1,3);v.W=innerWidth;v.H=innerHeight;cv.width=v.W*d;cv.height=v.H*d;g.setTransform(d,0,0,d,0,0);onSize&&onSize(v)};addEventListener('resize',size);size();return v},
  loop(fn){let last=0;const f=t=>{const dt=Math.min(3,(t-last)/16.7)||1;last=t;fn(t,dt);requestAnimationFrame(f)};requestAnimationFrame(f)},
  show(title,html,btn){$('#t').innerHTML=title;$('#p').innerHTML=html;$('#go').textContent=btn;$('#over').hidden=false},
  hide(){$('#over').hidden=true},
  win(){[523,659,784,1047].forEach((f,i)=>Kit.tone(f,.6,'triangle',.25,i*.12));for(let k=0;k<4;k++)setTimeout(()=>Kit.spray(innerWidth*(.15+Math.random()*.7),innerHeight*(.15+Math.random()*.35),`hsl(${Math.random()*360},100%,68%)`,40,1.5),k*200)},
  rr(g,x,y,w,h,r,c){g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()},
  dot(g,x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,Math.max(0,r),0,7);g.fill()},
  emoji(g,e,x,y,s){g.font=`${s}px sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff';g.fillText(e,x,y)}
};
document.addEventListener('DOMContentLoaded',()=>{const m=$('#mute');m&&Kit.muteBtn(m);addEventListener('keydown',e=>{if(e.code==='KeyM'&&m)m.click()})});
