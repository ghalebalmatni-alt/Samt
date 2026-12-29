/* ===== المحرك ===== */
const FATHA='\u064E',DAMMA='\u064F',KASRA='\u0650',FATHATAN='\u064B',DAMMATAN='\u064C',KASRATAN='\u064D',SHADDA='\u0651',SUKUN='\u0652',DAGGER='\u0670';
const HARAKAT=FATHA+DAMMA+KASRA, TANWIN=FATHATAN+DAMMATAN+KASRATAN, ALL_DIAC=HARAKAT+TANWIN+SHADDA+SUKUN+DAGGER;
const TV={[FATHATAN]:FATHA,[DAMMATAN]:DAMMA,[KASRATAN]:KASRA};
const SUN=new Set('تثدذرزسشصضطظلن');
const vow=l=>l.marks.some(m=>HARAKAT.includes(m));
const voiced=l=>l.marks.some(m=>(HARAKAT+TANWIN+SHADDA+SUKUN).includes(m));
const isAlef=l=>l&&(l.base==='ا'||l.base==='\u0671');

function parseText(text){
  const words=[];let cur=null;
  for(const ch of text.normalize('NFC')){
    if(ALL_DIAC.includes(ch)){if(cur)cur[cur.length-1].marks.push(ch);continue;}
    if(ch==='\u0640')continue;
    const c=ch.codePointAt(0);
    if((c>=0x621&&c<=0x64A)||c===0x671){if(!cur){cur=[];words.push(cur);}cur.push({base:ch,marks:[]});}
    else cur=null;
  }
  return words;
}

const DAGGER_WORDS=[['هذا',0],['هذه',0],['هذان',0],['هذين',0],['هؤلاء',0],['هكذا',0],['ذلك',0],['ذلكم',0],['ذلكما',0],['ذلكن',0],
  ['لكن',0],['لكنه',0],['لكنها',0],['لكنهم',0],['لكني',0],['لكنني',0],['لكنك',0],['لكنا',0],['اله',1],['إله',1],['الاله',3],['الإله',3],['الرحمن',4],['الله',2],['لله',1],['اللهم',2]];
function addHiddenLetters(L){
  const skel=L.map(l=>l.base==='\u0671'?'ا':l.base).join('');
  for(const pre of ['','و','ف','ب','ك','ل','أ','وب','فب','ول','فل','وك']){
    if(!skel.startsWith(pre))continue;
    const rest=skel.slice(pre.length);
    if(/^(أولئك|أولاء|أولئكم)$/.test(rest)){
      const i=pre.length; L.splice(i+1,1);
      if(rest!=='أولاء')L.splice(i+2,0,{base:'ا',marks:[]});
      return;
    }
    const hit=DAGGER_WORDS.find(w=>w[0]===rest);
    if(hit){const at=pre.length+hit[1];if(!L[at].marks.includes(DAGGER)){if(!vow(L[at]))L[at].marks.push(FATHA);L.splice(at+1,0,{base:'ا',marks:[]});}return;}
  }
}

function normalizeWord(letters,isFirst){
  const L=letters.map(l=>({base:l.base,marks:l.marks.slice()}));
  addHiddenLetters(L);
  for(let i=0;i<L.length;i++){
    const m=L[i].marks,d=m.indexOf(DAGGER);
    if(d<0)continue;
    m.splice(d,1);
    if('ىوا'.includes(L[i].base))continue;
    if(!vow(L[i]))m.push(FATHA);
    if(!(L[i+1]&&'اى'.includes(L[i+1].base)))L.splice(i+1,0,{base:'ا',marks:[]});
  }
  for(let i=1;i<L.length;i++){
    if(i!==L.length-1||!'اى'.includes(L[i].base))continue;
    if(L[i].marks.includes(FATHATAN)){L[i-1].marks=L[i-1].marks.filter(m=>m!==FATHA);L[i-1].marks.push(FATHATAN);L.splice(i,1);}
    else if(L[i-1].marks.includes(FATHATAN))L.splice(i,1);
  }
  let p=0;while(p<2&&L[p]&&'وفبك'.includes(L[p].base)&&vow(L[p]))p++;
  let art=false;
  if(isAlef(L[p])&&L[p+1]&&L[p+1].base==='ل'&&!vow(L[p+1])&&!L[p+1].marks.includes(SHADDA)&&L[p+2]){
    const n=L[p+2];
    if(SUN.has(n.base)&&(n.marks.includes(SHADDA)||!L[p+1].marks.includes(SUKUN))){
      if(!n.marks.includes(SHADDA))n.marks.push(SHADDA); L.splice(p+1,1);
    }else if(!L[p+1].marks.includes(SUKUN))L[p+1].marks.push(SUKUN);
    art=true;
    if(p===0&&isFirst){if(!vow(L[0]))L[0].marks.push(FATHA);}else L.splice(p,1);
  }
  if(!art&&L[p]&&L[p].base==='ل'&&L[p].marks.includes(KASRA)&&L[p+1]&&L[p+1].base==='ل'&&!vow(L[p+1])&&!L[p+1].marks.includes(SHADDA)&&L[p+2]){
    const n=L[p+2];
    if(SUN.has(n.base)&&n.marks.includes(SHADDA))L.splice(p+1,1);
    else if(!L[p+1].marks.includes(SUKUN))L[p+1].marks.push(SUKUN);
    art=true;
  }
  if(!art){
    if(isAlef(L[0])&&!vow(L[0])){
      if(!isFirst)L.splice(0,1);
      else L[0].marks.push(L[2]&&L[2].marks.includes(DAMMA)?DAMMA:KASRA);
    }else for(let i=1;i<=2&&i+1<L.length;i++){
      const pre=L.slice(0,i);
      if(!pre.every(l=>'وفبكل'.includes(l.base)&&vow(l)))break;
      const n=L[i+1];
      if(isAlef(L[i])&&!voiced(L[i])&&(n.marks.includes(SUKUN)||(n.base==='ت'&&n.marks.includes(SHADDA)&&'وف'.includes(L[i-1].base)))){L.splice(i,1);break;}
    }
  }
  return L;
}

