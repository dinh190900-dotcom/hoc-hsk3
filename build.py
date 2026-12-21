#!/usr/bin/env python3
"""Build app/data.js and app/strokes-N.json from src/*.txt."""
import json, os, re, shutil, sys
from pypinyin import lazy_pinyin, Style

ROOT = os.path.dirname(os.path.abspath(__file__))
STROKES = sys.argv[1] if len(sys.argv) > 1 else None

ERHUA = {'哪儿': 'nǎr', '这儿': 'zhèr', '那儿': 'nàr', '一点儿': 'yìdiǎnr', '有点儿': 'yǒudiǎnr',
         '一会儿': 'yíhuìr', '玩儿': 'wánr', '一下': 'yíxià', '二〇二六': 'èrlíng\'èrliù'}

lessons, words = [], []
cur = None
for line in open(os.path.join(ROOT, 'src/vocab.txt'), encoding='utf-8'):
    line = line.strip()
    if not line:
        continue
    if line.startswith('#'):
        n, lvl, title = line[1:].strip().split('|')
        cur = {'id': int(n), 'level': int(lvl), 'title': title, 'words': []}
        lessons.append(cur)
        continue
    h, p, hv, vi = line.split('|')
    words.append({'h': h, 'p': p, 'hv': hv, 'vi': vi, 'lv': cur['level'], 'ls': cur['id']})
    cur['words'].append(h)

wmap = {w['h']: w for w in words}

PROPER = {'越南': 'Yuènán', '英语': 'Yīngyǔ', '小明': 'Xiǎomíng', '王': 'Wáng'}
TONES = {'āēīōūǖ': 1, 'áéíóúǘ': 2, 'ǎěǐǒǔǚ': 3, 'àèìòùǜ': 4}

def tone_of(syl):
    for k, v in TONES.items():
        if any(c in syl for c in k):
            return v
    return 5

def fix_yi_bu(tokens, out):
    # Re-apply tone sandhi for standalone 一 and 不 tokens using the next syllable.
    for i, t in enumerate(tokens):
        if t not in ('一', '不'):
            continue
        nxt = next((out[j] for j in range(i + 1, len(tokens)) if out[j]), '')
        prev = tokens[i - 1] if i else ''
        if out[i] in ('bu', 'yi'):
            continue  # explicit neutral tone override
        if t == '不':
            out[i] = 'bú' if tone_of(nxt.split(' ')[0][:6]) == 4 else 'bù'
        else:
            if not nxt or prev in ('第', '十', '月') or re.match(r'[零一二三四五六七八九十]', tokens[i + 1] if i + 1 < len(tokens) else ''):
                out[i] = 'yī'
            else:
                out[i] = 'yí' if (tone_of(nxt[:6]) == 4 or (i + 1 < len(tokens) and tokens[i + 1] == '个')) else 'yì'
    return out

def sent_pinyin(tokens, ov=None):
    chars = ''.join(tokens)
    pys = lazy_pinyin(chars, style=Style.TONE, tone_sandhi=True, errors=lambda x: list(x))
    pyn = lazy_pinyin(chars, style=Style.TONE, errors=lambda x: list(x))
    # third-tone sandhi is never written; keep pypinyin's sandhi only for 一 and 不
    py = [a if c in '一不' else b for c, a, b in zip(chars, pys, pyn)] if len(pys) == len(chars) == len(pyn) else pyn
    out, i = [], 0
    for t in tokens:
        seg = py[i:i + len(t)]
        i += len(t)
        if ov and ov[len(out)]:
            out.append(ov[len(out)])
        elif not re.search(r'[\u4e00-\u9fff]', t):
            out.append('')
        elif t in PROPER:
            out.append(PROPER[t])
        elif t in ERHUA:
            out.append(ERHUA[t])
        elif t in wmap and t not in ('一', '不', '个'):
            out.append(wmap[t]['p'])
        elif t == '个':
            out.append('ge')
        else:
            out.append(''.join(seg))
    return fix_yi_bu(tokens, out)

