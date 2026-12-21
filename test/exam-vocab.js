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
  // pictures must exist
  const pw = (B.qa || []).filter(x => x[3]).map(x => x[3]).filter(h => !W.find(w => w.h === h));
  console.log('HSK' + lv, miss.size ? [...miss].map(([c, w]) => c + '(' + [...new Set(w)].join(',') + ')').join(' ') : 'OK', pw.length ? 'missing picture words: ' + pw.join(' ') : '');
  bad += miss.size + pw.length;
}
process.exit(bad ? 1 : 0);
