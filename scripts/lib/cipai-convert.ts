// scripts/lib/cipai-convert.ts — couyun 词谱 → 斟韵 一牌多体（纯函数，import-cipu.ts 与测试共用）
// 句读标记（韵句读叠换叶重）＝分行点；换 后的「平韵/仄韵/叶」是换韵标签不是格律字。
// 韵位一律以 rhyme_pos（字符位）为准反推行号——标记只管分行，不猜韵。
// 闸（G1–G5）由驱动器判进黑名单；此处只抛「格式级」意外（未知字符等）。

const TONE = new Set(['平', '仄', '中']);
const MARKERS = new Set(['韵', '句', '读', '叠', '换', '叶', '重']);
// 换 的标签：其后「平/仄＋韵或叶」或裸「韵/叶」才算标签（平后跟格律字＝句子还在走）
const HUAN_LABEL = /^(?:[平仄][叶韵]|[叶韵])/;

export interface Phrase { len: number; endOffset: number; marker: string; tone: string; residue?: boolean }

/** 拆一条 ge_lyu_sep → 每句 {字数, 句尾字符位, 记号, 句尾谱字}；残段标记 residue；未知字直接抛。
 *  endOffset＝句尾字的 0 基全曲字符位（与 rhyme_pos 同一坐标）；base＝本条之前的全曲字数。 */
export function parseSep(sep: string, base = 0): Phrase[] {
  const phrases: Phrase[] = [];
  let chars = 0; // 本句字数（平仄中）
  let offset = 0; // 本条已见格律字数（句尾位＝base+offset-1）
  let open = false; // 句里有没有攒字
  let tone = ''; // 本句句尾谱字
  for (let i = 0; i < sep.length; i++) {
    const ch = sep[i];
    if (ch === '　') continue;
    if (TONE.has(ch)) { chars += 1; offset += 1; open = true; tone = ch; continue; }
    if (MARKERS.has(ch)) {
      if (ch === '换') {
        const m = sep.slice(i + 1).match(HUAN_LABEL);
        if (m) i += m[0].length; // 标签吞掉（含 韵/叶 标记字，不算格律字）
      }
      phrases.push({ len: chars, endOffset: base + offset - 1, marker: ch, tone });
      chars = 0; open = false; tone = '';
      continue;
    }
    throw new Error(`未知字符 ${JSON.stringify(ch)}`);
  }
  if (open || chars > 0) phrases.push({ len: chars, endOffset: base + offset - 1, marker: '', tone, residue: true });
  return phrases;
}

/** 例词标点拆句（G5 用）：按句读标点拆，数每句字数 */
export function splitExample(example: string): number[] {
  return example
    .split(/[，。；、？！,;?!]/)
    .map((s) => s.replace(/[\s　]/g, ''))
    .filter((s) => s.length > 0)
    .map((s) => [...s].length);
}

/** ci_sep 一条里的分句字数（　 拆） */
export function ciSepLens(ciEntry: string): number[] {
  return ciEntry
    .split('　')
    .map((s) => s.replace(/[\s　]/g, ''))
    .filter((s) => s.length > 0)
    .map((s) => [...s].length);
}

export interface RawVariant {
  ge_lyu_sep: string[];
  ci_sep: string[];
  rhyme_pos: number[];
  yun_classify?: Record<string, number[]> | null;
  origin?: string;
  ge_lyu_str?: string | string[]; // 整片平仄串＝平仄真身（修复截齐的依据）
}

export interface Converted {
  lines: number[];
  rhymes: number[] | number[][];
  stanzas: number[];
  tone: string;
  phrases: Array<Pick<Phrase, 'len' | 'endOffset' | 'marker' | 'tone'>>;
}

/** 一体转换。rhymes：单组＝扁平行号；多组＝[[行号]…]（沿用清平乐/虞美人的既有约定）。
 *  闸失败返回 { fail: 原因 }；格式级意外照抛。 */
