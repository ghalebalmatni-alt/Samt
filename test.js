// التشغيل: node test.js index.html
const fs=require('fs');
const src=fs.readFileSync(process.argv[2]||'index.html','utf8').split('<script>')[1].split('/* ===== العرض ===== */')[0].replace(/^\s*\(function\(\)\{\s*'use strict';/,'');
const E=new Function(src+';return {readings,searchShatr,searchVerse,buildPatterns,bestFor};')();
let fail=0;const check=(name,ok,got)=>{if(!ok){fail++;console.log('✗',name,got||'');}};
// 1) الإملاء
for(const [w,x] of [['هَذَا','/o/o'],['هٰذَا','/o/o'],['هَؤُلَاءِ','/o//o/'],['كِتَابًا','//o/o'],['كِتَاباً','//o/o'],['لِلشَّمْسِ','/o/o/'],['لِلْقَمَرِ','/o///'],['فَاصْبَحِينَا','/o//o/o'],['وَاسْتَمَعَ','/o///'],['أُولَئِكَ','//o//'],['كَافَّةً','/oo//o']]){
  const s=E.readings(w)[0].sym;check(w,s===x,s+' ≠ '+x);}
// 2) الشواهد (صدر، عجز، البحر)
const V=[
 ['قِفَا نَبْكِ مِنْ ذِكْرَى حَبِيبٍ وَمَنْزِلِ','بِسِقْطِ اللِّوَى بَيْنَ الدَّخُولِ فَحَوْمَلِ','الطويل'],
 ['أَلَا هُبِّي بِصَحْنِكِ فَاصْبَحِينَا','وَلَا تُبْقِي خُمُورَ الْأَنْدَرِينَا','الوافر'],
 ['هَلْ غَادَرَ الشُّعَرَاءُ مِنْ مُتَرَدَّمِ','أَمْ هَلْ عَرَفْتَ الدَّارَ بَعْدَ تَوَهُّمِ','الكامل'],
 ['آذَنَتْنَا بِبَيْنِهَا أَسْمَاءُ','رُبَّ ثَاوٍ يُمَلُّ مِنْهُ الثَّوَاءُ','الخفيف'],
 ['عَفَتِ الدِّيَارُ مَحَلُّهَا فَمُقَامُهَا','بِمِنًى تَأَبَّدَ غَوْلُهَا فَرِجَامُهَا','الكامل'],
 ['الْخَيْلُ وَاللَّيْلُ وَالْبَيْدَاءُ تَعْرِفُنِي','وَالسَّيْفُ وَالرُّمْحُ وَالْقِرْطَاسُ وَالْقَلَمُ','البسيط']
];
for(const [a,b,m] of V){const res=E.searchVerse(E.readings(a),E.readings(b));const t=res.list[0];check(m+': '+a,t.bahr===m&&t.d===0,t.bahr+' أخطاء '+t.d);}
// 3) المضاعفة تطابق المسح الكامل، وكم توفّر
let used=0,full=0,N=300;const P=E.buildPatterns();let seed=7;const rnd=n=>(seed=seed*48271%2147483647)%n;
for(let i=0;i<N;i++){
  const s=[...P[rnd(P.length)].code];for(let e=rnd(3);e;e--)s[rnd(s.length)]=rnd(2)?'o':'/';
  const reads=[{sym:s.join(''),used:[]}];
  const min=Math.min(...P.map(p=>E.bestFor(reads,p,64).d));
  const res=E.searchShatr(reads);used+=res.compared;full+=P.length;check('مضاعفة '+s.join(''),res.list[0].d===min);
}
console.log('أنماط:',P.length,'· المقارنات: المضاعفة',Math.round(used/N),'مقابل المسح',full/N,'· الإخفاقات:',fail);