function wordUnits(L){
  const out=[],push=(s,ch,v,opt)=>out.push({s,ch,v:v||null,opt:opt||null});
  const ana=/^[وفلب]?أنا$/.test(L.map(l=>l.base).join(''));
  for(let i=0;i<L.length;i++){
    const {base,marks}=L[i];
    const shadda=marks.includes(SHADDA),tan=marks.find(m=>TANWIN.includes(m)),har=marks.find(m=>HARAKAT.includes(m));
    const v=har||(tan?TV[tan]:null),last=i===L.length-1;
    if(base==='آ'){push('/','ء',FATHA);push('o','ا');continue;}
    if(base==='ى'&&!v){push('o','ى');continue;}
    if(isAlef(L[i])&&!v){
      if(last&&i>0&&L[i-1].base==='و'&&!voiced(L[i-1]))continue;
      push('o',base,null,ana&&last?'ana':null);continue;
    }
    if('وي'.includes(base)&&!v&&!shadda){push('o',base);continue;}
    if(shadda)push('o',base);
    if(tan){push('/',base,v);push('o','ن');}
    else if(har)push('/',base,v);
    else if(marks.includes(SUKUN))push('o',base);
    else push('?',base);
    if(base==='ه'&&last&&(har===DAMMA||har===KASRA)&&i>0&&vow(L[i-1]))push('o',har===DAMMA?'و':'ي',null,'add');
    if(base==='م'&&last&&har===DAMMA&&i>0&&'هكت'.includes(L[i-1].base)&&vow(L[i-1]))push('o','و',null,'add-mim');
  }
  return out;
}

function readings(text){
  const words=parseText(text).map((w,i)=>normalizeWord(w,i===0));
  // عند الوصل: إذا انتهت الكلمة بحرف مد وبدأت التالية بساكن
  // (ومن ذلك لام التعريف القمرية أو الحرف الشمسي المشدد)، يُحذف حرف المد.
  for(let i=1;i<words.length;i++){
    const prev=words[i-1],next=words[i];
    if(!prev.length||!next.length)continue;
    const last=prev[prev.length-1],first=next[0];
    const madd=('اوىي'.includes(last.base)&&!vow(last)&&!last.marks.includes(SHADDA));
    const startsSakin=first.marks.includes(SUKUN)||first.marks.includes(SHADDA);
    if(madd&&startsSakin){
      const before=prev[prev.length-2];
      if(before&&!vow(before)){
        before.marks.push(last.base==='ا'||last.base==='ى'?FATHA:last.base==='و'?DAMMA:KASRA);
      }
      prev.pop();
    }
  }
  const units=[];
  words.forEach(w=>units.push(...wordUnits(w)));
  if(!units.length)return [];
  let list=[{sym:'',map:[],used:[]}];
  units.forEach((u,i)=>{
    const next=[];
    for(const r of list){
      const take={sym:r.sym+u.s,map:r.map.concat(i),used:r.used};
      if(!u.opt)next.push(take);
      else if(list.length>32)next.push(u.opt==='drop'?take:r);
      else{
        const note=u.opt==='ana'?'إشباع نون «أنا»':u.opt==='add-mim'?'إشباع ميم الجماعة':'إشباع الهاء';
        if(u.opt==='ana')next.push({sym:r.sym,map:r.map,used:r.used},{...take,used:r.used.concat(note)});
        else next.push(r,{...take,used:r.used.concat(note)});
      }
    }
    list=next;
  });
  for(const r of list.slice())if(r.sym.endsWith('/'))list.push({sym:r.sym+'o',map:r.map.concat(-1),used:r.used.concat('إشباع آخر الشطر')});
  list.forEach(r=>r.units=units);
  return list;
}

