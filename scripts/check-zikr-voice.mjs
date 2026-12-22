// Self-check for src/lib/zikrVoice.js matcher: node scripts/check-zikr-voice.mjs
const { looseZikr, matchZikr, createCounter, newChain, stepChain } = await import(process.cwd() + "/src/lib/zikrVoice.js");
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`); };
eq(matchZikr("Subhan Allah subhanallah Sobhanallah"), [0, 0, 0], "latin subhan");
eq(matchZikr("Alhamdulillah, al humdulillah"), [1, 1], "latin hamd");
eq(matchZikr("Allahu Akbar allah akber Allahu Akhbar Allah acbar"), [2, 2, 2, 2], "latin akbar");
eq(matchZikr("سُبْحَانَ اللَّهِ الحمد لله الله أكبر"), [0, 1, 2], "arabic");
eq(matchZikr("سبحان اللہ الحمد للہ اللہ اکبر"), [0, 1, 2], "urdu");
eq(matchZikr("सुब्हान अल्लाह सुभान अल्लाह अल्हम्दुलिल्लाह अलहमदुलिल्लाह अल्लाहु अकबर"), [0, 0, 1, 1, 2], "hindi");
eq(matchZikr("محمد मोहम्मद Muhammad hello allah"), [], "no false hits");
const got = [];
const c = createCounter((k) => got.push(k));
c.feed(0, "subhanallah"); c.feed(0, "subhanallah subhanallah"); c.feed(0, "subhanallah"); c.feed(0, "subhanallah subhanallah allahu akbar");
eq(c.feed(1, "alhamdulillah"), 1, "feed returns count");
eq(c.feed(2, "hello"), 0, "no zikr → 0");
eq(got, [0, 0, 2, 1], "counter deltas");
got.length = 0;
c.feed(3, "alhamdulillah"); c.feed(3, "subhanallah alhamdulillah");
eq(got, [1, 0], "inserted earlier word does not re-send the later one");
eq(new Set(newChain()).size, 3, "ladi has three different zikr");
eq(matchZikr("لَا إِلَٰهَ إِلَّا اللَّهُ أَسْتَغْفِرُ اللَّهَ لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ بِسْمِ اللَّهِ مَا شَاءَ اللَّهُ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ صَلَّى اللَّهُ عَلَىٰ مُحَمَّدٍ يَا رَسُولَ اللَّهِ يَا حَبِيبَ اللَّهِ يَا نَبِيَّ اللَّهِ"), [3, 4, 5, 6, 7, 8, 9, 10, 11, 12], "new zikr arabic");
eq(matchZikr("La ilaha illallah astaghfirullah la hawla wala quwwata illa billah bismillah mashaallah sallallahu alaihi wasallam sallallahu alaa Mohammad ya rasool allah ya habeeb allah yaa nabi allah"), [3, 4, 5, 6, 7, 8, 9, 10, 11, 12], "new zikr latin");
eq(matchZikr("ला इलाहा इल्लल्लाह अस्तग़फ़िरुल्लाह लाहौल वला क़ुव्वत इल्ला बिल्लाह बिस्मिल्लाह माशाअल्लाह सल्लल्लाहु अलैहि वसल्लम सल्लल्लाहु अला मोहम्मद या रसूल अल्लाह या हबीब अल्लाह या नबी अल्लाह"), [3, 4, 5, 6, 7, 8, 9, 10, 11, 12], "new zikr hindi");
eq(matchZikr("ﷺ"), [8], "salawat symbol");
for (const half of ["la hawla", "لَا حَوْلَ وَلَا قُوَّةَ", "लाहौल वला", "la ilaha", "لَا إِلَٰهَ", "ya rasool", "يَا حَبِيبَ", "या नबी"])
    eq(matchZikr(half), [], `half said: ${half}`);
eq(matchZikr("sallallahu"), [], "half a salawat is not counted: could be either one");
for (let i = 0; i < 300; i++) {
    const c3 = newChain(i % 13);
    if (c3[0] === i % 13 || new Set(c3).size !== 3) throw new Error(`last zikr opened the next ladi: ${c3}`);
}
let st = { chain: [2, 0, 1], pos: 0, streak: 0 };
st = stepChain(st, 0);
eq([st.pos, st.pts, st.hit], [0, -5, false], "wrong zikr stays put");
st = stepChain(stepChain(st, 2), 0);
eq([st.pos, st.pts, st.streak], [2, 10, 2], "advances in order");
eq(stepChain(st, 2), null, "repeat of a green zikr is ignored");
st = stepChain(st, 1);
eq([st.pos, st.pts, st.done], [0, 30, true], "ladi bonus, then a fresh ladi");
eq(["Allah", "الله", "subhana", "سبحان", "sallallahu", "صلى الله", "Muhammad", "akba", "الله اكب"].map(looseZikr), [3, 3, 0, 0, 9, 9, 9, 2, 2], "a child's half zikr");
eq(["hello mummy", "مرحبا", "papa dekho", ""].map(looseZikr), [-1, -1, -1, -1], "plain talk is not zikr");
console.log("OK");