import unicodedata
def parse_tok(t):
    m = re.match(r'^(.*)\{(.+)\}$', t)
    return (m.group(1), m.group(2)) if m else (t, None)
def strip_tone(x):
    return ''.join(c for c in unicodedata.normalize('NFD', x) if unicodedata.category(c) != 'Mn')

def syllabify(h, p):
    if len(h) > 1 and h.endswith('儿') and re.sub(r"[ '\-]", '', p).endswith('r') and not strip_tone(p).lower().endswith('er'):
        r = syllabify(h[:-1], re.sub(r"[ '\-]", '', p)[:-1])
        return r[:-1] + [r[-1] + 'r'] if r else None
    clean = re.sub(r"[ '\-]", '', p)
    plain = strip_tone(clean).lower()
    base = lazy_pinyin(h, style=Style.NORMAL, errors=lambda x: list(x))
    out, i = [], 0
    for k, b in enumerate(base):
        b = b.replace('v', 'u')
        if k == len(base) - 1:
            n = len(clean) - i
        elif plain[i:i + len(b)] == b.replace('ü', 'u'):
            n = len(b)
        else:
            # try the alternatives pypinyin knows for this char
            alts = [a.replace('v', 'u') for a in __import__('pypinyin').pinyin(h[k], style=Style.NORMAL, heteronym=True)[0]]
            n = next((len(a) for a in alts if plain[i:i + len(a)] == a.replace('ü', 'u')), None)
            if n is None:
                return None
        out.append(clean[i:i + n])
        i += n
    if ''.join(out) != clean or any(not x for x in out):
        return None
    return out

bad = []
for w in words:
    sy = syllabify(w['h'], w['p'])
    if sy is None:
        bad.append(w['h'] + '/' + w['p'])
        sy = [w['p']]
    w['sy'] = sy
PH = os.path.join(ROOT, 'src/photos.json')
if os.path.exists(PH):
    phm = json.load(open(PH, encoding='utf-8'))
    import urllib.parse
    CP = os.path.join(ROOT, 'src/photo_credits.json')
    CRED = json.load(open(CP, encoding='utf-8')) if os.path.exists(CP) else {}
    BADPH = set(open(os.path.join(ROOT, 'src/photo_bad.txt'), encoding='utf-8').read().split()) if os.path.exists(os.path.join(ROOT, 'src/photo_bad.txt')) else set()
    for w in words:
        v = phm.get(w['h'])
        if v and os.path.exists(os.path.join(ROOT, 'app/photo', v['f'] + '.webp')) and not v.get('bad') and w['h'] not in BADPH:
            fn = v['file'].split('?')[0]
            cr = CRED.get(v['file']) or CRED.get(fn) or {}
            w['ph'] = {'f': v['f'], 'a': cr.get('a') or 'Không rõ tác giả', 'l': cr.get('l') or 'xem trang ảnh',
                       'u': 'https://commons.wikimedia.org/wiki/File:' + urllib.parse.quote(fn.replace(' ', '_')), 'lu': cr.get('lu', '')}
    print('photos', sum(1 for w in words if 'ph' in w))
# hand-drawn SVG illustrations replace the emoji pictures; no emoji is shipped any more
# sources live in src/ill; they ship as one bundle (app/ill.js) to stay far below the file limit
ILL = os.path.join(ROOT, 'src/ill')
ILLB = {}
for w in words:
    key = '-'.join('%x' % ord(c) for c in w['h'])
    fp = os.path.join(ILL, key + '.svg')
    if os.path.exists(fp):
        w['il'] = key; ILLB[key] = re.sub(r'>\s+<', '><', open(fp, encoding='utf-8').read().strip())
with open(os.path.join(ROOT, 'app/ill.js'), 'w', encoding='utf-8') as f:
    f.write('window.HSK_ILL=' + json.dumps(ILLB, ensure_ascii=False, separators=(',', ':')) + ';\n')