function F(spec){return spec.split(',').map(x=>{const [code,form,ch]=x.trim().split(' ');return {code,form:form.replace(/_/g,' '),ch:(ch||'سالمة').replace(/_/g,' ')};});}
const FUL=F('//o/o فعولن, //o/ فعولُ قبض');
const MAF=F('//o/o/o مفاعيلن, //o//o مفاعلن قبض, //o/o/ مفاعيلُ كف');
const MUS=F('/o/o//o مستفعلن, //o//o مفاعلن خبن, /o///o مفتعلن طي, ////o فعلتن خبل');
const FAI=F('/o//o فاعلن, ///o فعلن خبن');
const FAT=F('/o//o/o فاعلاتن, ///o/o فعلاتن خبن, /o//o/ فاعلاتُ كف, ///o/ فعلاتُ شكل');
const MFT=F('//o///o مفاعلتن, //o/o/o مفاعيلن عصب, //o//o مفاعلن عقل, //o/o/ مفاعيلُ نقص');
const MTF=F('///o//o متفاعلن, /o/o//o مستفعلن إضمار, //o//o مفاعلن وقص, /o///o مفتعلن خزل');
const MFU=F('/o//o/ فاعلاتُ طي, /o/o/o/ مفعولاتُ, //o/o/ مفاعيلُ خبن, ///o/ فعلاتُ خبل');
const MTD=F('/o//o فاعلن, ///o فعلن خبن, /o/o فعلن قطع');
const FAT2=F('/o//o/o فاعلاتن, ///o/o فعلاتن خبن');
const KHM=F('/o/o//o مستفع_لن, //o//o مفاعلن خبن');
const c=F;
const METERS=[
 ['الطويل','تام',[FUL,MAF,FUL],[[c('//o//o مفاعلن قبض'),[c('//o/o/o مفاعيلن'),c('//o//o مفاعلن قبض'),c('//o/o فعولن حذف')]]]],
 ['المديد','مجزوء',[FAT,FAI],[[FAT2,[FAT2]],[c('/o//o فاعلن حذف'),[c('/o//oo فاعلانْ قصر'),c('/o//o فاعلن حذف'),c('/o/o فعلن بتر')]],[c('///o فعلن خبن_وحذف'),[c('///o فعلن خبن_وحذف'),c('/o/o فعلن بتر')]]]],
 ['البسيط','تام',[MUS,FAI,MUS],[[c('///o فعلن خبن'),[c('///o فعلن خبن'),c('/o/o فعلن قطع')]]]],
 ['البسيط','مجزوء',[MUS,FAI],[[MUS,[c('/o/o//oo مستفعلانْ تذييل, //o//oo مفاعلانْ خبن_وتذييل, /o///oo مفتعلانْ طي_وتذييل'),MUS,c('/o/o/o مفعولن قطع')]],[c('/o/o/o مفعولن قطع'),[c('/o/o/o مفعولن قطع')]]]],
 ['البسيط','مخلّع',[MUS,FAI],[[c('//o/o فعولن خبن_وقطع'),[c('//o/o فعولن خبن_وقطع')]]]],
 ['الوافر','تام',[MFT,MFT],[[c('//o/o فعولن قطف'),[c('//o/o فعولن قطف')]]]],
 ['الوافر','مجزوء',[MFT],[[MFT.slice(0,2),[MFT.slice(0,1),MFT.slice(1,2)]]]],
 ['الكامل','تام',[MTF,MTF],[[MTF,[MTF,c('///o/o فعلاتن قطع, /o/o/o مفعولن قطع_وإضمار'),c('/o/o فعلن حذذ_وإضمار')]],[c('///o فعلن حذذ'),[c('///o فعلن حذذ'),c('/o/o فعلن حذذ_وإضمار')]]]],
 ['الكامل','مجزوء',[MTF],[[MTF,[c('///o//o/o متفاعلاتن ترفيل, /o/o//o/o مستفعلاتن ترفيل_وإضمار'),c('///o//oo متفاعلانْ تذييل, /o/o//oo مستفعلانْ تذييل_وإضمار'),MTF,c('///o/o فعلاتن قطع, /o/o/o مفعولن قطع_وإضمار')]]]],
 ['الهزج','مجزوء',[MAF],[[MAF,[c('//o/o/o مفاعيلن'),c('//o/o فعولن حذف')]]]],
 ['الرجز','تام',[MUS,MUS],[[MUS,[MUS,c('/o/o/o مفعولن قطع, //o/o فعولن خبن_وقطع')]]]],
 ['الرجز','مجزوء',[MUS],[[MUS,[MUS]]]],
 ['الرجز','مشطور',[MUS,MUS],[[MUS.concat(c('/o/o/o مفعولن قطع, //o/o فعولن خبن_وقطع')),[]]]],
 ['الرجز','منهوك',[MUS],[[MUS,[]]]],
 ['الرمل','تام',[FAT,FAT],[[c('/o//o فاعلن حذف, ///o فعلن خبن_وحذف'),[FAT2,c('/o//oo فاعلانْ قصر, ///oo فعلانْ خبن_وقصر'),c('/o//o فاعلن حذف, ///o فعلن خبن_وحذف')]]]],
 ['الرمل','مجزوء',[FAT],[[FAT2,[c('/o//o/oo فاعلاتانْ تسبيغ, ///o/oo فعلاتانْ خبن_وتسبيغ'),FAT2,c('/o//o فاعلن حذف, ///o فعلن خبن_وحذف')]]]],
 ['السريع','تام',[MUS,MUS],[[c('/o//o فاعلن طي_وكسف'),[c('/o//oo فاعلانْ طي_ووقف'),c('/o//o فاعلن طي_وكسف'),c('/o/o فعلن صلم')]],[c('///o فعلن خبل_وكسف'),[c('///o فعلن خبل_وكسف'),c('/o/o فعلن صلم')]]]],
 ['المنسرح','تام',[MUS,MFU],[[c('/o///o مفتعلن طي, /o/o//o مستفعلن'),[c('/o///o مفتعلن طي'),c('/o/o/o مفعولن قطع')]]]],
 ['الخفيف','تام',[FAT,KHM],[[FAT2,[FAT2.concat(c('/o/o/o مفعولن تشعيث')),c('/o//o فاعلن حذف, ///o فعلن خبن_وحذف')]],[c('/o//o فاعلن حذف, ///o فعلن خبن_وحذف'),[c('/o//o فاعلن حذف, ///o فعلن خبن_وحذف')]]]],
 ['الخفيف','مجزوء',[FAT],[[KHM,[KHM,c('//o/o فعولن خبن_وقصر')]]]],
 ['المضارع','مجزوء',[MAF.slice(1)],[[c('/o//o/o فاع_لاتن'),[c('/o//o/o فاع_لاتن')]]]],
 ['المقتضب','مجزوء',[MFU.slice(0,1).concat(MFU.slice(2,3))],[[c('/o///o مفتعلن طي'),[c('/o///o مفتعلن طي')]]]],
 ['المجتث','مجزوء',[KHM],[[FAT2,[FAT2.concat(c('/o/o/o مفعولن تشعيث'))]]]],
 ['المتقارب','تام',[FUL,FUL,FUL],[[c('//o/o فعولن, //o/ فعولُ قبض, //o فعل حذف'),[c('//o/o فعولن'),c('//oo فعولْ قصر'),c('//o فعل حذف'),c('/o فع بتر')]]]],
 ['المتقارب','مجزوء',[FUL,FUL],[[c('//o فعل حذف'),[c('//o فعل حذف'),c('/o فع بتر')]]]],
 ['المتدارك','تام',[MTD,MTD,MTD],[[MTD,[MTD,c('/o//oo فاعلانْ تذييل')]]]],
 ['المتدارك','مجزوء',[MTD,MTD],[[MTD,[MTD,c('/o//oo فاعلانْ تذييل'),c('///o/o فعلاتن خبن_وترفيل')]]]]
];

