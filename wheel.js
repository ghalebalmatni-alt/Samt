(()=>{
'use strict';
const canvas=document.getElementById('meter-wheel');
if(!canvas)return;
const ctx=canvas.getContext('2d');
const meters=['الطويل','المديد','البسيط','الوافر','الكامل','الهزج','الرجز','الرمل','السريع','المنسرح','الخفيف','المضارع','المقتضب','المجتث','المتقارب','المتدارك'];
const colors=['#9E1B32','#E6D3B3','#7A1D34','#C9A982'];
const cx=310,cy=310,r=286,slice=Math.PI*2/meters.length;
ctx.clearRect(0,0,620,620);
meters.forEach((meter,i)=>{
 const start=i*slice-Math.PI/2-slice/2;
 ctx.beginPath();ctx.moveTo(cx,cy);ctx.arc(cx,cy,r,start,start+slice);ctx.closePath();
 ctx.fillStyle=colors[i%colors.length];ctx.fill();ctx.strokeStyle='#68172B';ctx.lineWidth=3;ctx.stroke();
 const mid=start+slice/2;
 ctx.save();ctx.translate(cx+Math.cos(mid)*r*.69,cy+Math.sin(mid)*r*.69);ctx.rotate(mid+Math.PI/2);
 ctx.fillStyle=i%2?'#68172B':'#F0E5D2';ctx.font='bold 23px serif';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillText(meter,0,0);ctx.restore();
});
ctx.beginPath();ctx.arc(cx,cy,54,0,Math.PI*2);ctx.fillStyle='#F0E5D2';ctx.fill();ctx.strokeStyle='#68172B';ctx.lineWidth=4;ctx.stroke();
ctx.fillStyle='#68172B';ctx.font='bold 27px serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('البحور',cx,cy);
})();