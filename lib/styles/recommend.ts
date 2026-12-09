// lib/styles/recommend.ts
// 荐法本地推荐：按用户当前书写内容打分排序（零 API，纯规则）
// 两段式荐对（D3）：先排诗风词（体裁亲和＋主题/别名命中），再按该词 styleTags/topics 排参考
// 输出候选对 top3 词 × 各 top2 参考，不做 12×20 全排列
import refsData from './refs.json' with { type: 'json' };
import { shifengWords, type ShifengWord } from './shifeng.ts';

export interface RefMeta {
  id: string;
  title: string;
  author: string;
  form: string;
  styleTags: string[];
  topics: string[];
  text?: string; // 正文（缺＝仅风格锚点，如版权期现代诗）
  note?: string;
  source?: string;
}

const REFS = (refsData as { refs: RefMeta[] }).refs;

// ---- 两段式荐对（因意荐法一条线）----

export interface RecoCand {
  style: ShifengWord;
  refs: RefMeta[]; // 该词下 top2 参考
}

export interface RecoPair {
  style: ShifengWord;
  ref: RefMeta;
}

export function getRef(id: string): RefMeta | null {
  return REFS.find((r) => r.id === id) ?? null;
}

// 参考 styleTags ↔ 词表：词名或别名直配（清新→清丽、质朴→平易）
function tagOf(tag: string, w: ShifengWord): boolean {
  return tag === w.name || w.aliases.includes(tag);
}

// 词的题材面：名下参考诗的 topics 并集（如豪放 → 饮酒/人生/黄河…）
const WORD_TOPICS: Record<string, string[]> = (() => {
  const out: Record<string, string[]> = {};
  for (const w of shifengWords()) {
    const tops = new Set<string>();
    for (const r of REFS) {
      if (r.styleTags.some((t) => tagOf(t, w))) {
        for (const t of r.topics) tops.add(t);
      }
    }
    out[w.id] = [...tops];
  }
  return out;
})();

// 候选对：top3 诗风词 × 各 top2 参考；intentWords（parseStyleWords 命中）置顶
export function recommendPairs(input: {
  form: 'jueju' | 'lvshi' | 'ci' | 'modern';
  title: string;
  lines: string[];
  intentWords?: ShifengWord[];
}): RecoCand[] {
  const formKey = input.form === 'ci' ? 'ci' : input.form === 'modern' ? 'modern' : 'shi';
  const text = `${input.title} ${input.lines.join(' ')}`;
  const intentIds = new Set((input.intentWords ?? []).map((w) => w.id));

  // 第一段：排诗风词——意图词置顶＋体裁亲和＋别名/主题命中
  const wordScore = (w: ShifengWord): number => {
    let s = 0;
    if (intentIds.has(w.id)) s += 10;
    if (w.forms.includes(formKey)) s += 3;
    if (text.includes(w.name)) s += 2;
    if (w.aliases.some((a) => text.includes(a))) s += 2;
    for (const t of WORD_TOPICS[w.id] ?? []) {
      if (text.includes(t)) s += 4;
    }
    return s;
  };
  const topWords = shifengWords()
    .map((w, i) => ({ w, i, s: wordScore(w) }))
    .sort((a, b) => b.s - a.s || a.i - b.i) // 平手取词表序（可预期；字母序会让「夜归」推边塞）
    .slice(0, 3)
    .map(({ w }) => w);

  // 第二段：按该词 styleTags/topics 排参考取 top2
  return topWords.map((w) => {
    const refScore = (r: RefMeta): number => {
      let s = 0;
      if (r.form === formKey) s += 3;
      if (r.styleTags.some((t) => tagOf(t, w))) s += 3;
      for (const t of r.topics) {
        if (text.includes(t)) s += 4;
      }
      return s;
    };
    const refs = REFS.map((r) => ({ r, s: refScore(r) }))
      .sort((a, b) => b.s - a.s)
      .slice(0, 2)
      .map(({ r }) => r);
    return { style: w, refs };
  });
}

// 候选展平为「对」列表：换候选对点选用（顺序即推荐序，top1 对在前）
export function pairsOf(cands: RecoCand[]): RecoPair[] {
  const out: RecoPair[] = [];
  for (const c of cands) for (const r of c.refs) out.push({ style: c.style, ref: r });
  return out;
}