if os.path.isdir(os.path.join(ROOT, 'app/ill')): shutil.rmtree(os.path.join(ROOT, 'app/ill'))
if os.path.isdir(os.path.join(ROOT, 'app/img')): shutil.rmtree(os.path.join(ROOT, 'app/img'))
print('illustrations', sum(1 for w in words if 'il' in w), 'photos', sum(1 for w in words if 'ph' in w), 'no picture', sum(1 for w in words if 'il' not in w and 'ph' not in w))
print('emoji', sum(1 for w in words if 'e' in w), '/', len(words), 'missing', [w['h'] for w in words if 'e' not in w][:20])
if bad:
    print('syllabify failed:', bad)

grammar = {}
g = None
for line in open(os.path.join(ROOT, 'src/grammar.txt'), encoding='utf-8'):
    line = line.rstrip('\n')
    if not line.strip():
        continue
    if line.startswith('@'):
        n, title, pattern = line[1:].split('|')
        g = {'title': title, 'pattern': pattern, 'expl': '', 'ex': []}
        grammar[int(n)] = g
    elif line.startswith('>'):
        g['expl'] += line[1:].strip()
    elif line.startswith('-'):
        zh, vi = line[1:].strip().split('|')
        raw = [parse_tok(t) for t in zh.split(' ') if t]
        toks = [t for t, _ in raw]
        ps = sent_pinyin(toks, [o for _, o in raw])
        sy = []
        for t, p in zip(toks, ps):
            if not p:
                sy.append([])
                continue
            r = syllabify(t, p)
            if r is None:
                bad.append(t + '/' + p)
                r = [p]
            sy.append(r)
        g['ex'].append({'t': toks, 'p': sy, 'vi': vi})

if bad:
    print('syllabify failed (all):', bad)
DICT = set(wmap) | set(ERHUA)
def seg_words(run):
    # greedy longest match against the course vocabulary, so 一/不 sandhi and neutral tones apply per word
    toks, i = [], 0
    while i < len(run):
        for n in range(min(4, len(run) - i), 0, -1):
            if n == 1 or run[i:i + n] in DICT:
                toks.append(run[i:i + n]); i += n; break
    return toks
def zh_segments(text):
    out = []
    for part in re.split(r'([\u4e00-\u9fff]+)', text):
        if not part:
            continue
        if re.match(r'[\u4e00-\u9fff]', part):
            toks = seg_words(part)
            for t, p in zip(toks, sent_pinyin(toks)):
                r = syllabify(t, p)
                out.append({'t': t, 'p': r if r else [p]})
        else:
            out.append(part)
    return out
for gg in grammar.values():
    gg['es'] = zh_segments(gg['expl']); gg['ps'] = zh_segments(gg['pattern'])
def sent_obj(zh):
    raw = [parse_tok(t) for t in zh.split(' ') if t]
    toks = [t for t, _ in raw]
    ps = sent_pinyin(toks, [o for _, o in raw]); sy = []
    for t, p in zip(toks, ps):
        r = syllabify(t, p) if p else []
        sy.append(r if r is not None else [p])
    return {'t': toks, 'p': sy}
mp = os.path.join(ROOT, 'src/mistakes.txt')
if os.path.exists(mp):
    for line in open(mp, encoding='utf-8'):
        if line.strip() and not line.startswith('#'):
            n, bad_, good, vi = line.strip().split('|')
            grammar[int(n)].setdefault('mx', []).append({'bad': sent_obj(bad_), 'good': sent_obj(good), 'vi': zh_segments(vi)})
for l in lessons:
    l['g'] = grammar.get(l['id'])
    assert l['g'], f"no grammar for lesson {l['id']}"

os.makedirs(os.path.join(ROOT, 'app'), exist_ok=True)
with open(os.path.join(ROOT, 'app/data.js'), 'w', encoding='utf-8') as f:
    f.write('// Generated by build.py from src/vocab.txt and src/grammar.txt\n')
    f.write('window.HSK_WORDS=' + json.dumps(words, ensure_ascii=False, separators=(',', ':')) + ';\n')
    f.write('window.HSK_LESSONS=' + json.dumps(lessons, ensure_ascii=False, separators=(',', ':')) + ';\n')