let PATTERNS=null;
function buildPatterns(){
  if(PATTERNS)return PATTERNS;
  PATTERNS=[];const seen=new Set();
  METERS.forEach(([bahr,type,hashw,ends],m)=>{
    const first=hashw[0].concat(hashw[0].filter(f=>f.code.startsWith('//')&&/^(فعولن|مفاعيلن|مفاعلتن)$/.test(f.form)).map(f=>({code:f.code.slice(1),form:f.form,ch:'خرم'})));
    const add=(end,pos,pair)=>{
      let acc=[{code:'',feet:[],z:0}];
      [pos==='ضرب'?hashw[0]:first,...hashw.slice(1),end].forEach((opts,pi)=>{
        const next=[];
        for(const a of acc)opts.forEach((f,k)=>next.push({code:a.code+f.code,feet:a.feet.concat(f),z:a.z+(f.ch==='سالمة'?0:1)+(f.ch==='خرم'?3:0)}));
        acc=next;
      });
      for(const a of acc){const key=[m,pair,pos,a.code].join();if(!seen.has(key)){seen.add(key);PATTERNS.push({...a,bahr,type,pos,pair:m+':'+pair});}}
    };
    ends.forEach(([arud,darbs],ai)=>{
      if(!darbs.length){add(arud,'شطر',ai);return;}
      add(arud,'عروض',ai);
      darbs.forEach(d=>{add(d,'ضرب',ai);add(d,'تصريع',ai);});
    });
  });
  return PATTERNS;
}

