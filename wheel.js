(()=>{
'use strict';
const canvas=document.getElementById('meter-wheel');
if(!canvas)return;
const ctx=canvas.getContext('2d');
const circles=[
 {name:'المختلف',meters:['الطويل','المديد','البسيط']},
 {name:'المؤتلف',meters:['الوافر','الكامل']},
 {name:'المجتلب',meters:['الهزج','الرجز','الرمل']},
 {name:'المشتبه',meters:['السريع','المنسرح','الخفيف','المضارع','المقتضب','المجتث']},
 {name:'المتفق',meters:['المتقارب','المتدارك']}
];
const centers=[[155,145],[445,145],[155,395],[445,395],[300,645]];
const colors=['#9E1B32','#E6D3B3','#7A1D34','#C9A982','#5E2639','#D8C5A8'];
ctx.clearRect(0,0,600,780);ctx.textAlign='center';ctx.textBaseline='middle';
circles.forEach((circle,index)=>{
 const [cx,cy]=centers[index],r=108,items=circle.meters,n=items.length,slice=Math.PI*2/n;
 items.forEach((meter,i)=>{
  const start=-Math.PI/2+i*slice;
  ctx.beginPath();ctx.moveTo(cx,cy);ctx.arc(cx,cy,r,start,start+slice);ctx.closePath();
  ctx.fillStyle=colors[(index+i)%colors.length];ctx.fill();ctx.strokeStyle='#68172B';ctx.lineWidth=2.5;ctx.stroke();
  const mid=start+slice/2,tx=cx+Math.cos(mid)*72,ty=cy+Math.sin(mid)*72;
  ctx.fillStyle=(index+i)%2?'#68172B':'#F7EEDF';ctx.font='bold 17px serif';ctx.fillText(meter,tx,ty,76);
 });
 ctx.beginPath();ctx.arc(cx,cy,37,0,Math.PI*2);ctx.fillStyle='#F0E5D2';ctx.fill();ctx.strokeStyle='#68172B';ctx.lineWidth=3;ctx.stroke();
 ctx.fillStyle='#68172B';ctx.font='bold 15px serif';ctx.fillText(circle.name,cx,cy,68);
});
})();