export function convertVariant(raw: RawVariant): Converted | { fail: string } {
  const seps = raw.ge_lyu_sep;
  const cis = raw.ci_sep;
  const rhymePos = raw.rhyme_pos;
  if (!Array.isArray(seps) || seps.length === 0) return { fail: '无 ge_lyu_sep' };
  if (!Array.isArray(cis)) return { fail: '无 ci_sep' };
  if (!Array.isArray(rhymePos) || rhymePos.length === 0) return { fail: '无 rhyme_pos' };

  // G1 例词拆句复原：sep 条数对 ci_sep 条数，逐条句字数对齐
  if (seps.length !== cis.length) return { fail: `G1 条数不合 sep=${seps.length} ci=${cis.length}` };

  const phrases: Phrase[] = [];
  let base = 0; // 全曲字符位累计（rhyme_pos 是全曲坐标）
  for (let i = 0; i < seps.length; i++) {
    const ps = parseSep(seps[i], base);
    if (ps.some((p) => p.residue)) return { fail: `G4 第${i}条有残段（标记没收尾）` };
    const lens = ps.map((p) => p.len);
    const ciLens = ciSepLens(cis[i]);
    if (lens.length !== ciLens.length || lens.some((v, k) => v !== ciLens[k])) {
      return { fail: `G1 第${i}条句字数不合 谱[${lens}] 词[${ciLens}]` };
    }
    phrases.push(...ps);
    base += ps.reduce((a, p) => a + p.len, 0);
  }

  const lines = phrases.map((p) => p.len);
  const ends = phrases.map((p) => p.endOffset); // 每句句尾字符位

  // G2 字数：总字＝例词总字且全为正
  const total = lines.reduce((a, b) => a + b, 0);
  const ciTotal = cis.reduce((a, s) => a + ciSepLens(s).reduce((x, y) => x + y, 0), 0);
  if (total !== ciTotal) return { fail: `G2 总字数不合 谱=${total} 词=${ciTotal}` };
  if (lines.some((n) => n <= 0)) return { fail: 'G2 有零字句' };

  // G3 韵位落点：每个 rhyme_pos 必须落在某句句尾；yun_classify 并集必须＝rhyme_pos
  // （yun 值有负号编码——叠句韵位——取绝对值归一再比）
  const endSet = new Set(ends);
  for (const p of rhymePos) if (!endSet.has(p)) return { fail: `G3 韵位 ${p} 不在句尾` };
  const yc = raw.yun_classify;
  const ycNorm = yc && typeof yc === 'object'
    ? Object.entries(yc).map(([k, ps]) => [k, ps.map((p) => Math.abs(p))] as const)
    : null;
  if (ycNorm) {
    const union = new Set(ycNorm.flatMap(([, ps]) => ps));
    const ref = new Set(rhymePos);
    if (union.size !== ref.size || [...union].some((p) => !ref.has(p))) {
      return { fail: 'G3 yun_classify 与 rhyme_pos 不合' };
    }
  }

  // 韵位反推行号（唯一决定韵，标记不猜）；组序按韵位出场（键名可带负号乱序，不可信）
  const posToLine = new Map(ends.map((e, i) => [e, i]));
  const rhymeLinesOf = (poss: number[]): number[] | null => {
    const ls = poss.map((p) => posToLine.get(p));
    if (ls.some((v) => v === undefined)) return null;
    return [...new Set(ls as number[])].sort((a, b) => a - b);
  };
  let rhymes: number[] | number[][];
  if (ycNorm && ycNorm.length > 1) {
    const groups = ycNorm
      .sort((a, b) => Math.min(...a[1]) - Math.min(...b[1]))
      .map(([, ps]) => rhymeLinesOf(ps));
    if (groups.some((g) => g === null)) return { fail: 'G3 换韵组有韵位不在句尾' };
    rhymes = groups as number[][];
  } else {
    const flat = rhymeLinesOf(rhymePos);
    if (!flat) return { fail: 'G3 韵位不在句尾' };
    rhymes = flat;
  }

  // G5 例词标点拆句：origin 按句读标点拆出的字数＝lines
  if (raw.origin) {
    const el = splitExample(raw.origin);
    if (el.length !== lines.length || el.some((v, k) => v !== lines[k])) {
      return { fail: `G5 例词标点拆句不合 谱[${lines}] 词[${el}]` };
    }
  }

  // 分片：双片对折（前半句式与记号复后半）→ [n/2, n/2]；对不出不硬猜（十牌旧值由驱动器回填）
  const n = lines.length;
  const half = n / 2;
  let stanzas = [n];
  if (n % 2 === 0 && n > 0) {
    const same = lines.slice(0, half).every((v, i) => v === lines[half + i])
      && phrases.slice(0, half).every((p, i) => p.marker === phrases[half + i].marker);
    if (same) stanzas = [half, half];
  }

  // 韵声：句尾谱字在 parseSep 已随句记好（标签字不算）；各组同声→「平韵/仄韵」，有换→「换韵」
  const groupTones = (Array.isArray(rhymes[0]) ? rhymes : [rhymes]).map((g) => {
    const ts = (g as number[]).map((li) => phrases[li].tone).filter((t) => t !== '中' && t !== '');
    const ping = ts.filter((t) => t === '平').length;
    return ping * 2 >= ts.length ? '平' : '仄';
  });
  const tone = groupTones.every((t) => t === groupTones[0]) ? `${groupTones[0]}韵` : '换韵';

  return {
    lines,
    rhymes,
    stanzas,
    tone,
    phrases: phrases.map(({ len, endOffset, marker, tone: t }) => ({ len, endOffset, marker, tone: t })),
  };
}