function distance(a,b,k){
  if(Math.abs(a.length-b.length)>k)return k+1;
  let row=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){
    const next=[i];let min=i;
    for(let j=1;j<=b.length;j++){
      const v=Math.min(row[j]+1,next[j-1]+1,row[j-1]+(a[i-1]==='?'||a[i-1]===b[j-1]?0:1));
      next.push(v);if(v<min)min=v;
    }
    if(min>k)return k+1;
    row=next;
  }
  return row[b.length];
}
function bestFor(reads,p,k){
  let best=null;
  for(const r of reads){const d=distance(r.sym,p.code,k);if(d<=k&&(!best||d<best.d||(d===best.d&&r.used.length<best.r.used.length)))best={d,r,p};}
  return best;
}
const rank=(a,b)=>a.d-b.d||(a.usedCount||0)-(b.usedCount||0)||a.z-b.z;
const preferred=list=>{if(!list.length)return list;const d=list[0].d,cost=Math.min(...list.filter(x=>x.d===d).map(x=>x.usedCount||0));return list.filter(x=>x.d===d&&(x.usedCount||0)===cost);};

function searchShatr(reads){
  const all=buildPatterns();let compared=0;
  for(let k=0;k<=64;k=k?k*2:1){
    const by=new Map();
    for(const p of all){
      if(!reads.some(r=>Math.abs(r.sym.length-p.code.length)<=k))continue;
      compared++;
      const h=bestFor(reads,p,k);if(!h)continue;
      const item={...h,z:p.z+(p.pos==='تصريع'?0.5:0),usedCount:h.r.used.length,bahr:p.bahr,type:p.type},key=p.bahr+p.type,old=by.get(key);
      if(!old||rank(item,old)<0)by.set(key,item);
    }
    if(by.size){const list=preferred([...by.values()].sort(rank));return {list,k,compared,total:all.length};}
  }
  return null;
}

function searchVerseForMeter(reads1,reads2,meterKey){
  const all=buildPatterns().filter(p=>(p.bahr+'|'+p.type)===meterKey);
  if(!all.length)return null;
  let compared=0;
  for(let k=0;k<=64;k=k?k*2:1){
    const sadr=new Map(),ajz=new Map();
    const put=(map,key,h)=>{const old=map.get(key);if(!old||rank(h,old)<0)map.set(key,h);};
    for(const p of all){
      if(p.pos==='شطر')continue;
      const reads=p.pos==='ضرب'?reads2:reads1;
      compared++;
      const h=bestFor(reads,p,k);if(!h)continue;
      h.z=p.z;h.usedCount=h.r.used.length;
      put(p.pos==='ضرب'?ajz:sadr,p.pair,h);
      if(p.pos==='تصريع'){
        const h2=bestFor(reads2,p,k);
        if(h2){h2.z=p.z;h2.usedCount=h2.r.used.length;put(ajz,p.pair,h2);}
      }
    }
    const by=new Map();
    for(const [pair,a] of sadr){
      const b=ajz.get(pair);if(!b||a.d+b.d>k)continue;
      put(by,pair,{d:a.d+b.d,usedCount:(a.usedCount||0)+(b.usedCount||0),z:a.z+b.z,bahr:a.p.bahr,type:a.p.type,s1:a,s2:b});
    }
    if(by.size){const list=preferred([...by.values()].sort(rank));return {list,k,compared,total:all.length};}
  }
  return null;
}
function searchVerse(reads1,reads2){
  const all=buildPatterns();let compared=0;
  for(let k=0;k<=64;k=k?k*2:1){
    const sadr=new Map(),ajz=new Map();
    const put=(map,key,h)=>{const o=map.get(key);if(!o||rank(h,o)<0)map.set(key,h);};
    for(const p of all){
      if(p.pos==='شطر')continue;
      const reads=p.pos==='ضرب'?reads2:reads1;
      compared++;
      const h=bestFor(reads,p,k);if(!h)continue;
      h.z=p.z;h.usedCount=h.r.used.length;
      put(p.pos==='ضرب'?ajz:sadr,p.pair,h);
      if(p.pos==='تصريع'){const h2=bestFor(reads2,p,k);if(h2){h2.z=p.z;h2.usedCount=h2.r.used.length;put(ajz,p.pair,h2);}}
    }
    const by=new Map();
    for(const [pair,a] of sadr){
      const b=ajz.get(pair);if(!b||a.d+b.d>k)continue;
      put(by,a.p.bahr+a.p.type,{d:a.d+b.d,z:a.z+b.z,bahr:a.p.bahr,type:a.p.type,s1:a,s2:b});
    }
    if(by.size){const list=preferred([...by.values()].sort(rank));return {list,k,compared,total:all.length};}
  }
  return null;
}

