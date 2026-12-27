
(function(){
'use strict';
const {FATHA,DAMMA,KASRA,FATHATAN,DAMMATAN,KASRATAN,SHADDA,SUKUN,DAGGER,HARAKAT,TANWIN,ALL_DIAC,TV,SUN,vow,voiced,isAlef,parseText,DAGGER_WORDS,addHiddenLetters,normalizeWord,wordUnits,readings,F,FUL,MAF,MUS,FAI,FAT,MFT,MTF,MFU,MTD,FAT2,KHM,METERS,buildPatterns,distance,bestFor,rank,searchShatr,searchVerseForMeter,searchVerse,align,completions,missingMarks,poemMeter,isSakin,analyzeQafiyaEnd,compareQafiyas,LETTER_NAMES,letterName,detectAutoRawi,checkTaasisAny,checkMaqsurah,checkLuzum}=window.SamtProsody;
/* ===== العرض ===== */
let syllabicMode=false;
let viewMode='shatr';
let bahrOn=true;
const $=id=>document.getElementById(id),inputEl=$('input'),resultEl=$('result');
let lastAnalysisFeedback=null,lastWriteFeedback=null;
let analysisRequested=false,analysisTimer=null;
function progressMarkup(value,label,detail){
  const circumference=314.16,offset=circumference*(1-value/100);
  return '<div class="progress-panel"><div class="progress-ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="progress-track" cx="60" cy="60" r="50"/><circle class="progress-value" cx="60" cy="60" r="50" style="stroke-dasharray:'+circumference+';stroke-dashoffset:'+offset+'"/></svg><span>'+value+'%</span></div><div class="progress-copy"><strong>'+label+'</strong><span>'+detail+'</span></div></div>';
}
function startStateMarkup(title,detail){
  return '<div class="start-state"><span class="start-state-mark">س</span><strong>'+title+'</strong><span>'+detail+'</span></div>';
}
function feedbackMarkup(state,label){
  if(!state)return '';
  return '<div class="result-feedback '+(state==='success'?'is-success':'is-error')+'">'+(state==='success'?'✓ الوزن مطابق':(label||'غلط — الوزن غير مطابق'))+'</div>';
}
function errorLabel(){
  const bad=[...resultEl.querySelectorAll('.agree-no')].map(e=>e.textContent);
  const incomplete=t=>t.includes('النتيجة أولية');
  const rawi=t=>t.includes('اختلاف الروي');
  if(bad.some(t=>!incomplete(t)&&!rawi(t)))return 'غلط — الوزن غير مطابق';
  if(bad.some(rawi))return 'غلط — الروي مختلف';
  return 'غلط — لم يكتمل الفحص، راجع الملاحظات';
}
function signalFeedback(state,kind){
  if(!state)return;
  const previous=kind==='analysis'?lastAnalysisFeedback:lastWriteFeedback;
  if(previous===state&&state!=='error')return;
  if(kind==='analysis')lastAnalysisFeedback=state;else lastWriteFeedback=state;
  const target=kind==='analysis'?resultEl:$('write-result');
  const visual=target&&target.querySelector('.result-feedback');
  if(visual)visual.classList.add(state==='success'?'feedback-pulse':'feedback-shake');
  if(state==='error'&&typeof navigator!=='undefined'&&typeof navigator.vibrate==='function')navigator.vibrate([45,35,45]);
}
function analysisFeedbackState(){
  const no=resultEl.querySelector('.agree-no, .note, .hint');
  const yes=resultEl.querySelector('.agree-yes');
  return no?'error':yes?'success':null;
}

function addCorners(){
  const NS='http://www.w3.org/2000/svg';
  const mkPath=d=>{const p=document.createElementNS(NS,'path');p.setAttribute('d',d);
    p.setAttribute('fill','none');p.setAttribute('stroke','#9E1B32');p.setAttribute('stroke-width','1.4');return p;};
  document.querySelectorAll('.btn').forEach(b=>{
    if(b.querySelector('.corner'))return;
    ['tl','tr','bl','br'].forEach(cn=>{
      const s=document.createElementNS(NS,'svg');
      s.setAttribute('class','corner '+cn);
      s.setAttribute('viewBox','0 0 24 24');
      s.setAttribute('aria-hidden','true');
      s.appendChild(mkPath('M1 23V9H4Q4 4 9 4V1H23'));
      s.appendChild(mkPath('M5 15Q5 5 15 5C10 6 8 9 9 11S12 12 11 9'));
      b.insertBefore(s,b.firstChild);
    });
  });
}
addCorners();

const esc=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
function missingText(text){
  const m=missingMarks(text);
  if(!m.length)return 'التشكيل ناقص';
  return 'ينقص التشكيل: '+m.map(x=>'«'+esc(x.word)+'» ('+x.letters.map(esc).join('، ')+')').join('، ');
}
function fmt(code){
  if(String(code).includes('?'))return 'التوثيق ناقص';
  if(!syllabicMode)return code;
  return code.split('/o').join('–').split('/').join('ب').split('o').join('ه');
}
const block=(label,body,cls)=>'<div class="block '+(cls||'')+'"><div class="label">'+label+'</div>'+body+'</div>';
const PARTS=[['////o','فاصلة كبرى','fasila'],['///o','فاصلة صغرى','fasila'],['//o','وتد مجموع','watad'],['/o/','وتد مفروق','watad'],['/o','سبب خفيف','sabab'],['//','سبب ثقيل','sabab']];
function parts(code){
  const memo={};
  const go=i=>{
    if(i>=code.length)return {n:0,list:[]};
    if(memo[i])return memo[i];
    let best={n:go(i+1).n,list:[[code[i],'زائد','other'],...go(i+1).list]};
    for(const p of PARTS)if(code.startsWith(p[0],i)){const r=go(i+p[0].length);if(p[0].length+r.n>best.n)best={n:p[0].length+r.n,list:[p,...r.list]};}
    return memo[i]=best;
  };
  return '<div class="parts"><div class="parts-list">'+go(0).list.map(p=>'<div class="part '+p[2]+'"><div class="part-name">'+p[1]+'</div><div class="part-code" dir="ltr">'+fmt(p[0])+'</div></div>').join('')+'</div></div>';
}
function writing(reading,bad){
  const badUnits=new Set([...bad].map(i=>reading.map[i]));
  const kept=new Set(reading.map);
  return '<div class="prosodic">'+reading.units.map((u,i)=>{
    if(u.opt&&!kept.has(i))return '';
    const v=u.s==='o'?SUKUN:(u.v||'');
    const cls=u.s==='?'||badUnits.has(i)?'unk':u.s==='o'?'sakin':'moving';
    return '<span class="'+cls+'">'+u.ch+v+'</span>';
  }).join('')+'</div>';
}
function buildProsodyAudioIntervals(symbols){
  const parts=Array.isArray(symbols)?symbols:[symbols];
  const intervals=[];
  for(let partIndex=0;partIndex<parts.length;partIndex++){
    const code=String(parts[partIndex]||'');
    if(!code||code.includes('?'))return null;
    const hits=[];
    for(let i=0;i<code.length;i++){
      if(code[i]==='/'){
        const long=code[i+1]==='o';
        hits.push(long?305:170);
        if(long)i++;
      }else if(code[i]==='o'){
        if(hits.length)hits[hits.length-1]=305;
        else hits.push(305);
      }
    }
    if(!hits.length)return null;
    if(partIndex<parts.length-1)hits[hits.length-1]+=(partIndex%2===0?190:520);
    intervals.push(...hits);
  }
  return intervals;
}
function audioButton(label,symbols){
  const list=(Array.isArray(symbols)?symbols:[symbols]).filter(Boolean);
  if(!list.length||list.some(code=>String(code).includes('?')))
    return '<div class="note audio-note">أكمل التشكيل حتى يمكن تحويل التقطيع الفعلي إلى إيقاع.</div>';
  return '<div class="prosody-audio-row"><button type="button" class="btn prosody-audio-btn" data-samt-audio="'+esc(JSON.stringify(list))+'"><span class="btn-label">'+label+'</span></button></div>';
}
async function playProsodyAudio(symbols,button){
  const label=button.querySelector('.btn-label')?.textContent||button.textContent;
  const intervals=buildProsodyAudioIntervals(symbols);
  if(!intervals){alert('لا يمكن توليد الإيقاع قبل اكتمال التقطيع والتشكيل.');return;}
  button.disabled=true;
  if(button.querySelector('.btn-label'))button.querySelector('.btn-label').textContent='يُشغَّل الإيقاع…';
  else button.textContent='يُشغَّل الإيقاع…';
  try{
    const native=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.SamtAudio;
    if(native&&native.playPattern){
      await native.playPattern({intervals});
    }else{
      const AudioContextClass=window.AudioContext||window.webkitAudioContext;
      if(!AudioContextClass)throw new Error('تشغيل الصوت غير مدعوم في هذا الجهاز.');
      const context=new AudioContextClass();
      await context.resume();
      let at=context.currentTime+0.035;
      intervals.forEach(delay=>{
        const body=context.createOscillator(),bodyGain=context.createGain();
        body.type='sine';
        body.frequency.setValueAtTime(148,at);
        body.frequency.exponentialRampToValueAtTime(72,at+0.058);
        bodyGain.gain.setValueAtTime(0.42,at);
        bodyGain.gain.exponentialRampToValueAtTime(0.001,at+0.075);
        body.connect(bodyGain);bodyGain.connect(context.destination);
        body.start(at);body.stop(at+0.08);
        const click=context.createOscillator(),clickGain=context.createGain();
        click.type='sine';
        click.frequency.setValueAtTime(615,at);
        click.frequency.exponentialRampToValueAtTime(210,at+0.025);
        clickGain.gain.setValueAtTime(0.18,at);
        clickGain.gain.exponentialRampToValueAtTime(0.001,at+0.032);
        click.connect(clickGain);clickGain.connect(context.destination);
        click.start(at);click.stop(at+0.035);
        at+=delay/1000;
      });
      await new Promise(resolve=>setTimeout(resolve,intervals.reduce((sum,n)=>sum+n,0)+120));
      await context.close();
    }
  }catch(error){
    console.error(error);
    alert('تعذر تشغيل الإيقاع. '+(error&&error.message?error.message:''));
  }finally{
    button.disabled=false;
    if(button.querySelector('.btn-label'))button.querySelector('.btn-label').textContent=label;
    else button.textContent=label;
  }
}
function selectedShatrSymbol(text){
  const reads=readings(text),found=searchShatr(reads);
  return found&&found.list[0]&&found.list[0].r?found.list[0].r.sym:(reads[0]?reads[0].sym:'');
}
function selectedBaytSymbols(bayt,meter){
  const r1=readings(bayt.sadr),r2=readings(bayt.ajz);
  let found=searchVerse(r1,r2);
  if(meter){
    const same=searchVerseForMeter(r1,r2,meter.key);
    if(same&&same.list[0]&&same.list[0].d===0)found=same;
  }
  if(found&&found.list[0]&&found.list[0].s1&&found.list[0].s2)
    return [found.list[0].s1.r.sym,found.list[0].s2.r.sym];
  return [selectedShatrSymbol(bayt.sadr),selectedShatrSymbol(bayt.ajz)];
}

function shatrView(hit,includeAudio=true){
  const {r,p}=hit,a=align(r.sym,p.feet);
  let h=block('الكتابة العروضية',writing(r,a.badSym)+'<div class="sym-row" dir="ltr">'+fmt(r.sym)+'</div>'+
    '<div class="analysis-legend"><span><i></i> المتحرك</span><span><i class="sakin"></i> الساكن</span><span><i class="bad"></i> موضع اختلاف الوزن أو نقص التشكيل</span></div>'+
    (r.sym.includes('?')?'<div class="note">الأحمر هنا يدل على حرف يحتاج إلى تشكيل.</div>':'')+
    (a.badSym.size?'<div class="note">الأحمر في الكتابة العروضية يحدد موضع الاختلاف عن قالب البحر.</div>':''));
  h+=block('التفعيلات على قالب البحر','<div class="feet">'+p.feet.map((f,i)=>{
    const end=i===p.feet.length-1,role=end?(p.pos==='تصريع'?'ضرب (تصريع)':p.pos==='شطر'?'ضرب':p.pos):'حشو';
    const bad=a.badFoot.has(i),actual=fmt(a.got[i]||'');
    const detail='التفعيلة الأصلية: '+f.form+' · صورتها المقطعية: '+fmt(f.code)+' · الموقع: '+role+
      (a.got[i]?' · المقروء في النص: '+actual:' · لم يقابلها مقطع واضح في النص')+
      (bad?' · يوجد اختلاف في هذا الموضع؛ راجع الكتابة العروضية أعلاه.':' · لم يظهر اختلاف في هذه التفعيلة.');
    return '<div class="foot '+(end?'role-arud':'role-hashw')+'"'+(bad?' style="border-color:var(--err)"':'')+'>'+
      '<div class="fsym" dir="ltr">'+fmt(f.code)+'</div><div class="fform">'+esc(f.form)+'</div>'+
      '<div class="fvar">'+role+' · '+esc(f.ch)+'</div>'+
      (bad?'<div class="note">المقروء: <span dir="ltr">'+(actual||'∅')+'</span></div>':'')+parts(f.code)+
      '<button type="button" class="foot-info-toggle" aria-expanded="false" data-foot-toggle="'+i+'">تفصيل التفعيلة</button>'+
      '<div class="foot-detail" data-foot-detail="'+i+'">'+esc(detail)+'</div></div>';
  }).join('')+'</div>');
  if(includeAudio)h+=audioButton('سماع الشطر',[r.sym]);
  if(r.used.length)h+=block('القواعد المطبقة',r.used.map(x=>'<span class="rule-tag used">'+x+'</span>').join(' '));
  return h;
}
function header(title,res,complete=true){
  const best=res.list[0];
  if(!complete){
    const h='<div class="agree-no">النتيجة أولية وليست حكمًا: أقرب احتمال هو '+best.bahr+' ('+best.type+'). أكمل التشكيل قبل اعتماد البحر.</div>';
    return block('احتمال غير مؤكد',h,'');
  }
  let h='<div class="bahr-main"><div class="bahr-name">'+best.bahr+' <span class="bahr-meta">('+best.type+')</span></div></div>';
  h+=best.d===0?'<div class="agree-yes">✓ مطابق للوزن</div>':'<div class="agree-no">⚠ أقرب وزن، وبينه وبين المقروء '+best.d+' من المواضع</div>';
  h+='<div class="stats-line">بحث المضاعفة: وقف عند سماحية '+res.k+' · '+res.compared+' مقارنة</div>';
  const ties=res.list.slice(1,4);
  if(ties.length)h+='<div class="cands">'+ties.map(x=>'<div class="cand"><span class="nm">'+x.bahr+' ('+x.type+')</span><span class="vr">أخطاء '+x.d+'</span></div>').join('')+'</div>';
  return block(title,h,'bahr-verified');
}

function single(reads,text,includeAudio=true){
  const res=searchShatr(reads);if(!res)return '<div class="hint">تعذّر التعرف على الوزن</div>';
  let h=text&&missingMarks(text).length?'<div class="note">'+missingText(text)+'</div>':'';
  if(res.list[0].d){
    const c=completions(reads);
    if(c.length)h+=block('إن كان الشطر لم يكتمل','<div class="cands">'+c.slice(0,6).map(x=>'<div class="cand"><span class="nm">'+x.p.bahr+' ('+x.p.type+')</span><span class="code" dir="ltr">'+fmt(x.rest)+'</span></div>').join('')+'</div>');
  }
  if(!bahrOn)return block('الكتابة العروضية',writing(res.list[0].r,[])+'<div class="sym-row" dir="ltr">'+fmt(res.list[0].r.sym)+'</div>')+(includeAudio?audioButton('سماع الشطر',[res.list[0].r.sym]):'');
  return h+header('البحر',res,!reads.some(r=>r.sym.includes('?')))+shatrView(res.list[0],includeAudio);
}

/* ============ المرحلة 2: القافية ============ */
const KEY_RAWI='samt:rawi';
const rawiOverride=new Map((()=>{
  try{const a=JSON.parse(localStorage.getItem(KEY_RAWI));return Array.isArray(a)?a:[];}catch(e){return [];}
})());
function saveRawiChoices(){try{localStorage.setItem(KEY_RAWI,JSON.stringify([...rawiOverride]));}catch(e){}}

function renderQafiyaCard(qafiya,issues){
  if(!qafiya)return '';
  const harakaName={fatha:'الفتح',damma:'الضم',kasra:'الكسر',sukun:'مقيد (ساكن)'};
  const majraText=qafiya.rawiVowel?(harakaName[qafiya.rawiVowel]||qafiya.rawiVowel):'غير محدد';
  let html='<div class="block qafiya-block"><div class="label">القافية</div>';
  html+='<div class="qafiya-elements">';
  const items=[
    ['الروي',qafiya.rawi||'غير محدد'],
    ['المجرى',majraText],
    ['الوصل',qafiya.wasl||'—'],
    ['الخروج',qafiya.khuruj||'—'],
    ['الردف',qafiya.radf||'—'],
    ['التأسيس',qafiya.taasis||'—'],
    ['الدخيل',qafiya.dakhil||'—']
  ];
  for(const [name,val] of items){
    html+='<div class="qafiya-element"><span class="qafiya-name">'+esc(name)+'</span><span class="qafiya-val">'+esc(val)+'</span></div>';
  }
  html+='</div>';
  if(qafiya.hasUncertainty&&qafiya.uncertaintyInfo){
    const info=qafiya.uncertaintyInfo;
    const override=rawiOverride.get(qafiya.word);
    if(!override){
      html+='<div class="qafiya-uncertain"><strong>اختر: روي أم وصل</strong><br>';
      html+='<button class="qafiya-choice" data-word="'+esc(qafiya.word)+'" data-choice="wasl">'+esc(info.letter)+' وصل</button>';
      html+='<button class="qafiya-choice" data-word="'+esc(qafiya.word)+'" data-choice="rawi">'+esc(info.letter)+' روي</button>';
      html+='</div>';
    }else{
      html+='<div class="qafiya-uncertain">المختار: «'+esc(info.letter)+'» '+(override==='rawi'?'روي':'وصل')+
        ' <button class="qafiya-choice" data-word="'+esc(qafiya.word)+'" data-choice="reset">إلغاء الاختيار</button></div>';
    }
  }
  if(issues&&issues.length){
    html+='<div class="qafiya-issues"><div class="label">تنبيهات القافية</div>';
    for(const iss of issues)html+='<div class="qafiya-issue '+iss.severity+'"><strong>'+esc(iss.type)+':</strong> '+esc(iss.detail)+'</div>';
    html+='</div>';
  }else if(issues&&issues.length===0){
    html+='<div class="qafiya-ok">✓ لا اختلافات بين الأبيات</div>';
  }
  html+='</div>';
  return html;
}

function meterSummary(bayts,meter){
  if(!meter)return '<div class="note">تعذر تحديد بحر القصيدة: أكمل التشكيل أو راجع الوزن</div>';
  const off=[],short=[];
  bayts.forEach((b,i)=>{
    if(missingMarks(b.sadr).length||missingMarks(b.ajz).length){short.push(i+1);return;}
    const r=searchVerseForMeter(readings(b.sadr),readings(b.ajz),meter.key);
    if(!r||r.list[0].d)off.push(i+1);
  });
  let h='<div class="poem-rawi-sentence">بحر القصيدة: '+meter.bahr+' ('+meter.type+')</div>';
  if(off.length)h+='<div class="agree-no">⚠ أبيات خارج البحر: '+off.join('، ')+'</div>';
  if(short.length)h+='<div class="note">أبيات لم يُحكم عليها لنقص التشكيل: '+short.join('، ')+'</div>';
  if(!off.length&&!short.length)h+='<div class="agree-yes">✓ الأبيات كلها على البحر</div>';
  return h;
}
function buildPoemSummary(bayts,qafiyas,meter){
  let h='<div class="block poem-summary"><div class="label">تحليل القصيدة</div>';
  h+='<div class="poem-count">عدد الأبيات: '+bayts.length+'</div>';
  if(bahrOn&&bayts.length>1)h+=meterSummary(bayts,meter);

  const validQ=qafiyas.filter(q=>q&&q.rawi);
  if(!validQ.length){
    h+='<div class="note">تعذر تحديد الروي: راجع أواخر الأبيات</div></div>';
    return h;
  }

  const autoRawi=detectAutoRawi(validQ);
  if(!autoRawi){
    h+='<div class="note">تعذر تحديد الروي: راجع أواخر الأبيات</div></div>';
    return h;
  }

  const allSameRawi=autoRawi.count===validQ.length;
  const maqsurah=checkMaqsurah(qafiyas);

  if(maqsurah){
    h+='<div class="poem-rawi-sentence">قصيدة مقصورة والروي الألف</div>';
  }else{
    let sentence='الروي '+letterName(autoRawi.letter);
    const taasis=checkTaasisAny(validQ);
    if(taasis&&taasis.present){
      if(taasis.all)sentence+=' والتأسيس موجود (ألف)';
      else sentence+=' والتأسيس موجود في '+taasis.count+'/'+taasis.total+' (ألف)';
    }
    h+='<div class="poem-rawi-sentence">'+sentence+'</div>';
  }

  if(validQ.length>=2){
    h+='<div class="poem-auto-rawi">الروي التلقائي: «'+esc(autoRawi.letter)+'» ('+autoRawi.count+'/'+autoRawi.total+')</div>';
  }

  if(!allSameRawi){
    const rawis=[...new Set(validQ.map(q=>q.rawi))];
    h+='<div class="agree-no">⚠ اختلاف الروي: '+rawis.join(' / ')+'</div>';
  }

  const luzum=checkLuzum(validQ);
  if(luzum){
    h+='<div class="poem-luzum">اللوازم: حرف «'+esc(luzum.letter)+'» مع الروي</div>';
  }

  const issues=compareQafiyas(qafiyas);
  if(issues&&issues.length){
    h+='<div class="qafiya-issues">';
    for(const iss of issues){
      h+='<div class="qafiya-issue '+iss.severity+'"><strong>'+esc(iss.type)+':</strong> '+esc(iss.detail)+'</div>';
    }
    h+='</div>';
  }

  h+='</div>';
  return h;
}

/* ============ التخزين ============ */
const KEY_POEMS='samt:poems';
const KEY_POET='samt:poet';

function migrateStorage(){
  try{
    const oldNB=localStorage.getItem('samt_notebook_v1');
    if(oldNB&&!localStorage.getItem(KEY_POEMS)){
      localStorage.setItem(KEY_POEMS,oldNB);
      localStorage.removeItem('samt_notebook_v1');
    }
    const oldPoet=localStorage.getItem('samt_poet_v1');
    if(oldPoet&&!localStorage.getItem(KEY_POET)){
      localStorage.setItem(KEY_POET,oldPoet);
      localStorage.removeItem('samt_poet_v1');
    }
  }catch(e){}
}

function loadNotebook(){
  try{
    const raw=localStorage.getItem(KEY_POEMS);
    if(!raw)return [];
    const arr=JSON.parse(raw);
    return Array.isArray(arr)?arr:[];
  }catch(e){return [];}
}
function saveNotebook(arr){
  try{localStorage.setItem(KEY_POEMS,JSON.stringify(arr));return true;}
  catch(e){return false;}
}
function loadDefaultPoet(){try{return localStorage.getItem(KEY_POET)||'';}catch(e){return '';}}
function saveDefaultPoet(name){try{localStorage.setItem(KEY_POET,name);}catch(e){}}


initWriteMeterOptions();
$('open-write').addEventListener('click',openWritePage);
$('write-close').addEventListener('click',()=>$('write-page').style.display='none');
['write-meter','write-sadr','write-ajz','write-rawi','write-radf','write-taasis','write-wasl','write-khuruj'].forEach(id=>{
  $(id).addEventListener('input',renderWriteExercise);
  $(id).addEventListener('change',renderWriteExercise);
});
/* ============ صفحة القصائد المحفوظة ============ */
function renderSavedPage(){
  const list=loadNotebook();
  const container=$('saved-list');
  if(!list.length){
    container.innerHTML='<div class="nb-empty">لا توجد قصائد محفوظة</div>';
    return;
  }
  container.innerHTML=list.map(p=>{
    const meta=[];
    if(p.poet)meta.push('الشاعر: '+esc(p.poet));
    if(p.bahr)meta.push('البحر: '+esc(p.bahr));
    if(p.rawi)meta.push('الروي: '+esc(p.rawi));
    return '<div class="saved-item">'+
      '<div class="saved-info" data-open="'+esc(p.id)+'">'+
      '<div class="saved-title">'+esc(p.title||'بلا عنوان')+(p.type==='tashtir'?' · تشطير':'')+'</div>'+
      meta.map(m=>'<div class="saved-meta">'+m+'</div>').join('')+
      '</div>'+
      '<div class="saved-item-actions">'+
      '<button class="btn" data-analyze="'+esc(p.id)+'"><span class="btn-label">تحليل</span></button>'+
      '<button class="btn" data-json="'+esc(p.id)+'"><span class="btn-label">JSON</span></button>'+
      '<button class="btn" data-pdf="'+esc(p.id)+'"><span class="btn-label">كتيّب PDF</span></button>'+
      '<button class="btn" data-del="'+esc(p.id)+'"><span class="btn-label">حذف</span></button>'+
      '</div></div>';
  }).join('');
  addCorners();
}

function savedDelete(id){
  if(!confirm('تأكيد حذف القصيدة نهائيًا'))return;
  const arr=loadNotebook().filter(x=>x.id!==id);
  if(saveNotebook(arr)){
    if(editingId===id)editingId=null;
    renderSavedPage();
  }else alert('تعذر الحذف');
}

function savedSaveForm(){
  const text=inputEl.value.trim();
  if(!text){alert('النص فارغ');return;}
  const title=$('sf-title').value.trim()||'بلا عنوان';
  const poet=$('sf-poet').value.trim();
  const bahr=$('sf-bahr').value.trim();
  const rawi=$('sf-rawi').value.trim();

  const arr=loadNotebook();
  let ix=editingId?arr.findIndex(p=>p.id===editingId):-1;
  if(ix>=0&&!confirm('تحديث «'+arr[ix].title+'». اختيار الإلغاء يحفظها قصيدة جديدة.'))ix=-1;
  if(ix>=0){arr[ix]={...arr[ix],title,poet,bahr,rawi,text};}
  else{
    arr.push({id:'p'+Date.now()+Math.random().toString(36).slice(2,7),title,poet,bahr,rawi,text});
    ix=arr.length-1;
  }
  if(saveNotebook(arr)){
    editingId=arr[ix].id;
    saveDraft();
    renderSavedPage();
  }else alert('تعذر الحفظ');
}

function quickSaveCurrent(){
  const text=inputEl.value.trim();
  if(!text){alert('النص فارغ');return;}

  const all=loadNotebook(),open=all.find(p=>p.id===editingId);
  if(open&&confirm('تحديث «'+open.title+'». اختيار الإلغاء يحفظها قصيدة جديدة.')){
    open.text=text;
    alert(saveNotebook(all)?'تم التحديث':'تعذر الحفظ');
    return;
  }

  const firstLine=text.split('\n')[0].slice(0,40);
  const title=prompt('اسم القصيدة:',firstLine);
  if(title===null)return;

  let bahr='',rawi='';
  const lines=text.split(/\r?\n/).map(x=>x.trim()).filter(x=>parseText(x).length);

  if(lines.length>=2){
    const bayts=[];
    for(let i=0;i<lines.length;i+=2){
      if(lines[i+1])bayts.push({sadr:lines[i],ajz:lines[i+1]});
    }
    if(bayts.length){
      const meter=bayts.length>1?poemMeter(bayts.map(b=>[readings(b.sadr),readings(b.ajz)])):null;
      const res=meter?null:searchVerse(readings(bayts[0].sadr),readings(bayts[0].ajz));
      const top=meter||(res&&res.list[0]);
      if(top)bahr=top.bahr+' ('+top.type+')';

      const qafiyas=bayts.map(b=>analyzeQafiyaEnd(b.ajz,rawiOverride));
      const validQ=qafiyas.filter(q=>q&&q.rawi);
      const ar=detectAutoRawi(validQ);
      if(ar)rawi=ar.letter;
    }
  }

  const arr=loadNotebook();
  arr.push({
    id:'p'+Date.now()+Math.random().toString(36).slice(2,7),
    title:title||'بلا عنوان',
    poet:loadDefaultPoet(),
    bahr:bahr,
    rawi:rawi,
    text:text
  });
  if(saveNotebook(arr)){
    editingId=arr[arr.length-1].id;
    saveDraft();
    for(const k of ['title','poet','bahr','rawi'])$('sf-'+k).value=arr[arr.length-1][k]||'';
    alert('تم الحفظ');
  }else alert('تعذر الحفظ');
}

let editingId=null;

/* ============ المسودة ============ */
const KEY_DRAFT='samt:draft';
const WRITE_IDS=['write-meter','write-sadr','write-ajz','write-rawi','write-radf','write-taasis','write-wasl','write-khuruj'];
function saveDraft(){
  try{
    const write={};WRITE_IDS.forEach(id=>write[id]=$(id).value);
    localStorage.setItem(KEY_DRAFT,JSON.stringify({text:inputEl.value,editingId,viewMode,write}));
  }catch(e){}
}
function restoreDraft(){
  try{
    const d=JSON.parse(localStorage.getItem(KEY_DRAFT));if(!d)return;
    inputEl.value=d.text||'';
    if(VIEW_MODES.includes(d.viewMode)){viewMode=d.viewMode;$('verse-toggle').querySelector('.btn-label').textContent=VIEW_LABELS[viewMode];}
    editingId=d.editingId||null;
    const p=loadNotebook().find(x=>x.id===editingId);
    if(p)for(const k of ['title','poet','bahr','rawi'])$('sf-'+k).value=p[k]||'';
    else editingId=null;
    for(const id of WRITE_IDS)if(d.write&&d.write[id])$(id).value=d.write[id];
  }catch(e){}
}

/* ============ النسخ الاحتياطي ============ */
async function nbExport(){
  const arr=loadNotebook();
  if(!arr.length){alert('لا شيء للتصدير');return;}
  const json=JSON.stringify(arr,null,2);
  const native=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.SamtStorage;
  if(native&&native.saveText){
    try{
      const r=await native.saveText({text:json,filename:'samt-poems-'+Date.now()+'.json'});
      alert('حُفظت النسخة في: '+r.path);
    }catch(e){alert('تعذر التصدير. '+((e&&e.message)||''));}
    return;
  }
  const blob=new Blob([json],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;a.download='samt-poems.json';
  document.body.appendChild(a);a.click();document.body.removeChild(a);
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function exportJsonFile(data,filename){
  const json=JSON.stringify(data,null,2);
  const native=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.SamtStorage;
  if(native&&native.saveText){
    try{
      const r=await native.saveText({text:json,filename,mimeType:'application/json'});
      alert('حُفظ ملف JSON في: '+r.path);
    }catch(error){alert('تعذر تصدير JSON. '+((error&&error.message)||''));}
    return;
  }
  const blob=new Blob([json],{type:'application/json'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function nbImport(file){
  const reader=new FileReader();
  reader.onload=()=>{
    try{
      const data=JSON.parse(reader.result);
      const imported=Array.isArray(data)?data:(Array.isArray(data.poems)?data.poems:null);
      if(!imported)throw new Error('صيغة ملف JSON غير معروفة');
      const existing=loadNotebook();
      let added=0,skipped=0;
      for(const p of imported){
        if(!p||!p.text){skipped++;continue;}
        const title=p.title||'بلا عنوان';
        if(existing.some(x=>x.title===title&&x.text===p.text)){skipped++;continue;}
        const facts=poemFacts(toBayts(p.text));
        existing.push({
          id:(p.id&&!existing.some(x=>x.id===p.id))?p.id:('p'+Date.now()+Math.random().toString(36).slice(2,7)),
          title:p.title||'بلا عنوان',
          poet:p.poet||'',
          bahr:facts.bahr!=='غير محدد'?facts.bahr:(p.bahr||''),
          rawi:facts.rawi!=='غير محدد'?facts.rawi:(p.rawi||''),
          text:p.text,
          ...(p.type==='tashtir'&&p.tashtir?{type:'tashtir',tashtir:p.tashtir}:{})
        });
        added++;
      }
      if(saveNotebook(existing)){
        renderSavedPage();
        alert('استورد '+added+' قصيدة، وأُعيد تحليل الوزن والروي'+(skipped?' (تخطى '+skipped+')':''));
      }else alert('تعذر الحفظ بعد الاستيراد');
    }catch(e){
      alert('ملف JSON غير صالح أو لا يحتوي على قصائد صالحة.');
    }
  };
  reader.readAsText(file);
}

/* ============ المرحلة 4: بطاقة النشر ============ */
let pendingPublish={sadr:'',ajz:'',bahr:'غير محدد',rawi:'غير محدد'};

function openPublishModal(sadr,ajz,bahr,rawi){
  pendingPublish={sadr,ajz,bahr:bahr||'غير محدد',rawi:rawi||'غير محدد'};
  $('poet-name').value=loadDefaultPoet();
  $('publish-modal').style.display='flex';
}

function blobToBase64(blob){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result).split(',')[1]||'');
    reader.onerror=()=>reject(reader.error||new Error('تعذر قراءة الصورة'));
    reader.readAsDataURL(blob);
  });
}

/* ============ كتيّب PDF ============ */
function toBayts(text){
  const l=text.split(/\r?\n/).map(x=>x.trim()).filter(x=>parseText(x).length),out=[];
  for(let i=0;i<l.length;i+=2)out.push([l[i],l[i+1]||'']);
  return out;
}
function poemFacts(bayts){
  const full=bayts.filter(b=>b[0]&&b[1]);let bahr='غير محدد',rawi='غير محدد';
  if(full.length){
    const pairs=full.map(b=>[readings(b[0]),readings(b[1])]);
    let m=full.length>1?poemMeter(pairs):null;
    if(!m&&full.length===1){
      const one=searchVerse(pairs[0][0],pairs[0][1]);
      if(one&&one.list[0])m=one.list[0];
    }
    if(m)bahr=m.bahr+' ('+m.type+')';
    const r=detectAutoRawi(full.map(b=>analyzeQafiyaEnd(b[1],rawiOverride)).filter(q=>q&&q.rawi));
    if(r)rawi=letterName(r.letter);
  }
  return {bahr,rawi};
}
function makePdf(pages){
  const enc=new TextEncoder(),chunks=[],offs=[];let len=0;
  const add=x=>{const b=typeof x==='string'?enc.encode(x):x;chunks.push(b);len+=b.length;};
  const obj=(n,...parts)=>{offs[n]=len;add(n+' 0 obj\n');parts.forEach(add);add('\nendobj\n');};
  add('%PDF-1.4\n');
  obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
  obj(2,'<< /Type /Pages /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] /Count '+pages.length+' >>');
  pages.forEach((p,i)=>{
    const n=3+i*3,c='q '+p.w+' 0 0 '+p.h+' 0 0 cm /Im Do Q';
    obj(n,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+p.w+' '+p.h+'] /Resources << /XObject << /Im '+(n+2)+' 0 R >> >> /Contents '+(n+1)+' 0 R >>');
    obj(n+1,'<< /Length '+c.length+' >>\nstream\n'+c+'\nendstream');
    obj(n+2,'<< /Type /XObject /Subtype /Image /Width '+p.w+' /Height '+p.h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+p.jpg.length+' >>\nstream\n',p.jpg,'\nendstream');
  });
  const x=len,size=3+pages.length*3;
  add('xref\n0 '+size+'\n0000000000 65535 f \n');
  for(let i=1;i<size;i++)add(String(offs[i]).padStart(10,'0')+' 00000 n \n');
  add('trailer\n<< /Size '+size+' /Root 1 0 R >>\nstartxref\n'+x+'\n%%EOF\n');
  return new Blob(chunks,{type:'application/pdf'});
}
/* mine: دالة تعيد موضع شطرك في البيت (0 صدر، 1 عجز)، أو null بلا تمييز */
async function bookletBlob(title,poet,bayts,mine){
  await Promise.all(['700 46px Amiri','400 40px Amiri','700 30px "Noto Naskh Arabic"'].map(f=>document.fonts.load(f))).catch(()=>{});
  const logo=await new Promise(res=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>res(null);i.src='icons/android-512.png';});
  const facts=poemFacts(bayts),W=1080,H=1350,pages=[];
  for(let at=0;at<bayts.length;at+=3){
    const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
    x.fillStyle='#0D0A14';x.fillRect(0,0,W,H);
    x.strokeStyle='#9E1B32';x.lineWidth=3;x.strokeRect(50,50,W-100,H-100);
    const p1=new Path2D('M1 23V9H4Q4 4 9 4V1H23'),p2=new Path2D('M5 15Q5 5 15 5C10 6 8 9 9 11S12 12 11 9');
    for(const [cx,cy,fx,fy] of [[55,55,1,1],[W-55,55,-1,1],[55,H-55,1,-1],[W-55,H-55,-1,-1]]){
      x.save();x.translate(cx,cy);x.scale(fx*50/24,fy*50/24);x.translate(-1,-1);x.lineWidth=1.6;x.stroke(p1);x.stroke(p2);x.restore();
    }
    x.textAlign='center';x.textBaseline='middle';x.direction='rtl';
    const text=(t,y,font,color)=>{x.font=font;x.fillStyle=color;x.fillText(t,W/2,y,900);};
    const rule=(y,color)=>{x.strokeStyle=color;x.lineWidth=2;x.beginPath();x.moveTo(230,y);x.lineTo(850,y);x.stroke();};
    if(poet)text(poet,140,'700 46px Amiri','#E6D3B3');
    if(title)text(title,210,'400 34px Amiri','#8E6FC1');
    rule(260,'#8E6FC1');
    bayts.slice(at,at+3).forEach((b,i)=>{
      const top=320+i*245;
      b.forEach((half,j)=>{
        let size=52;x.font='700 52px Amiri';
        while(size>26&&x.measureText(half).width>900){size-=2;x.font='700 '+size+'px Amiri';}
        text(half,top+j*95,'700 '+size+'px Amiri',mine&&j===mine(at+i)?'#B9A0E6':'#E6D3B3');
      });
      if(i<2&&at+i+1<bayts.length)rule(top+165,'rgba(158,27,50,.6)');
    });
    rule(1035,'#9E1B32');
    text('البحر: '+facts.bahr,1080,'700 30px "Noto Naskh Arabic"','#8E6FC1');
    text('الروي: '+facts.rawi,1135,'400 28px "Noto Naskh Arabic"','#8E6FC1');
    /* العلامة المائية في حيّز مستقل أسفل البحر والروي */
    if(logo)x.drawImage(logo,W/2-27,1175,54,54);
    text('سَمْت',1260,'400 22px "Noto Naskh Arabic"','#8E6FC1');
    const blob=await new Promise(res=>c.toBlob(res,'image/jpeg',0.92));
    if(!blob)throw new Error('تعذر تكوين الصفحة');
    pages.push({w:W,h:H,jpg:new Uint8Array(await blob.arrayBuffer())});
  }
  return makePdf(pages);
}
async function saveBooklet(button,title,poet,bayts,mine){
  if(!bayts.length){alert('لا أبيات للحفظ');return;}
  button.disabled=true;
  try{
    const blob=await bookletBlob(title,poet,bayts,mine),filename='samt-'+Date.now()+'.pdf';
    const native=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.SamtStorage;
    if(native&&native.saveText){
      const r=await native.saveText({base64:await blobToBase64(blob),filename,mimeType:'application/pdf'});
      alert('حُفظ الكتيّب في: '+r.path);
    }else{
      const url=URL.createObjectURL(blob),a=document.createElement('a');
      a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
    }
  }catch(e){alert('تعذر حفظ الكتيّب. '+((e&&e.message)||''));}
  finally{button.disabled=false;}
}

/* ============ مشطر ============ */
const KEY_TASHTIR='samt:mishtar';
let M={input:'',title:'',poet:'',cut:'sadr',halves:{},id:null};
function mStore(){try{localStorage.setItem(KEY_TASHTIR,JSON.stringify(M));}catch(e){}}
/* أبيات الناتج. التشطير المعروف: (صدر الأصل، عجزك) ثم (صدرك، عجز الأصل) */
const CUTS={sadr:'تشطير بالصدر',ajz:'تشطير بالعجز',classic:'التشطير المعروف'};
const mineOf=cut=>i=>cut==='sadr'?0:cut==='ajz'?1:(i%2===0?1:0);
function mBayts(){
  const own=key=>(M.halves[key]||'').replace(/\s*\n\s*/g,' ').trim();
  return toBayts(M.input).flatMap((b,i)=>
    M.cut==='classic'?[[b[0],own(i+':c1')],[own(i+':c2'),b[1]]]:
    M.cut==='sadr'?[[own(i+':sadr'),b[1]]]:[[b[0],own(i+':ajz')]]);
}
function mComplete(){
  const b=mBayts();
  if(!b.length){alert('النص فارغ');return null;}
  if(b.some(x=>!x[0]||!x[1])){alert('أكمل الأشطر الناقصة أولًا');return null;}
  return b;
}
function mRender(){
  $('m-cut').querySelector('.btn-label').textContent=CUTS[M.cut];
  const mine=(key,name)=>'<div class="half mine"><small>'+name+' (شطرك)</small><textarea rows="1" data-mkey="'+key+'" placeholder="هنا الشطر">'+esc(M.halves[key]||'')+'</textarea></div>';
  const orig=(text,name)=>'<div class="half"><small>'+name+'</small><div class="val">'+esc(text)+'</div></div>';
  $('m-result').innerHTML=toBayts(M.input).map((b,i)=>{
    const body=M.cut==='classic'
      ?orig(b[0],'صدر الأصل')+mine(i+':c1','عجز')+mine(i+':c2','صدر')+orig(b[1],'عجز الأصل')
      :(M.cut==='sadr'?mine(i+':sadr','الصدر'):orig(b[0],'الصدر'))+(M.cut==='ajz'?mine(i+':ajz','العجز'):orig(b[1],'العجز'));
    return '<div class="sh-header">البيت '+(i+1)+'</div>'+body;
  }).join('');
  $('m-result').querySelectorAll('textarea').forEach(t=>{
    const fit=()=>{t.style.height='auto';t.style.height=t.scrollHeight+'px';};
    fit();t.addEventListener('input',()=>{M.halves[t.dataset.mkey]=t.value;fit();mStore();});
  });
}
function openMishtar(state){
  if(state)M=state;
  sidePanel.classList.remove('open');
  $('home').style.display='none';document.body.classList.remove('home-visible');$('write-page').style.display='none';$('wheel-page').style.display='none';
  $('view-page').style.display='none';$('saved-page').style.display='none';
  $('m-input').value=M.input;$('m-title').value=M.title||'';$('m-poet').value=M.poet||'';
  $('mishtar-page').style.display='block';
  mRender();mStore();
}
function mSave(){
  const bayts=mComplete();if(!bayts)return;
  const arr=loadNotebook(),facts=poemFacts(bayts);
  const item={title:M.title.trim()||'تشطير',poet:M.poet.trim(),bahr:facts.bahr,rawi:facts.rawi,
    text:bayts.map(b=>b.join('\n')).join('\n'),type:'tashtir',tashtir:{input:M.input,cut:M.cut,halves:M.halves}};
  const ix=arr.findIndex(p=>p.id===M.id);
  const id=ix>=0?M.id:'p'+Date.now()+Math.random().toString(36).slice(2,7);
  if(ix>=0)arr[ix]={id,...item};else arr.push({id,...item});
  if(saveNotebook(arr)){M.id=id;mStore();alert('تم الحفظ مع القصائد');}else alert('تعذر الحفظ');
}
function showInAnalyzer(text,id){
  inputEl.value=text;editingId=id;
  viewMode=toBayts(text).length>1?'poem':'bayt';
  $('verse-toggle').querySelector('.btn-label').textContent=VIEW_LABELS[viewMode];
  for(const p of ['home','mishtar-page','view-page','saved-page','wheel-page'])$(p).style.display='none';
  analysisRequested=true;saveDraft();render();window.scrollTo(0,0);
}

/* ============ عرض المحفوظ ============ */
let viewing=null,viewEditing=false;
const viewItem=()=>loadNotebook().find(p=>p.id===viewing);
function renderView(){
  const p=viewItem();if(!p)return;
  $('v-title').textContent=p.title||'بلا عنوان';
  $('v-poet').textContent=p.poet||'';
  $('v-body').innerHTML=viewEditing
    ?'<textarea class="view-edit" id="v-text">'+esc(p.text)+'</textarea>'
    :'<div class="poem-view">'+toBayts(p.text).map(b=>'<div class="bayt">'+b.map(h=>'<div>'+esc(h)+'</div>').join('')+'</div>').join('')+'</div>';
  $('v-edit').querySelector('.btn-label').textContent=viewEditing?'حفظ التعديل':'تعديل';
}
function openView(id){viewing=id;viewEditing=false;renderView();$('view-page').style.display='block';}

async function createPublishImage(sadr,ajz,height,poetName,bahr,rawi){
  await Promise.all([
    document.fonts.load('700 60px Amiri'),
    document.fonts.load('400 40px Amiri'),
    document.fonts.load('400 24px "Noto Naskh Arabic"'),
    document.fonts.load('700 24px "Noto Naskh Arabic"')
  ]).catch(()=>{});

  const canvas=document.createElement('canvas');
  canvas.width=1080;canvas.height=height;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#0D0A14';ctx.fillRect(0,0,1080,height);

  const M=50;
  ctx.strokeStyle='#9E1B32';ctx.lineWidth=3;ctx.strokeRect(M,M,1080-M*2,height-M*2);
  const p1=new Path2D('M1 23V9H4Q4 4 9 4V1H23');
  const p2=new Path2D('M5 15Q5 5 15 5C10 6 8 9 9 11S12 12 11 9');
  const csize=50,coff=30;
  const drawCorner=(x,y,fx,fy)=>{
    ctx.save();ctx.translate(x+csize/2,y+csize/2);
    if(fx)ctx.scale(-1,1);if(fy)ctx.scale(1,-1);
    ctx.scale(csize/24,csize/24);ctx.translate(-12,-12);
    ctx.strokeStyle='#9E1B32';ctx.lineWidth=1.6;ctx.stroke(p1);ctx.stroke(p2);ctx.restore();
  };
  drawCorner(coff,coff,false,false);drawCorner(1080-coff-csize,coff,true,false);
  drawCorner(coff,height-coff-csize,false,true);drawCorner(1080-coff-csize,height-coff-csize,true,true);

  ctx.textAlign='center';ctx.textBaseline='middle';
  try{ctx.direction='rtl';}catch(e){}
  const topY=height===1920?220:150;
  const bottomY=height-260;
  ctx.fillStyle='#E6D3B3';
  ctx.font='700 46px Amiri';
  if(poetName)ctx.fillText(poetName,540,topY,900);
  ctx.strokeStyle='#8E6FC1';ctx.globalAlpha=.65;ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(260,topY+58);ctx.lineTo(820,topY+58);ctx.stroke();ctx.globalAlpha=1;

  const availableHeight=height===1920?720:470;
  const centerY=height/2;
  let fontSize=height===1920?100:78;
  while(fontSize>34){
    ctx.font='700 '+fontSize+'px Amiri';
    if(ctx.measureText(sadr).width<=900&&ctx.measureText(ajz).width<=900)break;
    fontSize-=2;
  }
  ctx.font='700 '+fontSize+'px Amiri';ctx.fillStyle='#E6D3B3';
  const lineGap=Math.min(fontSize*1.65,availableHeight*.36);
  ctx.fillText(sadr,540,centerY-lineGap/2,900);
  ctx.fillText(ajz,540,centerY+lineGap/2,900);

  ctx.strokeStyle='#9E1B32';ctx.globalAlpha=.8;ctx.beginPath();ctx.moveTo(170,bottomY-75);ctx.lineTo(910,bottomY-75);ctx.stroke();ctx.globalAlpha=1;
  ctx.fillStyle='#8E6FC1';ctx.font='700 30px "Noto Naskh Arabic"';
  ctx.fillText('البحر: '+(bahr||'غير محدد'),540,bottomY-30,900);
  ctx.font='400 28px "Noto Naskh Arabic"';
  ctx.fillText('الروي: '+(rawi||'غير محدد'),540,bottomY+25,900);
  // ضع أيقونة التطبيق الأصلية داخل بطاقة النشر، مع اسم التطبيق.
  try{
    const logo=new Image();
    logo.src='icons/android-512.png';
    await new Promise((resolve,reject)=>{logo.onload=resolve;logo.onerror=reject;});
    ctx.drawImage(logo,510,height-155,60,60);
  }catch(e){
    ctx.strokeStyle='#9E1B32';ctx.lineWidth=3;ctx.beginPath();ctx.arc(540,height-125,26,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle='#E6D3B3';ctx.font='700 30px Amiri';ctx.fillText('س',540,height-123);
  }
  ctx.font='400 22px "Noto Naskh Arabic"';ctx.fillStyle='#8E6FC1';
  ctx.fillText('سَمْت',540,height-65);
  return new Promise((resolve,reject)=>{
    canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('تعذر تكوين الصورة')),'image/png');
  });
}

async function savePublishImage(){
  const height=parseInt($('card-size').value,10)||1080;
  const poetName=$('poet-name').value.trim()||loadDefaultPoet();
  if(!poetName)throw new Error('أدخل اسم الشاعر أو حدده في القائمة الجانبية.');
  saveDefaultPoet(poetName);
  const blob=await createPublishImage(pendingPublish.sadr,pendingPublish.ajz,height,poetName,pendingPublish.bahr,pendingPublish.rawi);
  const base64=await blobToBase64(blob);
  const native=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.SamtStorage;
  if(native&&native.saveImage){
    const result=await native.saveImage({base64,filename:'samt-'+Date.now()+'.png',mimeType:'image/png'});
    return {uri:result.uri,blob,filename:result.filename||'samt.png'};
  }
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=url;a.download='samt-'+Date.now()+'.png';
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
  return {uri:null,blob,filename:a.download};
}

async function runCardAction(button,action){
  const label=button.querySelector('.btn-label');
  const original=label.textContent;button.disabled=true;label.textContent='جارٍ…';
  try{
    const saved=await savePublishImage();
    if(action==='share'){
      const native=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.SamtStorage;
      if(native&&native.shareImage&&saved.uri){
        await native.shareImage({uri:saved.uri,title:'مشاركة بطاقة سَمْت'});
      }else if(navigator.share&&navigator.canShare){
        const file=new File([saved.blob],saved.filename,{type:'image/png'});
        if(navigator.canShare({files:[file]}))await navigator.share({files:[file],title:'بطاقة سَمْت'});
        else alert('حُفظت الصورة، لكن المشاركة غير مدعومة في هذا المتصفح.');
      }else alert('حُفظت الصورة. المشاركة متاحة من تطبيق الصور أو الملفات.');
    }else{
      alert('تم حفظ البطاقة في مجلد الصور باسم سَمْت.');
    }
    $('publish-modal').style.display='none';
  }catch(e){
    console.error(e);
    alert('تعذر حفظ البطاقة. '+(e&&e.message?e.message:'تحقق من مساحة التخزين ثم أعد المحاولة.'));
  }finally{
    button.disabled=false;label.textContent=original;
  }
}

/* ============ عرض البيت ============ */
function renderBayt(bayt,index,includeQafiya,issues,meter){
  let h='';
  if(index)h+='<div class="sh-header">البيت '+index+'</div>';

  const r1=readings(bayt.sadr),r2=readings(bayt.ajz);
  let bahrRes=searchVerse(r1,r2);
  const short=[bayt.sadr,bayt.ajz].filter(t=>missingMarks(t).length);
  if(bahrOn&&short.length)h+='<div class="note">'+short.map(missingText).join('<br>')+'</div>';
  if(meter&&bahrOn){
    const own=searchVerseForMeter(r1,r2,meter.key);
    if(own&&own.list[0].d===0)bahrRes=own;
    else if(!short.length)h+='<div class="agree-no">⚠ هذا البيت خارج بحر القصيدة ('+meter.bahr+' '+meter.type+')</div>';
  }
  const qafiya=analyzeQafiyaEnd(bayt.ajz,rawiOverride);
  if(bahrOn&&bahrRes)h+=header('بحر البيت',bahrRes,!short.length&&![...r1,...r2].some(r=>r.sym.includes('?')));
  if(includeQafiya&&qafiya)h+=renderQafiyaCard(qafiya,issues||null);

  if(bahrOn&&bahrRes){
    h+='<div class="sh-header">الصدر</div>'+shatrView(bahrRes.list[0].s1,false);
    h+='<div class="sh-header">العجز</div>'+shatrView(bahrRes.list[0].s2,false);
  }else{
    if(!short.length)h+='<div class="agree-no">⚠ لم أجد وزنًا مطابقًا لهذا البيت.</div>';
    h+=single(readings(bayt.sadr),bayt.sadr,false);
    h+=single(readings(bayt.ajz),bayt.ajz,false);
  }

  if(viewMode!=='shatr'){
    if(viewMode==='bayt'){
      h+=audioButton('سماع البيت',selectedBaytSymbols(bayt,meter));
      h+='<div class="publish-row"><button class="btn tashtir-from-analysis" data-sadr="'+esc(bayt.sadr)+'" data-ajz="'+esc(bayt.ajz)+'"><span class="btn-label">تشطير هذا البيت</span></button></div>';
    }
    const bahrName=bahrRes&&bahrRes.list[0]?bahrRes.list[0].bahr+' ('+bahrRes.list[0].type+')':'غير محدد';
    const rawiName=qafiya&&qafiya.rawi?letterName(qafiya.rawi):'غير محدد';
    h+='<div class="publish-row"><button class="btn publish-btn" data-sadr="'+
      esc(bayt.sadr)+'" data-ajz="'+esc(bayt.ajz)+'" data-bahr="'+esc(bahrName)+'" data-rawi="'+esc(rawiName)+
      '"><span class="btn-label">بطاقة النشر</span></button></div>';
  }

  return h;
}

/* ============ العرض الرئيسي ============ */
function applyMode(){
  inputEl.placeholder={shatr:'كتابة الشطر…',bayt:'كتابة البيت…',poem:'كتابة القصيدة…'}[viewMode];
  inputEl.classList.toggle('poem-mode',viewMode==='poem');
}
function renderAnalysisNow(){
  applyMode();
  const lines=inputEl.value.split(/\r?\n/).map(x=>x.trim()).filter(x=>parseText(x).length);
  if(!lines.length){resultEl.innerHTML='';return;}
  let h='';

  if(viewMode==='poem'){
    const bayts=[];
    for(let i=0;i<lines.length;i+=2){
      if(lines[i+1])bayts.push({sadr:lines[i],ajz:lines[i+1]});
    }
    if(!bayts.length){
      h+='<div class="hint">القصيدة تحتاج بيتًا كاملًا (سطرين على الأقل)</div>';
    }else{
      const qafiyas=bayts.map(b=>analyzeQafiyaEnd(b.ajz,rawiOverride));
      const meter=bayts.length>1?poemMeter(bayts.map(b=>[readings(b.sadr),readings(b.ajz)])):null;
      h+=buildPoemSummary(bayts,qafiyas,meter);
      const poemAudioSymbols=bayts.flatMap(b=>selectedBaytSymbols(b,meter));
      if(lines.length%2===1)poemAudioSymbols.push(selectedShatrSymbol(lines[lines.length-1]));
      h+=audioButton('سماع القصيدة كاملة',poemAudioSymbols);
      for(let i=0;i<bayts.length;i++){
        h+=renderBayt(bayts[i],i+1,false,null,meter);
      }
      if(lines.length%2===1){
        h+='<div class="hint">السطر الأخير فردي — عالجه كشطر مستقل</div>';
        h+=single(readings(lines[lines.length-1]),lines[lines.length-1],false);
      }
    }
  }else if(viewMode==='bayt'){
    const bayts=[];
    for(let i=0;i<lines.length;i+=2){
      if(lines[i+1])bayts.push({sadr:lines[i],ajz:lines[i+1]});
    }
    if(!bayts.length){
      h+='<div class="hint">وضع البيت يحتاج سطرين على الأقل</div>';
      h+=single(readings(lines[0]),lines[0]);
    }else{
      const qafiyas=bayts.map(b=>analyzeQafiyaEnd(b.ajz,rawiOverride));
      const issues=bayts.length>1?compareQafiyas(qafiyas):null;
      const meter=bayts.length>1?poemMeter(bayts.map(b=>[readings(b.sadr),readings(b.ajz)])):null;
      for(let i=0;i<bayts.length;i++){
        h+=renderBayt(bayts[i],bayts.length>1?i+1:0,true,issues,meter);
      }
      if(lines.length%2===1){
        h+='<div class="hint">السطر الأخير فردي — عالجه كشطر مستقل</div>';
        h+=single(readings(lines[lines.length-1]),lines[lines.length-1]);
      }
    }
  }else{
    if(lines.length>1){
      lines.forEach((line,i)=>{
        h+='<div class="sh-header">الشطر '+(i+1)+'</div>';
        h+=single(readings(line),line);
      });
    }else{
      h+=single(readings(lines[0]),lines[0]);
    }
  }
  if(viewMode!=='shatr'&&lines.length>1)h+='<div class="tool-row"><button class="btn" id="to-mishtar"><span class="btn-label">تشطير</span></button>'+
    (viewMode==='poem'?'<button class="btn" id="poem-pdf"><span class="btn-label">كتيّب PDF</span></button>':'')+'</div>';
  resultEl.innerHTML=h;
  addCorners();
}
/* أزرار النتيجة: مربوطة بالحاوية لأن محتواها يُعاد رسمه بعد دائرة التحليل */
resultEl.addEventListener('click',e=>{
  const pp=e.target.closest('#poem-pdf');
  if(pp){
    const p=loadNotebook().find(x=>x.id===editingId);
    saveBooklet(pp,p?p.title:'',(p&&p.poet)||loadDefaultPoet(),toBayts(inputEl.value).filter(b=>b[1]),null);
    return;
  }
  if(e.target.closest('#to-mishtar')){
    const p=loadNotebook().find(x=>x.id===editingId);
    openMishtar({input:inputEl.value,title:p?p.title:'',poet:p?p.poet:loadDefaultPoet(),cut:'sadr',halves:{},id:null});
    return;
  }
  const t=e.target.closest('.foot-info-toggle');
  if(t){
    const detail=t.closest('.foot')?.querySelector('.foot-detail');
    if(!detail)return;
    const open=!detail.classList.contains('open');
    detail.classList.toggle('open',open);
    t.setAttribute('aria-expanded',String(open));
    t.textContent=open?'إخفاء التفصيل':'تفصيل التفعيلة';
    return;
  }
  const c=e.target.closest('.qafiya-choice');
  if(c){
    if(c.dataset.choice==='reset')rawiOverride.delete(c.dataset.word);
    else rawiOverride.set(c.dataset.word,c.dataset.choice);
    saveRawiChoices();
    render();
  }
});

function analysisRingMarkup(value,title,detail,loading){
  const circumference=314.16,offset=circumference*(1-value/100);
  return '<div class="analysis-progress-card"><div class="analysis-progress-ring '+(loading?'is-loading':'')+'">'+
    '<svg viewBox="0 0 120 120" aria-hidden="true"><circle class="analysis-ring-track" cx="60" cy="60" r="50"/>'+
    '<circle class="analysis-ring-value" cx="60" cy="60" r="50" style="stroke-dasharray:'+circumference+';stroke-dashoffset:'+offset+'"/></svg>'+
    '<span>'+value+'%</span></div><div class="analysis-progress-copy"><strong>'+title+'</strong><span>'+detail+'</span></div></div>';
}
function analysisResultScore(){
  const yes=resultEl.querySelectorAll('.agree-yes').length;
  const no=resultEl.querySelectorAll('.agree-no').length;
  const uncertain=resultEl.querySelectorAll('.note,.hint').length;
  const total=yes+no+uncertain;
  return total?Math.floor(yes/total*100):0;
}
function showAnalysisStart(){
  resultEl.innerHTML=startStateMarkup('اكتب قصيدتك أولًا','بعد الانتهاء اضغط «تحليل القصيدة» لبدء الفحص.');
}
function runAnalysis(){
  if(analysisTimer)clearInterval(analysisTimer);
  applyMode();
  let value=0,analyzed=false,analysisHtml='',score=0,state=null,label='';
  resultEl.innerHTML=analysisRingMarkup(0,'جارٍ تحليل القصيدة','تقطيع النص ومراجعة الوزن والقافية',true);
  analysisTimer=window.setInterval(()=>{
    value=Math.min(100,value+5);
    if(value>=20&&!analyzed){
      analyzed=true;
      try{
        renderAnalysisNow();
        analysisHtml=resultEl.innerHTML;
        score=analysisResultScore();
        label=errorLabel();
        state=analysisFeedbackState();
      }catch(error){
        console.error(error);
        analysisHtml='<div class="agree-no">غلط — تعذّر إكمال تحليل النص.</div>';
        score=0;state='error';
      }
    }
    if(value<100){
      resultEl.innerHTML=analysisRingMarkup(value,'جارٍ تحليل القصيدة','تقطيع النص ومراجعة الوزن والقافية',true);
      return;
    }
    clearInterval(analysisTimer);analysisTimer=null;
    resultEl.innerHTML=analysisRingMarkup(100,'اكتمل الفحص','انتهت مرحلة الانتظار والفحص')+
      analysisRingMarkup(score,'نسبة التوافق','مقدار ما أمكن التحقق منه في النص',false)+
      feedbackMarkup(state,label)+analysisHtml;
    signalFeedback(state,'analysis');
    addCorners();
  },90);
}
function render(){
  if(analysisRequested){runAnalysis();return;}
  showAnalysisStart();
}

/* ============ وضع الكتابة على بحر ============ */
function initWriteMeterOptions(){
  const sel=$('write-meter'),seen=new Set();
  sel.innerHTML='';
  METERS.forEach(([bahr,type])=>{
    const key=bahr+'|'+type;if(seen.has(key))return;seen.add(key);
    const opt=document.createElement('option');opt.value=key;opt.textContent=bahr+' — '+type;sel.appendChild(opt);
  });
  const rawis='ءابتثجحخدذرزسشصضطظعغفقكلمنهويى';
  $('write-rawi').innerHTML='<option value="">غير محدد</option>'+[...rawis].map(ch=>'<option value="'+ch+'">'+ch+'</option>').join('');
}
function writePresenceCheck(actual,choice){
  if(choice==='any')return null;
  return choice==='yes'?!!actual:!actual;
}
function renderWriteExerciseNow(){
  const out=$('write-result'),meterKey=$('write-meter').value;
  const sadr=$('write-sadr').value.trim(),ajz=$('write-ajz').value.trim();
  if(!sadr&&!ajz){out.innerHTML=startStateMarkup('ابدأ كتابة قصيدتك','اختر البحر، ثم اكتب الصدر والعجز لمراجعة الوزن والقافية.');out.dataset.resultState='';lastWriteFeedback=null;return;}
  if(!sadr||!ajz){out.innerHTML='<div class="write-muted">أدخل الصدر والعجز حتى يمكن التحقق من وزن البيت كاملًا.</div>';out.dataset.resultState='';lastWriteFeedback=null;return;}
  const r1=readings(sadr),r2=readings(ajz),res=searchVerseForMeter(r1,r2,meterKey);
  if(!res){out.innerHTML='<div class="write-bad">لم أجد وزنًا مطابقًا ضمن صور البحر المسجلة. تحقق من التشكيل والكتابة العروضية.</div>';out.dataset.resultState='error';return;}
  const best=res.list[0],a1=align(best.s1.r.sym,best.s1.p.feet),a2=align(best.s2.r.sym,best.s2.p.feet);
  const complete1=!best.s1.r.sym.includes('?'),complete2=!best.s2.r.sym.includes('?');
  const exact=best.d===0&&complete1&&complete2;
  const line=(name,hit,alignment,complete)=>{
    const note=!complete?'<div class="write-muted">'+missingText(name==='الصدر'?sadr:ajz)+'</div>':
      alignment.badSym.size?'<div class="write-bad">مواضع الوزن المخالفة ملوّنة بالأحمر.</div>':'<div class="write-good">✓ هذا الجزء مطابق.</div>';
    return '<div class="write-line"><div class="label">'+name+'</div>'+writing(hit.r,alignment.badSym)+
      '<div class="sym-row" dir="ltr">'+fmt(hit.r.sym)+'</div>'+note+'</div>';
  };
  let html='<div class="'+(exact?'write-good':'write-bad')+'">'+
    (exact?'✓ البيت مطابق للبحر المختار، وفق الأوزان والزحافات والعلل المسجلة.':'البيت لا يطابق البحر كاملًا بعد؛ أقرب مواضع الوزن موضحة أدناه.')+
    '</div>';
  html+=line('الصدر',best.s1,a1,complete1)+line('العجز',best.s2,a2,complete2);
  html+='<div class="write-muted">الصورة المعتمدة: '+esc(best.s1.p.feet.map(x=>x.form+' ('+x.ch+')').join(' · '))+
    ' / '+esc(best.s2.p.feet.map(x=>x.form+' ('+x.ch+')').join(' · '))+'</div>';
  const q=analyzeQafiyaEnd(ajz,rawiOverride);
  if(q){
    const checks=[
      ['الروي',$('write-rawi').value,q.rawi,(v,expected)=>!expected||v===expected||(q.hasUncertainty&&q.uncertaintyInfo&&q.uncertaintyInfo.letter===expected)],
      ['الردف',$('write-radf').value,q.radf,(v,expected)=>writePresenceCheck(v,expected)],
      ['التأسيس',$('write-taasis').value,q.taasis,(v,expected)=>writePresenceCheck(v,expected)],
      ['الوصل',$('write-wasl').value,q.wasl,(v,expected)=>writePresenceCheck(v,expected)],
      ['الخروج',$('write-khuruj').value,q.khuruj,(v,expected)=>writePresenceCheck(v,expected)]
    ];
    const failures=checks.filter(([name,expected,actual,fn])=>expected&&expected!=='any'&&fn(actual,expected)===false);
    html+='<div class="write-qafiya"><div class="label">فحص القافية</div>';
    html+='<div class="write-muted">الروي: '+esc(q.rawi||'لم يحدد')+' · الردف: '+esc(q.radf||'لا يظهر')+
      ' · التأسيس: '+esc(q.taasis||'لا يظهر')+' · الوصل: '+esc(q.wasl||'لا يظهر')+' · الخروج: '+esc(q.khuruj||'لا يظهر')+'</div>';
    if(failures.length)html+='<div class="write-bad">مخالفة شروط القافية: '+failures.map(x=>esc(x[0])).join('، ')+'</div>';
    else html+='<div class="write-good">✓ لا توجد مخالفة للشروط التي حددتها.</div>';
    if(q.hasUncertainty)html+='<div class="write-muted">«'+esc(q.uncertaintyInfo.letter)+'» في آخر البيت يحتمل الروي والوصل.</div>';
    html+='</div>';
  }else html+='<div class="write-bad">تعذر تحليل قافية العجز؛ تأكد من إدخال كلمة النهاية وتشكيلها.</div>';
  out.innerHTML=html;out.dataset.resultState=exact?'success':'error';addCorners();
}
function renderWriteExercise(){
  const out=$('write-result'),sadr=$('write-sadr').value.trim(),ajz=$('write-ajz').value.trim();
  if(!sadr&&!ajz){renderWriteExerciseNow();return;}
  if(!sadr||!ajz){renderWriteExerciseNow();return;}
  out.innerHTML=progressMarkup(38,'فحص البيت','تحليل الصدر والعجز على البحر المختار');
  requestAnimationFrame(()=>{
    out.innerHTML=progressMarkup(72,'مراجعة القافية','فحص الروي وشروط القافية المحددة');
    requestAnimationFrame(()=>{
      renderWriteExerciseNow();
      const state=out.dataset.resultState||null;
      if(state){
        out.innerHTML=progressMarkup(100,'اكتمل الفحص','الوزن · التشكيل · القافية')+feedbackMarkup(state)+out.innerHTML;
        signalFeedback(state,'write');
      }
    });
  });
}
function openWritePage(){
  sidePanel.classList.remove('open');
  $('home').style.display='none';document.body.classList.remove('home-visible');
  $('write-page').style.display='block';
  renderWriteExercise();
}
/* أدوات سماع البحور المنقولة من المختبر إلى صفحة التحليل */
const analysisMeterSeen=new Set();
METERS.forEach(([bahr,type])=>{
  const key=bahr+'|'+type;
  if(analysisMeterSeen.has(key))return;
  analysisMeterSeen.add(key);
  const option=document.createElement('option');
  option.value=key;option.textContent=bahr+' — '+type;
  $('analysis-meter').appendChild(option);
});
function updateAnalysisMeterInfo(){
  const [bahr,type]=$('analysis-meter').value.split('|');
  const pattern=buildPatterns().find(p=>p.bahr===bahr&&p.type===type);
  $('analysis-meter-info').textContent=pattern?'نمط التفعيلات: '+pattern.feet.map(f=>f.form).join(' · '):'لا يتوفر قالب مسموع لهذه الصورة.';
}
$('analysis-meter').addEventListener('change',updateAnalysisMeterInfo);
$('analysis-play-meter').addEventListener('click',()=>{
  const [bahr,type]=$('analysis-meter').value.split('|');
  const pattern=buildPatterns().find(p=>p.bahr===bahr&&p.type===type);
  if(!pattern){alert('لا يتوفر قالب لهذا البحر.');return;}
  playProsodyAudio([pattern.code],$('analysis-play-meter'));
});
updateAnalysisMeterInfo();

/* ============ اللوحة الجانبية ============ */
const sidePanel=$('side-panel');
$('open-analyze').addEventListener('click',()=>{
  sidePanel.classList.remove('open');
  $('home').style.display='none';document.body.classList.remove('home-visible');
  $('wheel-page').style.display='none';
  render();window.scrollTo(0,0);
});
$('open-wheel').addEventListener('click',()=>{sidePanel.classList.remove('open');$('home').style.display='none';document.body.classList.remove('home-visible');$('wheel-page').style.display='block';});
$('wheel-close').addEventListener('click',()=>$('wheel-page').style.display='none');
$('side-toggle').addEventListener('click',()=>{
  sidePanel.classList.toggle('open');
});
$('side-close').addEventListener('click',()=>sidePanel.classList.remove('open'));
$('default-poet').addEventListener('input',e=>saveDefaultPoet(e.target.value));
$('default-poet').value=loadDefaultPoet();

/* ============ صفحة القصائد المحفوظة ============ */
$('open-saved').addEventListener('click',()=>{
  sidePanel.classList.remove('open');
  $('home').style.display='none';document.body.classList.remove('home-visible');
  renderSavedPage();
  $('saved-page').style.display='block';
});
$('saved-close').addEventListener('click',()=>{
  $('saved-page').style.display='none';
});
$('sf-save').addEventListener('click',savedSaveForm);

document.addEventListener('click',e=>{
  const tashtir=e.target.closest('.tashtir-from-analysis');
  if(tashtir){
    openMishtar({input:tashtir.dataset.sadr+'\n'+tashtir.dataset.ajz,title:'',poet:loadDefaultPoet(),cut:'sadr',halves:{},id:null});
    return;
  }
  const audio=e.target.closest('[data-samt-audio]');
  if(audio){
    try{playProsodyAudio(JSON.parse(audio.dataset.samtAudio),audio);}
    catch(error){alert('تعذر قراءة نمط الإيقاع.');}
    return;
  }
  const publish=e.target.closest('.publish-btn');
  if(publish){
    openPublishModal(publish.dataset.sadr,publish.dataset.ajz,publish.dataset.bahr,publish.dataset.rawi);
    return;
  }
  const analyze=e.target.closest('[data-analyze]');
  if(analyze){
    const poem=loadNotebook().find(x=>x.id===analyze.dataset.analyze);
    if(poem){$('saved-page').style.display='none';showInAnalyzer(poem.text,poem.id);}
    return;
  }
  const json=e.target.closest('[data-json]');
  if(json){
    const poem=loadNotebook().find(x=>x.id===json.dataset.json);
    if(poem)exportJsonFile([poem],'samt-poem-'+Date.now()+'.json');
    return;
  }
  const pdf=e.target.closest('[data-pdf]');
  if(pdf){
    const poem=loadNotebook().find(x=>x.id===pdf.dataset.pdf);
    if(poem)saveBooklet(pdf,poem.title,poem.poet||loadDefaultPoet(),toBayts(poem.text),poem.tashtir?mineOf(poem.tashtir.cut):null);
    return;
  }
  const o=e.target.closest('[data-open]');
  if(o){openView(o.dataset.open);return;}
  const d=e.target.closest('[data-del]');
  if(d){savedDelete(d.dataset.del);return;}
});

/* ============ النسخ الاحتياطي ============ */
$('nb-export').addEventListener('click',nbExport);
$('nb-import').addEventListener('change',e=>{
  const f=e.target.files[0];
  if(f)nbImport(f);
  e.target.value='';
});
$('side-pdf').addEventListener('click',()=>{
  const bayts=toBayts(inputEl.value).filter(b=>b[1]);
  if(!bayts.length){alert('أدخل قصيدة من أبيات كاملة أولًا.');return;}
  const saved=loadNotebook().find(p=>p.id===editingId);
  saveBooklet($('side-pdf'),saved?saved.title:'',saved&&saved.poet?saved.poet:loadDefaultPoet(),bayts,null);
});

/* ============ الأحداث ============ */
inputEl.addEventListener('input',()=>{
  saveDraft();analysisRequested=false;
  if(analysisTimer){clearInterval(analysisTimer);analysisTimer=null;}
  showAnalysisStart();
});
$('analyze-button').addEventListener('click',()=>{
  if(!inputEl.value.split(/\r?\n/).some(x=>parseText(x.trim()).length)){
    resultEl.innerHTML='<div class="hint">اكتب نصًا قبل بدء التحليل.</div>';return;
  }
  analysisRequested=true;runAnalysis();
});
$('clear').addEventListener('click',()=>{analysisRequested=false;clearInterval(analysisTimer);analysisTimer=null;editingId=null;for(const k of ['title','poet','bahr','rawi'])$('sf-'+k).value='';inputEl.value='';saveDraft();render();inputEl.focus();});
function toggle(id,fn){const b=$(id);b.addEventListener('click',()=>{fn(b);render();});}
toggle('mode-toggle',b=>{syllabicMode=!syllabicMode;b.querySelector('.btn-label').textContent=syllabicMode?'الترميز: ب –':'الترميز: / o';});
const VIEW_MODES=['shatr','bayt','poem'];
const VIEW_LABELS={shatr:'الوضع: شطر',bayt:'الوضع: بيت',poem:'الوضع: قصيدة'};
toggle('verse-toggle',b=>{
  const idx=VIEW_MODES.indexOf(viewMode);
  viewMode=VIEW_MODES[(idx+1)%3];
  b.querySelector('.btn-label').textContent=VIEW_LABELS[viewMode];
  saveDraft();
});
toggle('bahr-toggle',b=>{bahrOn=!bahrOn;b.classList.toggle('active',bahrOn);});
$('save-current').addEventListener('click',quickSaveCurrent);

$('card-cancel').addEventListener('click',()=>{$('publish-modal').style.display='none';});
$('card-save').addEventListener('click',()=>runCardAction($('card-save'),'save'));
$('card-share').addEventListener('click',()=>runCardAction($('card-share'),'share'));

$('open-mishtar').addEventListener('click',()=>openMishtar());
$('m-input').addEventListener('input',e=>{M.input=e.target.value;mRender();mStore();});
$('m-title').addEventListener('input',e=>{M.title=e.target.value;mStore();});
$('m-poet').addEventListener('input',e=>{M.poet=e.target.value;mStore();});
$('m-cut').addEventListener('click',()=>{const k=Object.keys(CUTS);M.cut=k[(k.indexOf(M.cut)+1)%k.length];mRender();mStore();});
$('m-clear').addEventListener('click',()=>{
  if(!confirm('مسح التشطير الحالي'))return;
  openMishtar({input:'',title:'',poet:loadDefaultPoet(),cut:'sadr',halves:{},id:null});
});
const mClose=()=>{$('mishtar-page').style.display='none';};
$('m-close').addEventListener('click',mClose);
$('m-back').addEventListener('click',mClose);
$('m-analyze').addEventListener('click',()=>{const b=mComplete();if(b)showInAnalyzer(b.map(x=>x.join('\n')).join('\n'),null);});
$('m-save').addEventListener('click',mSave);
$('m-pdf').addEventListener('click',()=>{const b=mComplete();if(b)saveBooklet($('m-pdf'),M.title.trim(),M.poet.trim(),b,mineOf(M.cut));});
$('v-close').addEventListener('click',()=>{$('view-page').style.display='none';renderSavedPage();});
$('v-info').addEventListener('click',()=>{const p=viewItem();if(p)showInAnalyzer(p.text,p.type==='tashtir'?null:p.id);});
$('v-pdf').addEventListener('click',()=>{const p=viewItem();if(p)saveBooklet($('v-pdf'),p.title,p.poet||loadDefaultPoet(),toBayts(p.text),p.tashtir?mineOf(p.tashtir.cut):null);});
$('v-edit').addEventListener('click',()=>{
  const p=viewItem();if(!p)return;
  if(p.type==='tashtir'&&p.tashtir){
    openMishtar({...p.tashtir,halves:{...p.tashtir.halves},title:p.title,poet:p.poet,id:p.id});return;
  }
  if(viewEditing){
    const text=$('v-text').value.trim();
    if(!text){alert('النص فارغ');return;}
    const arr=loadNotebook();arr.find(x=>x.id===viewing).text=text;
    if(!saveNotebook(arr)){alert('تعذر الحفظ');return;}
    if(editingId===viewing){inputEl.value=text;saveDraft();render();}
  }
  viewEditing=!viewEditing;renderView();
});
try{const d=JSON.parse(localStorage.getItem(KEY_TASHTIR));if(d&&d.halves)M=d;}catch(e){}
if(!M.poet)M.poet=loadDefaultPoet();

/* ============ عناصر الشعار: طفو حرّ وتأثير مائي باللمس ============ */
const home=$('home'),stage=$('home-stage');
const shapes=[
 {view:'0 0 100 70',color:'#E6D3B3',paths:['M92 4h6L72 66h-6z','M58 4h6L38 66h-6z','M24 4h6L4 66h-6z']},
 {view:'0 0 100 100',color:'#B5233F',paths:['M12 88h8L48 48L42 39z','M50 12A38 38 0 0 0 50 88L50 70A20 20 0 0 1 50 30Z']},
 {view:'0 0 100 110',color:'#8E6FC1',paths:['M83 4h7L63 105h-7z','M20 20a18 18 0 1 0 36 0a18 18 0 1 0-36 0M27 20a11 11 0 1 0 22 0a11 11 0 1 0-22 0','M4 78a18 18 0 1 0 36 0a18 18 0 1 0-36 0M11 78a11 11 0 1 0 22 0a11 11 0 1 0-22 0']}
];
const floats=[],rand=(a,b)=>a+Math.random()*(b-a);
function addPiece(i){
 const sh=shapes[i%3],el=document.createElementNS('http://www.w3.org/2000/svg','svg');
 el.setAttribute('viewBox',sh.view);el.setAttribute('class','piece');el.setAttribute('aria-hidden','true');
 const size=rand(10,19);el.style.setProperty('--piece-size',size+'px');
 el.style.setProperty('--piece-opacity',rand(.28,.58).toFixed(2));el.setAttribute('fill',sh.color);
 sh.paths.forEach(d=>{const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',d);el.appendChild(p);});
 stage.appendChild(el);
 floats.push({el,size,x:rand(0,Math.max(1,stage.clientWidth)),y:rand(0,Math.max(1,stage.clientHeight)),
  vx:rand(-.24,.24),vy:rand(-.22,.22),phase:rand(0,Math.PI*2)});
}
let piecesCreated=false;
function initFloat(){if(!piecesCreated){for(let i=0;i<30;i++)addPiece(i);piecesCreated=true;}startFloat();}
let finger=null,lastTime=0,frame=0;
function step(t){
 if(home.style.display==='none'){frame=0;lastTime=0;return;}
 const W=stage.clientWidth,H=stage.clientHeight,dt=Math.min((t-(lastTime||t))/16.67,2.2);lastTime=t;
 for(const f of floats){
  f.phase+=.012*dt;
  f.vx+=Math.sin(f.phase*.73+f.y*.012)*.006*dt;
  f.vy+=Math.cos(f.phase*.61+f.x*.01)*.005*dt;
  if(finger){
   const dx=f.x-finger.x,dy=f.y-finger.y,d=Math.hypot(dx,dy)||.01,R=finger.down?190:105;
   if(d<R){const force=(1-d/R)*(finger.down ? .95 : .34);f.vx+=dx/d*force*dt;f.vy+=dy/d*force*dt;}
  }
  f.vx*=Math.pow(.994,dt);f.vy*=Math.pow(.994,dt);
  const max=finger&&finger.down?7:1.2,speed=Math.hypot(f.vx,f.vy);
  if(speed>max){f.vx=f.vx/speed*max;f.vy=f.vy/speed*max;}
  f.x+=f.vx*dt;f.y+=f.vy*dt;
  const pad=f.size*.65;
  if(f.x<-pad)f.x=W+pad;else if(f.x>W+pad)f.x=-pad;
  if(f.y<-pad)f.y=H+pad;else if(f.y>H+pad)f.y=-pad;
  const angle=Math.atan2(f.vy,f.vx);
  f.el.style.transform='translate3d('+f.x+'px,'+f.y+'px,0) translate(-50%,-50%) rotate('+(angle+f.phase*.12)+'rad) scale('+(1+Math.min(Math.hypot(f.vx,f.vy)*.025,.12))+')';
 }
 frame=requestAnimationFrame(step);
}
const startFloat=()=>{if(!frame){lastTime=0;frame=requestAnimationFrame(step);}};
const point=e=>{const r=stage.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top,down:e.buttons!==0};};
stage.addEventListener('pointerdown',e=>{finger=point(e);finger.down=true;stage.setPointerCapture?.(e.pointerId);});
stage.addEventListener('pointermove',e=>{finger=point(e);});
for(const ev of ['pointerup','pointercancel','pointerleave'])stage.addEventListener(ev,()=>{
 if(finger)finger.down=false;window.setTimeout(()=>{if(finger&&!finger.down)finger=null;},260);
});
home.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>{
 const go=b.dataset.go;
 home.style.display='none';document.body.classList.remove('home-visible');
 if(go==='analyze'){window.scrollTo(0,0);}
 else $({write:'open-write',mishtar:'open-mishtar',saved:'open-saved'}[go]).click();
}));
$('open-home').addEventListener('click',()=>{sidePanel.classList.remove('open');$('wheel-page').style.display='none';home.style.display='block';document.body.classList.add('home-visible');initFloat();});
document.addEventListener('samt-splash-done',initFloat);

window.SamtNavigation = {
  handleBack() {
    const visible = id => {
      const el = $(id);
      return !!el && getComputedStyle(el).display !== 'none';
    };

    if (visible('publish-modal')) {
      $('publish-modal').style.display = 'none';
      return true;
    }
    if (visible('view-page')) {
      $('view-page').style.display = 'none';
      renderSavedPage();
      return true;
    }
    if (visible('saved-page')) {
      $('saved-page').style.display = 'none';
      return true;
    }
    if (visible('mishtar-page')) {
      $('mishtar-page').style.display = 'none';
      return true;
    }
    if (visible('write-page')) {
      $('write-page').style.display = 'none';
      return true;
    }
    if (visible('wheel-page')) {
      $('wheel-page').style.display = 'none';
      return true;
    }
    if (sidePanel.classList.contains('open')) {
      sidePanel.classList.remove('open');
      return true;
    }
    if (getComputedStyle(home).display === 'none') {
      home.style.display = 'block';
      document.body.classList.add('home-visible');
      initFloat();
      return true;
    }
    return false;
  }
};

migrateStorage();
restoreDraft();
WRITE_IDS.forEach(id=>{$(id).addEventListener('input',saveDraft);$(id).addEventListener('change',saveDraft);});
render();
})();
