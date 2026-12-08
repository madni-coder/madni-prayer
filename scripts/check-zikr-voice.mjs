// Self-check for src/lib/zikrVoice.js matcher: node scripts/check-zikr-voice.mjs
const { matchZikr, createCounter } = await import(process.cwd() + "/src/lib/zikrVoice.js");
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
console.log("OK");