function align(sym,feet){
  const pat=feet.map(f=>f.code).join(''),n=sym.length,m=pat.length;
  const D=Array.from({length:n+1},(_,i)=>Array.from({length:m+1},(_,j)=>i?(j?0:i):j));
  for(let i=1;i<=n;i++)for(let j=1;j<=m;j++)D[i][j]=Math.min(D[i-1][j]+1,D[i][j-1]+1,D[i-1][j-1]+(sym[i-1]==='?'||sym[i-1]===pat[j-1]?0:1));
  const owner=[];feet.forEach((f,fi)=>{for(let x=0;x<f.code.length;x++)owner.push(fi);});
  const got=feet.map(()=>''),badFoot=new Set(),badSym=new Set();
  let i=n,j=m;
  while(i||j){
    const same=i&&j&&(sym[i-1]==='?'||sym[i-1]===pat[j-1]);
    if(i&&j&&D[i][j]===D[i-1][j-1]+(same?0:1)){const f=owner[j-1];got[f]=sym[i-1]+got[f];if(!same){badFoot.add(f);badSym.add(i-1);}i--;j--;}
    else if(i&&D[i][j]===D[i-1][j]+1){const f=owner[Math.max(0,j-1)];got[f]=sym[i-1]+got[f];badFoot.add(f);badSym.add(i-1);i--;}
    else{badFoot.add(owner[j-1]);badSym.add(Math.min(i,n-1));j--;}
  }
  return {got,badFoot,badSym};
}

function completions(reads){
  const out=new Map();
  for(const p of buildPatterns())for(const r of reads){
    if(r.sym.length>=p.code.length)continue;
    if([...r.sym].every((x,i)=>x==='?'||x===p.code[i])&&!out.has(p.bahr+p.type))out.set(p.bahr+p.type,{p,rest:p.code.slice(r.sym.length)});
  }
  return [...out.values()];
}
/* مواضع نقص التشكيل: الكلمة كما كُتبت وحروفها غير المشكولة */
function missingMarks(text){
  const out=[];
  parseText(text).forEach((w,i)=>{
    const letters=wordUnits(normalizeWord(w,i===0)).filter(u=>u.s==='?').map(u=>u.ch);
    if(letters.length)out.push({word:w.map(l=>l.base+l.marks.join('')).join(''),letters});
  });
  return out;
}
/* بحر القصيدة: أكثر بحر يصح عليه عدد من الأبيات */
function poemMeter(pairs){
  const tally=new Map();
  for(const [r1,r2] of pairs){
    if([...r1,...r2].some(r=>r.sym.includes('?')))continue;
    const res=searchVerse(r1,r2);if(!res)continue;
    for(const x of res.list){
      if(x.d)continue;
      const key=x.bahr+'|'+x.type,t=tally.get(key)||{key,bahr:x.bahr,type:x.type,n:0,z:0};
      t.n++;t.z+=x.z;tally.set(key,t);
    }
  }
  return [...tally.values()].sort((a,b)=>b.n-a.n||a.z-b.z)[0]||null;
}

const isSakin=(l)=>{
  if(!l||!l.marks)return false;
  if(l.marks.includes(SUKUN))return true;
  if('اوىي'.includes(l.base)){
    return !l.marks.some(m=>HARAKAT.includes(m)||TANWIN.includes(m)||m===SHADDA);
  }
  return false;
};

