/* دوائر الخليل: كل دائرة شطر واحد من المتحركات (/) والسواكن (o)، ويُفك كل بحر من موضع عليها */
(()=>{
'use strict';
const svg=document.getElementById('khalil-circle');
if(!svg)return;
const CODE={'فعولن':'//o/o','مفاعيلن':'//o/o/o','مفاعلتن':'//o///o','متفاعلن':'///o//o','مستفعلن':'/o/o//o','فاعلن':'/o//o',
  'فاعلاتن':'/o//o/o','مفعولاتُ':'/o/o/o/','مستفع لن':'/o/o//o','فاع لاتن':'/o//o/o','فاعلاتُكَ':'/o//o//'};
const B=(name,at,feet,use)=>({name,at,feet:feet.split('،'),use});
const rep=(foot,n)=>Array(n).fill(foot).join('،');
const unused=(name,at,feet)=>({name,at,feet:feet.split('،'),use:'بحر مهمل: تخرجه الدائرة ولم تنظم عليه العرب.',unused:true});
const CIRCLES=[
 {name:'المختلف',base:'فعولن،مفاعيلن،فعولن،مفاعيلن',why:'لاختلاف أجزائها بين خماسي وسباعي.',meters:[
  B('الطويل',0,'فعولن،مفاعيلن،فعولن،مفاعيلن','المشهور قبض عروضه: فعولن مفاعيلن فعولن مفاعلن.'),
  B('المديد',3,'فاعلاتن،فاعلن،فاعلاتن،فاعلن','لا يُستعمل إلا مجزوءًا: فاعلاتن فاعلن فاعلاتن.'),
  unused('المستطيل',5,'مفاعيلن،فعولن،مفاعيلن،فعولن'),
  B('البسيط',8,'مستفعلن،فاعلن،مستفعلن،فاعلن','المشهور خبن عروضه: مستفعلن فاعلن مستفعلن فَعِلن.'),
  unused('الممتد',10,'فاعلن،فاعلاتن،فاعلن،فاعلاتن')]},
 {name:'المؤتلف',base:rep('مفاعلتن',3),why:'لائتلاف أجزائها، فكلها سباعية متماثلة.',meters:[
  B('الوافر',0,rep('مفاعلتن',3),'التام منه مقطوف: مفاعلتن مفاعلتن فعولن.'),
  B('الكامل',3,rep('متفاعلن',3),'يُستعمل تامًّا كما في الدائرة، ومجزوءًا.'),
  unused('المتوفر',5,rep('فاعلاتُكَ',3))]},
 {name:'المجتلب',base:rep('مفاعيلن',3),why:'لأن أجزاءها اجتُلبت من دائرة المختلف.',meters:[
  B('الهزج',0,rep('مفاعيلن',3),'لا يُستعمل إلا مجزوءًا: مفاعيلن مفاعيلن.'),
  B('الرجز',3,rep('مستفعلن',3),'يُستعمل تامًّا ومجزوءًا ومشطورًا ومنهوكًا.'),
  B('الرمل',5,rep('فاعلاتن',3),'التام منه محذوف العروض: فاعلاتن فاعلاتن فاعلن.')]},
 {name:'المشتبه',base:'مستفعلن،مستفعلن،مفعولاتُ',why:'لاشتباه أجزائها، ففيها الوتد المجموع والمفروق.',meters:[
  B('السريع',0,'مستفعلن،مستفعلن،مفعولاتُ','عروضه المشهورة: مستفعلن مستفعلن فاعلن.'),
  unused('المتئد',2,'فاعلاتن،فاعلاتن،مستفع لن'),
  unused('المنسرد',4,'مفاعيلن،مفاعيلن،فاع لاتن'),
  B('المنسرح',7,'مستفعلن،مفعولاتُ،مستفعلن','الغالب: مستفعلن مفعولاتُ مفتعلن.'),
  B('الخفيف',9,'فاعلاتن،مستفع لن،فاعلاتن','يُستعمل تامًّا كما في الدائرة، ومجزوءًا.'),
  B('المضارع',11,'مفاعيلن،فاع لاتن،مفاعيلن','لا يُستعمل إلا مجزوءًا: مفاعيلن فاع لاتن.'),
  B('المقتضب',14,'مفعولاتُ،مستفعلن،مستفعلن','لا يُستعمل إلا مجزوءًا: مفعولاتُ مستفعلن.'),
  B('المجتث',16,'مستفع لن،فاعلاتن،فاعلاتن','لا يُستعمل إلا مجزوءًا: مستفع لن فاعلاتن.'),
  unused('المطرد',18,'فاع لاتن،مفاعيلن،مفاعيلن')]},
 {name:'المتفق',base:rep('فعولن',4),why:'لاتفاق أجزائها، فكلها خماسية متماثلة.',meters:[
  B('المتقارب',0,rep('فعولن',4),'يُستعمل تامًّا كما في الدائرة، ومجزوءًا.'),
  B('المتدارك',3,rep('فاعلن',4),'يُنسب استدراكه إلى الأخفش، ويكثر فيه: فَعِلن وفَعْلن.')]}
];
CIRCLES.forEach(c=>c.code=c.base.split('،').map(f=>CODE[f]).join(''));
window.SamtCircles={CIRCLES,CODE};

const tabs=document.getElementById('circle-tabs'),chips=document.getElementById('bahr-chips'),info=document.getElementById('circle-info'),traceBtn=document.getElementById('circle-trace');
const still=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let circle=CIRCLES[0],meter=circle.meters[0],start=0,offset=0,lit=0,frame=0,timer=0,message='';

const at=(angle,r)=>[180+r*Math.cos(angle),180+r*Math.sin(angle)].map(v=>v.toFixed(1));
function draw(){
  const code=circle.code,n=code.length,step=Math.PI*2/n;
  /* من الأعلى وعكس عقارب الساعة، كاتجاه القراءة العربية */
  const angle=i=>-Math.PI/2-(i-offset)*step;
  let h='<circle class="ring" cx="180" cy="180" r="128"/>';
  let pos=start;
  meter.feet.forEach((foot,k)=>{
    const len=CODE[foot].length,a=angle(pos)+step*.34,b=angle(pos+len-1)-step*.34,mid=(a+b)/2;
    const [x1,y1]=at(a,154),[x2,y2]=at(b,154),[tx,ty]=at(mid,88);
    h+='<path class="arc '+(k%2?'alt':'')+'" d="M'+x1+' '+y1+'A154 154 0 '+(a-b>Math.PI?1:0)+' 0 '+x2+' '+y2+'"/>';
    h+='<text class="foot-name '+(k%2?'alt':'')+'" x="'+tx+'" y="'+ty+'">'+foot+'</text>';
    pos+=len;
  });
  for(let i=0;i<n;i++){
    const [x,y]=at(angle(i),128),order=(i-start+n)%n;
    h+='<g class="letter '+(code[i]==='/'?'moving':'sakin')+(order<lit?' lit':'')+(order===0?' first':'')+'" data-i="'+i+'"><circle cx="'+x+'" cy="'+y+'" r="11.5"/><text x="'+x+'" y="'+y+'">'+code[i]+'</text></g>';
  }
  h+='<path class="start-mark" d="M174 6h12l-6 10z"/>';
  h+='<text class="center-bahr" x="180" y="174">'+meter.name+'</text><text class="center-circle" x="180" y="200">دائرة '+circle.name+'</text>';
  svg.innerHTML=h;
}
function chip(label,active,extra){return '<button type="button" class="chip'+(active?' active':'')+(extra||'')+'" data-name="'+label+'">'+label+'</button>';}
function describe(){
  tabs.innerHTML=CIRCLES.map(c=>chip(c.name,c===circle)).join('');
  chips.innerHTML=circle.meters.map(m=>chip(m.name,m===meter,m.unused?' unused':'')).join('');
  info.innerHTML=(message?'<p class="circle-message">'+message+'</p>':'')+
    '<h3>'+meter.name+(meter.unused?' <small>(مهمل)</small>':'')+'</h3>'+
    '<p class="circle-feet">'+meter.feet.join(' · ')+'</p>'+
    '<p>'+meter.use+'</p>'+
    '<p class="circle-why">سُمّيت دائرة '+circle.name+' '+circle.why+'</p>';
}
function stop(){clearInterval(timer);timer=0;lit=0;traceBtn.querySelector('.btn-label').textContent='تتبّع القراءة';}
const wrap=v=>{const n=circle.code.length;return ((v%n)+n)%n;};
/* المسافة الموقّعة الأقصر على الدائرة */
const gap=(to,from)=>{const d=wrap(to-from);return d>circle.code.length/2?d-circle.code.length:d;};
/* في الدوائر المتماثلة يتكرر موضع البحر بعد كل تفعيلة أو تفعيلتين */
const period=()=>({'المختلف':12,'المؤتلف':7,'المجتلب':7,'المشتبه':21,'المتفق':5})[circle.name];
/* كل المواضع التي يُفك منها بحر */
function stops(){
  const list=[];
  circle.meters.forEach(m=>{for(let p=m.at;p<circle.code.length;p+=period())list.push({meter:m,at:p});});
  return list;
}
const nearest=pos=>stops().reduce((best,s)=>Math.abs(gap(s.at,pos))<Math.abs(gap(best.at,pos))?s:best);
function turnTo(next,target=next.at){
  stop();cancelAnimationFrame(frame);
  meter=next;start=target;describe();
  const from=offset,delta=gap(target,from);
  if(still){offset=target;draw();return;}
  let t0=0;
  const move=t=>{
    t0=t0||t;const p=Math.min(1,(t-t0)/450),e=1-Math.pow(1-p,3);
    offset=from+delta*e;draw();
    if(p<1)frame=requestAnimationFrame(move);else{offset=target;draw();}
  };
  draw();frame=requestAnimationFrame(move);
}
tabs.addEventListener('click',e=>{
  const b=e.target.closest('.chip');if(!b)return;
  stop();cancelAnimationFrame(frame);
  circle=CIRCLES.find(c=>c.name===b.dataset.name);meter=circle.meters[0];start=offset=0;message='';
  describe();draw();
});
chips.addEventListener('click',e=>{
  const b=e.target.closest('.chip');if(!b)return;
  message='';turnTo(circle.meters.find(m=>m.name===b.dataset.name));
});
/* التدوير باليد: تتبع الدائرة الإصبع، وعند الإفلات تستقر على أقرب بحر */
let drag=null;
const pointerAngle=e=>{const r=svg.getBoundingClientRect();return Math.atan2(e.clientY-r.top-r.height/2,e.clientX-r.left-r.width/2);};
function tap(i){
  if(circle.code[i]==='o'){message='لا يبدأ الوزن بساكن. اختر متحركًا (/).';describe();return;}
  const found=stops().find(s=>s.at===i);
  if(!found){message='هذا الموضع في وسط وتد أو سبب، فلا يُفك منه بحر.';describe();return;}
  message='من هذا الموضع يُفك '+found.meter.name+'.';turnTo(found.meter,i);
}
svg.addEventListener('pointerdown',e=>{
  if(drag||e.button>0)return;
  const letter=e.target.closest('.letter');
  stop();cancelAnimationFrame(frame);
  drag={id:e.pointerId,last:pointerAngle(e),travel:0,letter:letter?Number(letter.dataset.i):null};
  svg.setPointerCapture?.(e.pointerId);
});
svg.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const a=pointerAngle(e);
  let d=a-drag.last;if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;
  drag.last=a;drag.travel+=Math.abs(d);
  if(drag.travel<.06)return;
  offset+=d/(Math.PI*2/circle.code.length);
  const s=nearest(offset);
  if(s.meter!==meter||s.at!==start){meter=s.meter;start=s.at;message='';describe();}
  draw();
});
function release(e){
  if(!drag||e.pointerId!==drag.id)return;
  const {travel,letter}=drag;drag=null;
  if(travel<.06&&letter!==null&&e.type==='pointerup'){tap(letter);return;}
  const s=nearest(offset);turnTo(s.meter,s.at);
}
svg.addEventListener('pointerup',release);
svg.addEventListener('pointercancel',release);
traceBtn.addEventListener('click',()=>{
  if(timer){stop();draw();return;}
  lit=0;traceBtn.querySelector('.btn-label').textContent='إيقاف';
  timer=setInterval(()=>{
    lit++;draw();
    if(lit>=circle.code.length){clearInterval(timer);timer=0;traceBtn.querySelector('.btn-label').textContent='أعد التتبّع';}
  },220);
});
describe();draw();
})();
