// scripts/lib/cipai-lp.ts — LyricPatterns《欽定詞譜》数字本补谱：夹具 → 体字段（纯函数，复制不创作）
// 机械规则（一处决定）：
//   谱行＝○平 ●仄；<font color="#FF6600">X</font>＝平韵脚、#3333FF＝仄韵脚（X 为该位平仄字）；色后「協」＝叶（协韵）。
//   句＝例词标点断句（。、，皆断句；「、」句尾标读）；条（pingze 元素）＝至「。」为止；行（<br> 界）＝片。
//   lines＝逐句字数；rhymes＝有色句尾的句序（0 起全篇累计）；stanzas＝逐片句数。
//   tone＝韵脚全同色取该色（'平韵'/'仄韵'）；色序恰两段＝'换韵'（rhymes 嵌套两组）；否则多数色（平仄互叶，平数≥仄数取平）。
//   label＝vi 0 为'正体'，余'又一体（首句）'；note＝节名·作者（简体夹具侧已机转，去尾句号，互相包含则去重）。
export interface LpRow { example: string; exampleSimp: string; pattern: string }
export interface LpBlock { section: string; sectionTrad: string; author: string; authorTrad: string; rows: LpRow[] }
export interface LpTune {
  id: string;
  name: string;
  nameTrad: string;
  alias: string[];
  pinyins: string[];
  page: string;
  blocks: LpBlock[];
}
export interface LpVariantFields {
  label: string;
  lines: number[];
  rhymes: number[] | number[][];
  stanzas: number[];
  tone: string;
  example: string;
  pingze: string[];
  note?: string;
}

interface ToneToken { tone: '平' | '仄'; rhyme: '平' | '仄' | null; xie: boolean }
export interface ExamplePhrase { chars: string; punct: string }

const PATTERN_TOKEN = /<font color="#(FF6600|3333FF)">([○●])<\/font>(協)?|([○●])|　|協/gy;
const EXAMPLE_PUNCT = new Set(['。', '，', '、']);
const HAN = /\p{Script=Han}/u;

/** 谱行原样 HTML → 逐位平仄＋韵脚（着色）＋叶（協）；未知字符/游离協一律抛 */
export function parseLpPattern(pattern: string): ToneToken[] {
  const src = pattern.trim();
  const tokens: ToneToken[] = [];
  for (let i = 0; i < src.length; ) {
    PATTERN_TOKEN.lastIndex = i;
    const m = PATTERN_TOKEN.exec(src);
    if (!m || m.index !== i) {
      if (src[i] !== ' ') throw new Error(`谱行有未知字符：${src.slice(i, i + 8)}`);
      i += 1;
      continue;
    }
    if (m[2] !== undefined) tokens.push({ tone: m[2] === '○' ? '平' : '仄', rhyme: m[1] === 'FF6600' ? '平' : '仄', xie: m[3] === '協' });
    else if (m[4] !== undefined) tokens.push({ tone: m[4] === '○' ? '平' : '仄', rhyme: null, xie: false });
    else if (m[0] === '協') throw new Error('「協」不跟在韵脚字后');
    // 　（分段空格）纯展示，跳过
    i += m[0].length;
  }
  if (tokens.length === 0) throw new Error('谱行无平仄字');
  return tokens;
}

/** 例词 → 逐句（标点皆断句，随句留尾标）；非汉字一律抛 */
export function parseLpExample(example: string): ExamplePhrase[] {
  const phrases: ExamplePhrase[] = [];
  let buf = '';
  for (const ch of example.trim()) {
    if (EXAMPLE_PUNCT.has(ch)) {
      phrases.push({ chars: buf, punct: ch });
      buf = '';
      continue;
    }
    if (!HAN.test(ch)) throw new Error(`例词有未知字符：${ch}`);
    buf += ch;
  }
  if (buf !== '') phrases.push({ chars: buf, punct: '' });
  if (phrases.length === 0) throw new Error('例词无句');
  return phrases;
}

function firstPhraseOf(example: string): string {
  return (example.split(/[，。；、？！,;?!]/)[0] ?? '').trim();
}

function noteOf(block: LpBlock): string | undefined {
  const clean = (s: string) => s.trim().replace(/。+$/, '');
  const section = clean(block.section);
  const author = clean(block.author);
  const parts = section && author && section.includes(author) ? [section]
    : section && author && author.includes(section) ? [author]
    : [section, author].filter(Boolean);
  return parts.length ? parts.join('·') : undefined;
}

/** 一个体块（一谱多行＝多片）→ 体字段；字数/句尾闸不过即抛，绝不猜修 */
export function lpVariant(block: LpBlock, vi: number): LpVariantFields {
  const lines: number[] = [];
  const rhymesFlat: number[] = [];
  const stanzas: number[] = [];
  const pingze: string[] = [];
  const colors: ('平' | '仄')[] = [];
  const example = block.rows.map((r) => r.exampleSimp).join('');
  let offset = 0;

  for (const row of block.rows) {
    const tokens = parseLpPattern(row.pattern);
    const phrases = parseLpExample(row.example);
    const charCount = phrases.reduce((a, p) => a + p.chars.length, 0);
    if (charCount !== tokens.length) throw new Error(`例词字数 ${charCount} ≠ 谱字数 ${tokens.length}`);
    stanzas.push(phrases.length);

    let element = '';
    let cursor = 0;
    phrases.forEach((p, pi) => {
      const slice = tokens.slice(cursor, cursor + p.chars.length);
      cursor += p.chars.length;
      for (const t of slice.slice(0, -1)) {
        if (t.rhyme !== null) throw new Error('韵脚字不在句尾');
      }
      const tail = slice[slice.length - 1];
      const gi = offset + pi;
      lines.push(p.chars.length);
      let marker: string;
      if (tail.rhyme !== null) {
        rhymesFlat.push(gi);
        colors.push(tail.rhyme);
        marker = tail.xie ? '叶' : '韵';
      } else {
        marker = p.punct === '、' ? '读' : '句';
      }
      element += slice.map((t) => t.tone).join('') + marker;
      if (p.punct === '。' || p.punct === '' || pi === phrases.length - 1) {
        pingze.push(element);
        element = '';
      }
    });
    offset += phrases.length;
  }

  if (colors.length === 0) throw new Error('全篇无韵脚');
  const runs: ('平' | '仄')[] = [];
  for (const c of colors) if (runs[runs.length - 1] !== c) runs.push(c);
  let tone: string;
  let rhymes: number[] | number[][];
  if (runs.length === 1) {
    tone = runs[0] === '平' ? '平韵' : '仄韵';
    rhymes = rhymesFlat;
  } else if (runs.length === 2) {
    tone = '换韵';
    const cut = colors.indexOf(runs[1]);
    rhymes = [rhymesFlat.slice(0, cut), rhymesFlat.slice(cut)];
  } else {
    tone = colors.filter((c) => c === '平').length * 2 >= colors.length ? '平韵' : '仄韵';
    rhymes = rhymesFlat;
  }

  const label = vi === 0 ? '正体' : `又一体（${firstPhraseOf(example)}）`;
  const note = noteOf(block);
  return { label, lines, rhymes, stanzas, tone, example, pingze, ...(note ? { note } : {}) };
}

/** 一调全部体块 → 逐体字段（#0＝正体） */
export function lpTuneVariants(tune: LpTune): LpVariantFields[] {
  return tune.blocks.map((b, i) => lpVariant(b, i));
}
