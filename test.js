// التشغيل: node test.js index.html
const fs=require('fs');
const html=fs.readFileSync(process.argv[2]||'index.html','utf8');
const raw=html.split('<script>')[1].split('/* ===== العرض ===== */')[0];
const marker="'use strict';";
const src=raw.slice(raw.indexOf(marker)+marker.length);
const E=new Function(src+';return {readings,searchShatr,searchVerse,buildPatterns,bestFor,searchVerseForMeter,align,METERS};')();
let fail=0;
const check=(name,ok,got)=>{if(!ok){fail++;console.log('✗',name,got||'');}};
// الإملاء
for(const [w,x] of [['هَذَا','/o/o'],['هٰذَا','/o/o'],['هَؤُلَاءِ','/o//o/'],['كِتَابًا','//o/o'],['كِتَاباً','//o/o'],['لِلشَّمْسِ','/o/o/'],['لِلْقَمَرِ','/o///'],['فَاصْبَحِينَا','/o//o/o'],['وَاسْتَمَعَ','/o///'],['أُولَئِكَ','//o//'],['كَافَّةً','/oo//o']]){
  const s=E.readings(w)[0].sym;check(w,s===x,s+' ≠ '+x);
}
// شواهد الأوزان
const V=[
 ['قِفَا نَبْكِ مِنْ ذِكْرَى حَبِيبٍ وَمَنْزِلِ','بِسِقْطِ اللِّوَى بَيْنَ الدَّخُولِ فَحَوْمَلِ','الطويل'],
 ['أَلَا هُبِّي بِصَحْنِكِ فَاصْبَحِينَا','وَلَا تُبْقِي خُمُورَ الْأَنْدَرِينَا','الوافر'],
 ['هَلْ غَادَرَ الشُّعَرَاءُ مِنْ مُتَرَدَّمِ','أَمْ هَلْ عَرَفْتَ الدَّارَ بَعْدَ تَوَهُّمِ','الكامل'],
 ['آذَنَتْنَا بِبَيْنِهَا أَسْمَاءُ','رُبَّ ثَاوٍ يُمَلُّ مِنْهُ الثَّوَاءُ','الخفيف'],
 ['عَفَتِ الدِّيَارُ مَحَلُّهَا فَمُقَامُهَا','بِمِنًى تَأَبَّدَ غَوْلُهَا فَرِجَامُهَا','الكامل'],
 ['الْخَيْلُ وَاللَّيْلُ وَالْبَيْدَاءُ تَعْرِفُنِي','وَالسَّيْفُ وَالرُّمْحُ وَالْقِرْطَاسُ وَالْقَلَمُ','البسيط']
];
for(const [a,b,m] of V){const res=E.searchVerse(E.readings(a),E.readings(b));const t=res.list[0];check(m+': '+a,t.bahr===m&&t.d===0,t.bahr+' أخطاء '+t.d);}
// ميزة كتابة قصيدة
const W=[
 ['الطويل','قِفَا نَبْكِ مِنْ ذِكْرَى حَبِيبٍ وَمَنْزِلِ','بِسِقْطِ اللِّوَى بَيْنَ الدَّخُولِ فَحَوْمَلِ'],
 ['الوافر','أَلَا هُبِّي بِصَحْنِكِ فَاصْبَحِينَا','وَلَا تُبْقِي خُمُورَ الْأَنْدَرِينَا'],
 ['الكامل','هَلْ غَادَرَ الشُّعَرَاءُ مِنْ مُتَرَدَّمِ','أَمْ هَلْ عَرَفْتَ الدَّارَ بَعْدَ تَوَهُّمِ'],
 ['الخفيف','آذَنَتْنَا بِبَيْنِهَا أَسْمَاءُ','رُبَّ ثَاوٍ يُمَلُّ مِنْهُ الثَّوَاءُ']
];
for(const [m,a,b] of W){
  const res=E.searchVerseForMeter(E.readings(a),E.readings(b),m+'|تام');
  check('كتابة قصيدة / '+m,!!res&&res.list[0].d===0,res&&res.list[0].d);
}
const waslQamari=E.readings('فِي الْقَلْبِ')[0];
check('حذف حرف المد عند التقاء الساكنين مع لام قمرية',!waslQamari.units.some(u=>u.ch==='ي')&&waslQamari.sym.startsWith('/o'),waslQamari.sym);
const waslShamsi=E.readings('فِي الشَّمْسِ')[0];
check('حذف حرف المد قبل الحرف الشمسي المشدد',!waslShamsi.units.some(u=>u.ch==='ي')&&waslShamsi.sym.startsWith('/o'),waslShamsi.sym);
const noCollision=E.readings('فِي بَيْتٍ')[0];
check('عدم حذف حرف المد قبل متحرك',noCollision.units.some(u=>u.ch==='ي'),noCollision.sym);
const wrong=E.searchVerseForMeter(E.readings(W[0][1]),E.readings(W[0][2]),'الوافر|تام');
check('رفض البحر المخالف',!!wrong&&wrong.list[0].d>0,wrong&&wrong.list[0].d);
check('علامة الحركات غير الموثقة',E.readings('قفا نبك').some(x=>x.sym.includes('?')));
check('لا تظهر علامة استفهام عربية',!html.includes('؟')&&html.includes('التوثيق ناقص'));
check('اسم الميزة',html.includes('كتابة قصيدة')&&!html.includes('اكتب على بحر'));
// مقارنة البحث السريع بالمسح الكامل في حالات عشوائية
let used=0,N=300,seed=7;const P=E.buildPatterns();const rnd=n=>(seed=seed*48271%2147483647)%n;
for(let i=0;i<N;i++){
  const s=[...P[rnd(P.length)].code];for(let e=rnd(3);e;e--)s[rnd(s.length)]=rnd(2)?'o':'/';
  const reads=[{sym:s.join(''),used:[]}];
  const min=Math.min(...P.map(p=>E.bestFor(reads,p,64).d));
  const res=E.searchShatr(reads);used+=res.compared;check('مقارنة سريعة '+s.join(''),res.list[0].d===min);
}
console.log('أنماط:',P.length,'· خيارات كتابة القصيدة:',E.METERS.length,'· الحالات العشوائية:',N,'· متوسط المقارنات:',Math.round(used/N),'· الإخفاقات:',fail);
if(fail)process.exit(1);