// —— 修复（复制不创作）：机械还原谱面损伤，绝不发明格律 ——
// 依据＝源库自带三件互证数据：ge_lyu_str（整片平仄串＝平仄真身，过闸体与 ci 逐字恒等）、
// ci_sep（例词分句）、origin（原文标点）。只做四件事：和声字剥离、和声缝隙归并、
// 平仄串按例词截齐、结构性缺条按同体惯例回补；每处留痕 note。

export interface Repaired { raw: RawVariant; notes: string[] }

/** sep 一条 → 每子句 {平仄串, 记号尾（含换 的标签）}——重切时记号原样保留 */
function splitEntry(sep: string): Array<{ tones: string; tail: string }> {
  const parts: Array<{ tones: string; tail: string }> = [];
  let tones = '';
  for (let i = 0; i < sep.length; i++) {
    const ch = sep[i];
    if (ch === '　') continue;
    if (TONE.has(ch)) { tones += ch; continue; }
    if (MARKERS.has(ch)) {
      let tail = ch;
      if (ch === '换') {
        const m = sep.slice(i + 1).match(HUAN_LABEL);
        if (m) { tail += m[0]; i += m[0].length; }
      }
      parts.push({ tones, tail });
      tones = '';
      continue;
    }
  }
  if (tones) parts.push({ tones, tail: '' });
  return parts;
}

const KEEP = new Set([...TONE, ...MARKERS, '　']);

interface Ctx {
  seps: string[]; cis: string[]; rhymePos: number[];
  yc: Record<string, number[]> | null | undefined; gls: string; notes: string[];
}

// 结构性缺条：谱/例词分句与 gls/原文对不上账的四例。每例钉死前置（不符即抛，绝不猜修），
// 字字有出处——调取 gls 切片、词取 ci/origin 原文、记号取同体惯例或原文标点。
const MANUAL: Record<string, (c: Ctx) => void> = {
  '贺圣朝#8': (c) => {
    if (c.seps.length === 4 && c.cis.length === 4) return; // 已修（幂等）
    // 谱/例词截到 36 字而 gls/原文都是 49——谱面脱了末句「把从前、泪来做水，流也流到伊行」。
    // 调＝gls[36:49] 切片；记号照原文标点（、读 ，句 。韵）＝同体前三条惯例；韵位补句尾 48（同牌 49 字体 #2/#3 皆收）。
    if (c.gls.length !== 49 || c.seps.length !== 3 || c.cis.length !== 3) throw new Error(`贺圣朝#8 修复前置不符 gls=${c.gls.length} sep=${c.seps.length} ci=${c.cis.length}`);
    c.seps.push(`${c.gls.slice(36, 39)}读${c.gls.slice(39, 43)}句${c.gls.slice(43, 49)}韵`);
    c.cis.push('把从前　泪来做水　流也流到伊行');
    c.rhymePos.push(48);
    if (c.yc && Array.isArray(c.yc['0'])) c.yc['0'].push(48);
    c.notes.push('谱面脱末句，按整片平仄串补「把从前、泪来做水，流也流到伊行」，韵位补句尾');
  },
  '瑞鹤仙#14': (c) => {
    if (c.seps.length === 14 && c.cis.length === 14) return; // 已修（幂等）
    // 尾「也」（句外和声）有词有调（gls 102＝例词 101＋也）而谱/例词分句失条——照同体「也」槽补 1 字句（槽调取 gls 末字）。
    if (c.gls.length !== 102 || c.seps.length !== 13 || c.cis.length !== 13) throw new Error(`瑞鹤仙#14 修复前置不符 gls=${c.gls.length} sep=${c.seps.length} ci=${c.cis.length}`);
    c.cis.push('也');
    c.seps.push(`${c.gls.slice(101)}句`);
    c.notes.push('例词尾和声「也」有调位而谱面失条，按整片平仄串补 1 字句');
  },
  '水龙吟#23': (c) => {
    if (c.seps.length === 11 && c.cis.length === 11) return; // 已修（幂等）
    // 末「些」（楚辞语气）有词有调（gls 102＝词 102）而谱面 10 条对词 11 条——照同体「些」槽补 1 字句（槽调取 gls 末字）。
    if (c.gls.length !== 102 || c.seps.length !== 10 || c.cis.length !== 11) throw new Error(`水龙吟#23 修复前置不符 gls=${c.gls.length} sep=${c.seps.length} ci=${c.cis.length}`);
    c.seps.push(`${c.gls.slice(101)}句`);
    c.notes.push('末和声「些」有词有调而谱面失条，按整片平仄串补 1 字句');
  },
  '雨中花令#10': (c) => {
    if (c.seps.length === 8 && c.cis.every((e, i) => e && c.seps[i] && ciSepLens(e).length === splitEntry(c.seps[i]).length)) return; // 已修（幂等）
    // 谱面混入夹注（大云雁/小云雁/花枝十二…）、条目错拆缺字——整段作废，按 gls＋例词分句重切。
    // 记号照原文标点与同体惯例：条内 、＝读，条尾 。＝韵（8 条句尾皆在韵位）。
    if (c.gls.length !== 61 || c.cis.length !== 8 || c.rhymePos.length !== 8) throw new Error(`雨中花令#10 修复前置不符 gls=${c.gls.length} ci=${c.cis.length} 韵位=${c.rhymePos.length}`);
    let off = 0;
    c.seps = c.cis.map((entry) => {
      const lens = ciSepLens(entry);
      return lens.map((n, k) => {
        const run = c.gls.slice(off, off + n); off += n;
        return run + (k === lens.length - 1 ? '韵' : '读');
      }).join('');
    });
    c.notes.push('谱面夹注错拆缺字，按整片平仄串与例词整段重切');
  },
};

