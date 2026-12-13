/* shared: sound, sparkles, saved values */
const Kit=(()=>{
  let ac,master,mute=false;const get=(k,d)=>{try{const v=localStorage.getItem('hg-'+k);return v===null?d:JSON.parse(v)}catch(e){return d}},set=(k,v)=>{try{localStorage.setItem('hg-'+k,JSON.stringify(v))}catch(e){}};
  mute=get('mute',false);
  function audio(){if(ac){ac.resume();return}try{ac=new(window.AudioContext||window.webkitAudioContext)()}catch(e){return}
    master=ac.createGain();master.gain.value=mute?0:.6;master.connect(ac.destination);
    const pad=ac.createGain();pad.gain.value=.03;pad.connect(master);[146.8,220,293.7].forEach((f,i)=>{const o=ac.createOscillator(),l=ac.createOscillator(),g=ac.createGain(),lg=ac.createGain();o.type='triangle';o.frequency.value=f;g.gain.value=.5;l.frequency.value=.06+i*.04;lg.gain.value=.45;l.connect(lg).connect(g.gain);o.connect(g).connect(pad);o.start();l.start()})}
  function tone(f,d=.25,type='sine',vol=.25,when=0,slide){if(!ac||mute)return;const t=ac.currentTime+when,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(slide,t+d);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(master);o.start(t);o.stop(t+d+.05)}
  function muteBtn(b){const ui=()=>b.textContent=mute?'🔇':'🔊';ui();b.onclick=()=>{audio();toggle();ui()}}
  function toggle(){mute=!mute;set('mute',mute);if(master)master.gain.value=mute?0:.6}
  let parts=[];
  function spray(x,y,c,n=20,s=1){for(let i=0;i<n;i++){const a=Math.random()*7,v=(1+Math.random()*4)*s;parts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-1,l:1,c,r:2+Math.random()*4})}}
  function sparks(g,dt){parts=parts.filter(p=>p.l>0);for(const p of parts){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=.09*dt;p.l-=.02*dt;g.globalAlpha=Math.max(0,p.l);g.fillStyle=p.c;g.beginPath();g.arc(p.x,p.y,Math.max(0,p.r*p.l),0,7);g.fill()}g.globalAlpha=1}
  return{audio,tone,muteBtn,toggle,spray,sparks,get,set}
})();