function analyzeQafiyaEnd(aajzText,rawiOverride=new Map()){
  if(!aajzText)return null;
  const words=parseText(aajzText);
  if(!words.length)return null;
  const rawWord=words[words.length-1];
  const L=rawWord.map(l=>({base:l.base,marks:l.marks.slice()}));
  if(!L.length)return null;

  const getVowel=l=>{
    if(!l||!l.marks)return null;
    if(l.marks.includes(FATHA)||l.marks.includes(FATHATAN))return 'fatha';
    if(l.marks.includes(DAMMA)||l.marks.includes(DAMMATAN))return 'damma';
    if(l.marks.includes(KASRA)||l.marks.includes(KASRATAN))return 'kasra';
    if(l.marks.includes(SUKUN))return 'sukun';
    return null;
  };

  const wordKey=L.map(l=>l.base).join('');
  const override=rawiOverride.get(wordKey);

  const result={rawi:null,rawiVowel:null,wasl:null,khuruj:null,radf:null,taasis:null,dakhil:null,
    word:wordKey,rawiIdx:null,hadhw:null,tawjih:null,ishbaa:null,hasUncertainty:false,uncertaintyInfo:null};

  let i=L.length-1;
  const haraka=l=>!!l&&['fatha','damma','kasra'].includes(getVowel(l));
  const bare=l=>!!l&&!l.marks.some(m=>HARAKAT.includes(m)||TANWIN.includes(m)||m===SHADDA);
  const ask=letter=>{result.hasUncertainty=true;result.uncertaintyInfo={type:'wasl',letter,position:i};return override==='rawi';};
  const setRawi=()=>{result.rawi=L[i].base;result.rawiVowel=getVowel(L[i]);result.rawiIdx=i;i--;};

  /* ألف التفريق لا تُعدّ */
  if(i>=2&&L[i].base==='ا'&&bare(L[i])&&L[i-1].base==='و'&&bare(L[i-1]))i--;
  /* الخروج: مدّ بعد هاء وصل متحركة */
  if(i>=2&&'اوىي'.includes(L[i].base)&&bare(L[i])&&L[i-1].base==='ه'&&haraka(L[i-1])&&haraka(L[i-2])){result.khuruj=L[i].base;i--;}

  if(i>=0&&L[i].base==='ه'){
    /* الهاء لا تكون رويًّا إلا إذا سبقها ردف صحيح */
    const prev=L[i-1],beforePrev=L[i-2];
    const hasRadfBeforeHaa=!!prev&&bare(prev)&&(
      prev.base==='ا'||
      (('وي'.includes(prev.base))&&haraka(beforePrev))
    );
    if(hasRadfBeforeHaa)setRawi();
    else{result.wasl='ه';i--;}
  }else if(i>=1){
    const c=L[i],pv=getVowel(L[i-1]);
    const madd=bare(c)&&!c.marks.includes(SUKUN)&&(c.base==='ا'||c.base==='ى'||(c.base==='و'&&pv==='damma')||(c.base==='ي'&&pv==='kasra'));
    /* الألف المقصورة والواو والياء: وصل، ولك أن تختارها رويًّا */
    if(madd){if(c.base!=='ا'&&ask(c.base))setRawi();else{result.wasl=c.base;i--;}}
  }
  if(!result.rawi&&i>=0)setRawi();
  if(result.rawi&&!result.wasl&&result.rawiVowel&&result.rawiVowel!=='sukun'){
    result.wasl={fatha:'ا',damma:'و',kasra:'ي'}[result.rawiVowel]||null;
  }

  /* الردف: ألف، أو واو وياء ساكنة (مدًّا أو لينًا) */
  if(result.rawi&&i>=0){
    const prev=L[i];
    if(bare(prev)&&(prev.base==='ا'||('وي'.includes(prev.base)&&haraka(L[i-1])))){result.radf=prev.base;if(prev.base!=='ا')result.hadhw=getVowel(L[i-1]);i--;}
  }
  if(result.rawi&&!result.radf&&i>=1){
    const dakhil=L[i],alif=L[i-1];
    if(alif.base==='ا'&&bare(alif)&&haraka(dakhil)){result.taasis='ا';result.dakhil=dakhil.base;result.ishbaa=getVowel(dakhil);}
  }
  if(result.rawiVowel==='sukun'&&!result.radf&&!result.taasis){
    const v=getVowel(L[result.rawiIdx-1]);if(v!=='sukun')result.tawjih=v;
  }
  return result;
}

function compareQafiyas(qafiyas){
  const issues=[];
  const valid=qafiyas.filter(q=>q&&q.rawi);
  if(valid.length<2)return issues;
  const rawiSet=new Set(),vowelSet=new Set(),radfSet=new Set(),taasisSet=new Set();
  for(const q of valid){
    rawiSet.add(q.rawi);
    if(q.rawiVowel&&q.rawiVowel!=='sukun')vowelSet.add(q.rawiVowel);
    if(q.radf)radfSet.add(q.radf);
    taasisSet.add(q.taasis?'yes':'no');
  }
  if(rawiSet.size>1)issues.push({type:'اختلاف الروي',detail:'الروي مختلف: '+[...rawiSet].join(' / '),severity:'error'});
  if(vowelSet.has('damma')&&vowelSet.has('kasra'))issues.push({type:'الإقواء',detail:'اختلاف المجرى بين الضم والكسر',severity:'error'});
  if(vowelSet.has('fatha')&&(vowelSet.has('damma')||vowelSet.has('kasra')))issues.push({type:'الإصراف',detail:'اختلاف المجرى بالفتح مع غيره',severity:'error'});
  if(radfSet.size&&valid.some(q=>!q.radf))issues.push({type:'سناد الردف',detail:'الردف موجود في بعض الأبيات ومفقود في غيرها',severity:'error'});
  if(radfSet.size>1){
    const arr=[...radfSet];
    const isWawYa=arr.every(r=>r==='و'||r==='ي');
    issues.push({type:'سناد الردف',detail:isWawYa?'تعاقب الواو والياء ردفًا (مقبول عند بعضهم)':'الردف مختلف: '+arr.join(' / '),severity:isWawYa?'warning':'error'});
  }
  if(taasisSet.size>1)issues.push({type:'سناد التأسيس',detail:'التأسيس موجود في بعض الأبيات ومفقود في غيرها',severity:'error'});
  const vowels=key=>new Set(valid.map(q=>q[key]).filter(v=>v&&v!=='sukun'));
  const mixed=set=>set.has('fatha')&&set.size>1;
  if(mixed(vowels('hadhw')))issues.push({type:'سناد الحذو',detail:'اختلاف حركة ما قبل الردف بالفتح مع غيره',severity:'error'});
  if(mixed(vowels('tawjih')))issues.push({type:'سناد التوجيه',detail:'اختلاف حركة ما قبل الروي المقيد بالفتح مع غيره (عابه الخليل، ولم يره الأخفش سنادًا)',severity:'warning'});
  const ishbaa=vowels('ishbaa');
  if(ishbaa.size>1)issues.push({type:'سناد الإشباع',detail:'اختلاف حركة الدخيل',severity:mixed(ishbaa)?'error':'warning'});
  for(let i=0;i<valid.length;i++){
    for(let j=i+1;j<Math.min(valid.length,i+8);j++){
      if(valid[i].word===valid[j].word){
        issues.push({type:'الإيطاء (محتمل)',detail:'تكرار «'+valid[i].word+'» بين البيتين '+(i+1)+' و'+(j+1),severity:'warning'});
      }
    }
  }
  return issues;
}