export function repairVariant(raw: RawVariant, tuneName: string, vi: number): Repaired {
  const glsArr = raw.ge_lyu_str ?? '';
  const c: Ctx = {
    seps: [...raw.ge_lyu_sep],
    cis: [...raw.ci_sep],
    rhymePos: [...raw.rhyme_pos],
    yc: raw.yun_classify ? JSON.parse(JSON.stringify(raw.yun_classify)) : raw.yun_classify,
    gls: Array.isArray(glsArr) ? glsArr.join('') : glsArr,
    notes: [],
  };

  // ① 结构性缺条（四例钉死前置）
  const manual = MANUAL[`${tuneName}#${vi}`];
  if (manual) manual(c);

  // ② 和声字剥离：谱面夹的和声/夹注字（竹枝/女儿/举棹/年少…）不是格律字
  const junkSeen = new Set<string>();
  c.seps = c.seps.map((sep) => {
    const s = [...sep].filter((ch) => KEEP.has(ch)).join('');
    if (s !== sep) for (const ch of sep) if (!KEEP.has(ch)) junkSeen.add(ch);
    return s;
  });
  if (junkSeen.size) c.notes.push(`谱面夹和声字（${[...junkSeen].join('')}），已剥离`);

  // ③ 和声缝隙归并：例词分句的 2＋　缝是和声位不是分句点——按谱子句界重分（谱记号＝真分句点）
  let merged = false;
  for (let i = 0; i < c.seps.length; i++) {
    const parts = splitEntry(c.seps[i]);
    const lens = parts.map((p) => p.tones.length);
    const words = c.cis[i].split('　').map((s) => s.replace(/[\s　]/g, '')).filter(Boolean);
    const text = [...words.join('')];
    if (!lens.length || lens.reduce((a, b) => a + b, 0) !== text.length) continue;
    const cl = ciSepLens(c.cis[i]);
    if (JSON.stringify(lens) === JSON.stringify(cl)) continue;
    let off = 0;
    c.cis[i] = lens.map((n) => { const s = text.slice(off, off + n).join(''); off += n; return s; }).join('　');
    merged = true;
  }
  if (merged) c.notes.push('例词分句的和声缝隙已按谱归并');

  // ④ 平仄串按例词截齐：谱面串多字（损伤恒在子句尾），按 gls 切片还原（好子句切片＝原串，原样不动）
  const ciTotal = c.cis.reduce((a, s) => a + ciSepLens(s).reduce((x, y) => x + y, 0), 0);
  if (c.gls && [...c.gls].length === ciTotal) {
    let off = 0;
    const cut: number[] = [];
    for (let i = 0; i < c.seps.length; i++) {
      const ciLens = ciSepLens(c.cis[i]);
      const parts = splitEntry(c.seps[i]);
      if (parts.length === ciLens.length) {
        let sub = 0;
        const want = ciLens.map((n) => { const run = c.gls.slice(off + sub, off + sub + n); sub += n; return run; });
        if (parts.some((p, k) => p.tones !== want[k])) {
          c.seps[i] = parts.map((p, k) => want[k] + p.tail).join('');
          cut.push(i);
        }
      }
      off += ciLens.reduce((a, b) => a + b, 0);
    }
    if (cut.length) c.notes.push(`谱面平仄串多字（条${cut.join('/')}），按整片平仄串与例词截齐`);
  }

  return {
    raw: { ...raw, ge_lyu_sep: c.seps, ci_sep: c.cis, rhyme_pos: c.rhymePos, yun_classify: c.yc },
    notes: c.notes,
  };
}
