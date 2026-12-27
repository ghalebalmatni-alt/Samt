(()=>{
'use strict';
const $=id=>document.getElementById(id);
const panel=$('side-panel'),page=$('lab-page');
const meters=['الطويل','المديد','البسيط','الوافر','الكامل','الهزج','الرجز','الرمل','السريع','المنسرح','الخفيف','المضارع','المقتضب','المجتث','المتقارب','المتدارك'];
const colors=['#9E1B32','#E6D3B3','#7A1D34','#C9A982'];
$('open-lab').addEventListener('click',()=>{panel.classList.remove('open');page.style.display='block';});
$('lab-close').addEventListener('click',()=>{page.style.display='none';});

const feedback=$('lab-feedback-message');
function feedbackRun(error){
 feedback.textContent=error?'الوزن غير مطابق':'الوزن مطابق ✓';
 feedback.classList.remove('shake','pulse');
 void feedback.offsetWidth;
 feedback.classList.add(error?'shake':'pulse');
}
$('lab-error').addEventListener('click',()=>feedbackRun(true));
$('lab-correct').addEventListener('click',()=>feedbackRun(false));

const canvas=$('lab-wheel'),ctx=canvas.getContext('2d'),N=meters.length,slice=Math.PI*2/N;
let angle=0,spinning=false;
function drawWheel(){
 const cx=310,cy=310,r=286;ctx.clearRect(0,0,620,620);
 for(let i=0;i<N;i++){
  const start=angle+i*slice-Math.PI/2-slice/2;
  ctx.beginPath();ctx.moveTo(cx,cy);ctx.arc(cx,cy,r,start,start+slice);ctx.closePath();
  ctx.fillStyle=colors[i%colors.length];ctx.fill();ctx.strokeStyle='#68172B';ctx.lineWidth=3;ctx.stroke();
  const mid=start+slice/2;ctx.save();ctx.translate(cx+Math.cos(mid)*r*.69,cy+Math.sin(mid)*r*.69);ctx.rotate(mid+Math.PI/2);
  ctx.fillStyle=i%2?'#68172B':'#F0E5D2';ctx.font='bold 23px serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(meters[i],0,0);ctx.restore();
 }
 ctx.beginPath();ctx.arc(cx,cy,29,0,Math.PI*2);ctx.fillStyle='#F0E5D2';ctx.fill();ctx.strokeStyle='#68172B';ctx.lineWidth=4;ctx.stroke();
}
function chosenIndex(){let a=(((-angle)% (Math.PI*2))+Math.PI*2)%(Math.PI*2);return Math.round(a/slice)%N;}
drawWheel();
$('lab-spin').addEventListener('click',()=>{
 if(spinning)return;spinning=true;$('lab-spin').disabled=true;
 const start=angle,target=angle+Math.PI*2*(5+Math.random()*3)+Math.random()*Math.PI*2;
 const began=performance.now(),duration=2600;
 const tick=now=>{const t=Math.min(1,(now-began)/duration),ease=1-Math.pow(1-t,4);angle=start+(target-start)*ease;drawWheel();
  if(t<1)requestAnimationFrame(tick);else{spinning=false;$('lab-spin').disabled=false;$('lab-wheel-result').textContent='البحر المختار: '+meters[chosenIndex()];}
 };
 requestAnimationFrame(tick);
});

const empty='أدخل بيتًا لتحليله';let char=0;
function typeEmpty(){const el=$('lab-empty-text');if(char<empty.length){el.textContent+=empty[char++];setTimeout(typeEmpty,95);} }
typeEmpty();

const steps=[...document.querySelectorAll('#lab-steps .lab-step')],ring=$('lab-ring-progress'),number=$('lab-progress-number');
const circumference=2*Math.PI*50;ring.style.strokeDasharray=String(circumference);ring.style.strokeDashoffset=String(circumference);
let running=false;
$('lab-run').addEventListener('click',async()=>{
 if(running)return;running=true;$('lab-run').disabled=true;
 steps.forEach(s=>s.classList.remove('done','active'));number.textContent='0%';ring.style.strokeDashoffset=String(circumference);
 for(let i=0;i<steps.length;i++){
  steps[i].classList.add('active');
  await new Promise(resolve=>setTimeout(resolve,650));
  steps[i].classList.remove('active');steps[i].classList.add('done');
  const value=Math.round((i+1)/steps.length*100);number.textContent=value+'%';ring.style.strokeDashoffset=String(circumference*(1-value/100));
 }
 running=false;$('lab-run').disabled=false;
});
})();
