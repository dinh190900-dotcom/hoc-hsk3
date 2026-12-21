// Checks that every exam sentence uses only words of its level or lower (greedy longest match over the HSK list).
global.window = {};
require('../app/data.js'); require('../app/exam-bank.js');
const W = window.HSK_WORDS, E = window.HSK_EXAM;
// names and fixed parts that real HSK papers also use
const EXTRA = ['小明', '小王', '小李', '小张', '王', '李', '张', '男', '女', '问', '儿', '们', '这儿', '那儿', '哪儿', '前', '后', '上', '下', '色', '点儿', '一点儿', '天', '口', '外面', '里面'];
const PUNCT = /[，。？！、：；“”‘’（）《》\s0-9—…]/;
let bad = 0;
for (const lv of [1, 2, 3]) {
  const dict = new Set(W.filter(w => w.lv <= lv).map(w => w.h).concat(EXTRA));
  const max = Math.max(...[...dict].map(x => x.length));
  const miss = new Map();
  const check = (s, where) => {
    for (let i = 0; i < s.length;) {
      if (PUNCT.test(s[i])) { i++; continue; }
      let k = Math.min(max, s.length - i);
      while (k > 0 && !dict.has(s.substr(i, k))) k--;
      if (!k) { const c = s[i]; miss.set(c, (miss.get(c) || []).concat(where)); i++; } else i += k;
    }
  };
  const B = E[lv];
  (B.qa || []).forEach((x, i) => { check(x[0], 'qa' + i); check(x[1], 'qa' + i); });
  (B.dq || []).forEach((x, i) => { x[0].forEach(l => check(l.replace(/^[男女]：/, ''), 'dq' + i)); check(x[1], 'dq' + i); x[2].forEach(o => check(o, 'dq' + i)); });
  (B.tf || []).forEach((x, i) => { check(x[0], 'tf' + i); check(x[1], 'tf' + i); });
  (B.pq || []).forEach((x, i) => { check(x[0], 'pq' + i); check(x[1], 'pq' + i); x[2].forEach(o => check(o, 'pq' + i)); });
  // pictures must exist, have a picture and be in the level
  const pw = (B.qa || []).filter(x => x[3]).map(x => x[3]).filter(h => { const w = W.find(w => w.h === h); return !w || !(w.ph || w.il) || w.lv > lv; });
  // answer indexes point at an option
  [...(B.dq || []), ...(B.pq || [])].forEach((x, i) => { if (!(x[3] >= 0 && x[3] < x[2].length)) { console.log('bad answer index', lv, x[1]); bad++; } });
  // each fixed paper (items dealt round-robin within a group) has enough of every kind
  const SETS = 4, need = { 1: { pic: 5, qa: 10, s: 5, l: 0, tf: 0, pq: 0 }, 2: { pic: 10, qa: 20, s: 10, l: 5, tf: 5, pq: 0 }, 3: { pic: 10, qa: 20, s: 10, l: 10, tf: 10, pq: 10 } }[lv];
  const per = (arr, n) => Math.floor((arr || []).length / SETS) >= n;
  const pic = (B.qa || []).filter(x => x[3]), short = (B.dq || []).filter(x => x[0].length < 4), long = (B.dq || []).filter(x => x[0].length >= 4);
  const ok = per(pic, need.pic) && Math.floor(pic.length / SETS) + Math.floor((B.qa.length - pic.length) / SETS) >= need.qa && per(short, need.s) && per(long, need.l) && per(B.tf, need.tf) && per(B.pq, need.pq);
  if (!ok) { console.log('HSK' + lv, 'bank too small for', SETS, 'papers', { pic: pic.length, qa: B.qa.length, short: short.length, long: long.length, tf: (B.tf || []).length, pq: (B.pq || []).length }); bad++; }
  // no duplicate questions
  const keys = [...(B.qa || []).map(x => x[0] + x[1]), ...(B.dq || []).map(x => x[0].join('') + x[1]), ...(B.tf || []).map(x => x[0] + x[1]), ...(B.pq || []).map(x => x[0] + x[1])];
  const dup = keys.filter((k, i) => keys.indexOf(k) !== i); if (dup.length) { console.log('HSK' + lv, 'duplicate items', dup); bad++; }
  console.log('HSK' + lv, miss.size ? [...miss].map(([c, w]) => c + '(' + [...new Set(w)].join(',') + ')').join(' ') : 'OK', pw.length ? 'missing picture words: ' + pw.join(' ') : '');
  bad += miss.size + pw.length;
}
process.exit(bad ? 1 : 0);