const LETTER_NAMES={
  'ا':'الألف','ب':'الباء','ت':'التاء','ث':'الثاء','ج':'الجيم','ح':'الحاء','خ':'الخاء',
  'د':'الدال','ذ':'الذال','ر':'الراء','ز':'الزاي','س':'السين','ش':'الشين','ص':'الصاد',
  'ض':'الضاد','ط':'الطاء','ظ':'الظاء','ع':'العين','غ':'الغين','ف':'الفاء','ق':'القاف',
  'ك':'الكاف','ل':'اللام','م':'الميم','ن':'النون','ه':'الهاء','و':'الواو','ي':'الياء',
  'ى':'الألف المقصورة','ء':'الهمزة'
};
function letterName(ch){return LETTER_NAMES[ch]||ch;}

function detectAutoRawi(qafiyas){
  const counts={};
  for(const q of qafiyas){
    if(q&&q.rawi)counts[q.rawi]=(counts[q.rawi]||0)+1;
  }
  let best=null,bestCount=0;
  for(const [letter,count] of Object.entries(counts)){
    if(count>bestCount){best=letter;bestCount=count;}
  }
  if(!best)return null;
  return {letter:best,count:bestCount,total:qafiyas.length};
}

function checkTaasisAny(qafiyas){
  const valid=qafiyas.filter(q=>q&&q.rawi);
  if(!valid.length)return null;
  const withTaasis=valid.filter(q=>q.taasis);
  if(!withTaasis.length)return null;
  return {
    present:true,
    all:withTaasis.length===valid.length,
    count:withTaasis.length,
    total:valid.length
  };
}

function checkMaqsurah(qafiyas){
  if(qafiyas.length<2)return null;
  let allAlif=true;
  const beforeLetters=new Set();
  for(const q of qafiyas){
    if(!q||!q.word)return null;
    const w=q.word;
    const last=w[w.length-1];
    if(last!=='ا'&&last!=='ى'){allAlif=false;break;}
    if(w.length>=2)beforeLetters.add(w[w.length-2]);
  }
  if(allAlif&&beforeLetters.size>1)return {rawi:'ا'};
  return null;
}

function checkLuzum(qafiyas){
  const v=qafiyas.filter(q=>q&&q.rawi&&q.rawiIdx!=null);
  if(v.length<2||new Set(v.map(q=>q.rawi)).size>1)return null;
  /* ما قبل الروي، أو ما قبل الردف؛ فالردف والتأسيس واجبان وليسا لزومًا */
  const found=[];
  for(let k=1;;k++){
    const at=v.map(q=>q.rawiIdx-(q.radf?1:0)-k);
    if(at.some(i=>i<0))break;
    const set=new Set(v.map((q,n)=>q.word[at[n]]));
    if(set.size>1||(v.some(q=>q.taasis)&&set.has('ا')))break;
    found.unshift([...set][0]);
  }
  return found.length?{letter:found.join('، ')}:null;
}


window.SamtProsody=Object.freeze({FATHA,DAMMA,KASRA,FATHATAN,DAMMATAN,KASRATAN,SHADDA,SUKUN,DAGGER,HARAKAT,TANWIN,ALL_DIAC,TV,SUN,vow,voiced,isAlef,parseText,DAGGER_WORDS,addHiddenLetters,normalizeWord,wordUnits,readings,F,FUL,MAF,MUS,FAI,FAT,MFT,MTF,MFU,MTD,FAT2,KHM,METERS,buildPatterns,distance,bestFor,rank,searchShatr,searchVerseForMeter,searchVerse,align,completions,missingMarks,poemMeter,isSakin,analyzeQafiyaEnd,compareQafiyas,LETTER_NAMES,letterName,detectAutoRawi,checkTaasisAny,checkMaqsurah,checkLuzum});