# Stroke data, grouped by the level in which a character first appears.
if STROKES:
    seen, by_level, missing = set(), {1: {}, 2: {}, 3: {}}, []
    for w in words:
        for ch in w['h']:
            if ch in seen:
                continue
            seen.add(ch)
            fp = os.path.join(STROKES, ch + '.json')
            if os.path.exists(fp):
                d = json.load(open(fp, encoding='utf-8'))
                by_level[w['lv']][ch] = {'strokes': d['strokes'], 'medians': d['medians']}
            else:
                missing.append(ch)
    for lv, d in by_level.items():
        with open(os.path.join(ROOT, f'app/strokes-{lv}.json'), 'w', encoding='utf-8') as f:
            json.dump(d, f, ensure_ascii=False, separators=(',', ':'))
    print('stroke chars', {k: len(v) for k, v in by_level.items()}, 'missing', missing)

# ---------- character structure (makemeahanzi dictionary) ----------
MMAH = os.environ.get('MMAH')
if MMAH:
    dic = {}
    for line in open(MMAH, encoding='utf-8'):
        x = json.loads(line); dic[x['character']] = x
    rads = {}
    for line in open(os.path.join(ROOT, 'src/radicals.txt'), encoding='utf-8'):
        if line.strip():
            c, n, m = line.strip().split('|'); rads[c] = (n, m)
    hints = {}
    for line in open(os.path.join(ROOT, 'src/hints.txt'), encoding='utf-8'):
        if line.strip():
            c, h = line.strip().split('|', 1); hints[c] = h
    single = {w['h']: w for w in words if len(w['h']) == 1}
    ARITY = {c: 3 for c in '⿲⿳'}
    def top_components(ids):
        # returns (operator, [component strings]) for the top level of an IDS string
        if not ids or ids[0] not in '⿰⿱⿲⿳⿴⿵⿶⿷⿸⿹⿺⿻':
            return None, []
        def parse(i):
            ch = ids[i]
            if ch in '⿰⿱⿲⿳⿴⿵⿶⿷⿸⿹⿺⿻':
                n = ARITY.get(ch, 2); j = i + 1; parts = []
                for _ in range(n):
                    sub, j = parse(j); parts.append(sub)
                return ch + ''.join(parts), j
            return ch, i + 1
        op = ids[0]; j = 1; comps = []
        for _ in range(ARITY.get(op, 2)):
            sub, j = parse(j); comps.append(sub)
        return op, comps
    def comp_info(c):
        if c in rads:
            return {'c': c, 'n': 'Bộ ' + rads[c][0], 'm': rads[c][1]}
        if c in single:
            return {'c': c, 'n': single[c]['hv'].capitalize(), 'm': single[c]['vi']}
        x = dic.get(c)
        if x and x.get('pinyin'):
            return {'c': c, 'n': x['pinyin'][0], 'm': ''}
        return {'c': c, 'n': '', 'm': ''}
    TY_FIX = {'你': {'ty': 'pictophonetic', 'se': '亻', 'ph': '尔'}, '他': {'ty': 'pictophonetic', 'se': '亻', 'ph': '也'}, '她': {'ty': 'pictophonetic', 'se': '女', 'ph': '也'}}
    chars = {}
    for w in words:
        for c in w['h']:
            if c in chars or c not in dic:
                continue
            x = dic[c]
            op, comps = top_components(x.get('decomposition', ''))
            comps = [k for k in comps if k and k != '？']
            ety = x.get('etymology') or {}
            info = {'r': comp_info(x['radical']), 'op': op or '',
                    'k': [comp_info(k) if len(k) == 1 else {'c': k, 'n': '', 'm': ''} for k in comps],
                    'ty': ety.get('type', ''), 'm': [ (m[0] if m else -1) for m in x.get('matches', [])]}
            if ety.get('semantic'): info['se'] = ety['semantic']
            if ety.get('phonetic'): info['ph'] = ety['phonetic']
            if c in hints: info['h'] = hints[c]
            if c in TY_FIX: info.update(TY_FIX[c])
            chars[c] = info
    with open(os.path.join(ROOT, 'app/chars.json'), 'w', encoding='utf-8') as f:
        json.dump(chars, f, ensure_ascii=False, separators=(',', ':'))
    print('chars', len(chars))

# ---------- library ----------

def lib_line(zh):
    raw = [t for t in zh.split(' ') if t]
    toks = [parse_tok(t) for t in raw]
    plain = [t for t, _ in toks]
    ps = sent_pinyin(plain, [o for _, o in toks])
    sy = []
    for (t, ov), p in zip(toks, ps):
        if ov:
            p = ov
        if not p:
            sy.append([]); continue
        r = syllabify(t, p)
        sy.append(r if r else [p])
    return {'t': plain, 'p': sy}

lib = {'stories': [], 'songs': [], 'poems': []}
cur = None
for line in open(os.path.join(ROOT, 'src/library.txt'), encoding='utf-8'):
    line = line.rstrip('\n')
    if not line.strip() or line.startswith('#'):
        continue
    if line.startswith('@'):
        f = line[1:].split('|')
        kind = f[0]
        if kind == 'story':
            cur = {'id': f[1], 'zh': f[2], 'vi': f[3], 'lv': int(f[4]), 'art': f[5], 'sum': f[6], 'pages': []}
            lib['stories'].append(cur)
        elif kind == 'song':
            cur = {'id': f[1], 'zh': f[2], 'vi': f[3], 'note': f[4], 'q': f[5], 'lines': []}
            lib['songs'].append(cur)
        else:
            cur = {'id': f[1], 'zh': f[2], 'vi': f[3], 'au': f[4], 'auvi': f[5], 'note': f[6], 'lines': []}
            lib['poems'].append(cur)
        cur['kind'] = kind
        continue
    if line.strip() == '=':
        cur['pages'].append([]); continue
    if line.startswith('- '):
        parts = line[2:].split('|')
        item = lib_line(parts[0]); item['vi'] = parts[1]
        if len(parts) > 2: item['hv'] = parts[2]
        (cur['pages'][-1] if cur['kind'] == 'story' else cur['lines']).append(item)

# glossary for words that are not in the HSK list
extra = {}
ep = os.path.join(ROOT, 'src/extra.txt')
if os.path.exists(ep):
    for line in open(ep, encoding='utf-8'):
        if line.strip() and not line.startswith('#'):
            k, hv, vi = line.strip().split('|'); extra[k] = {'hv': hv, 'vi': vi}
unknown = []
def walk(items):
    for it in items:
        for t, sy in zip(it['t'], it['p']):
            if sy and t not in wmap and t not in extra and (t + '/' + ''.join(sy)) not in extra and t not in unknown:
                unknown.append(t)
for st in lib['stories']:
    for pg in st['pages']: walk(pg)
for so in lib['songs']: walk(so['lines'])
if unknown:
    print('no gloss:', ' '.join(unknown))
lib['extra'] = extra
with open(os.path.join(ROOT, 'app/library.js'), 'w', encoding='utf-8') as f:
    f.write('// Generated by build.py from src/library.txt and src/extra.txt\n')
    f.write('window.HSK_LIBRARY=' + json.dumps(lib, ensure_ascii=False, separators=(',', ':')) + ';\n')
print('library', {k: len(v) for k, v in lib.items()})

print('lessons', len(lessons), 'words', len(words), 'examples', sum(len(g['ex']) for g in grammar.values()))

# toneless pinyin of common characters, to accept homophones in the speaking step
from pypinyin import pinyin as _py
common = set()
for code in range(0xB0A1, 0xD7FA):
    try:
        ch = bytes([code >> 8, code & 0xFF]).decode('gb2312')
    except Exception:
        continue
    common.add(ch)
for w in words: common.update(w['h'])
pyt = {}
for ch in sorted(common):
    if re.match(r'[\u4e00-\u9fff]', ch):
        pyt[ch] = ','.join(sorted(set(x.replace('ü', 'v') for x in _py(ch, style=Style.NORMAL, heteronym=True)[0])))
with open(os.path.join(ROOT, 'app/charpy.json'), 'w', encoding='utf-8') as f:
    json.dump(pyt, f, ensure_ascii=False, separators=(',', ':'))
print('charpy', len(pyt))
