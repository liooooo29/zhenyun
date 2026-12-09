// lib/styles/mandate.ts
// 「以旧为法」口令解析：自然语言进「心有所想」，不做按钮
// 「不要参考」→ 关师法；「照着《X》的调子」→ 指定参考诗
// 诗风意图词（「婉约点」「写得豪放些」）→ 词表 id（与生成风格同词源，parseStyleWords 最长匹配）
import refsData from './refs.json' with { type: 'json' };
import { shifengWords, type ShifengWord } from './shifeng.ts';
import type { RefMeta } from './recommend';

const REFS = (refsData as { refs: RefMeta[] }).refs;

export interface Mandate {
  refOff: boolean;       // 明说不要参考 → refIds 必为空
  ref: RefMeta | null;   // 照着《X》指定的参考诗
}

// 荐法理由（法注行尾 ← 拼注，流程条「法」段与写法详情共用；不印控制条行内）：口令＞手选＞意图词命中＞就近荐出
export function recoReason(
  intentWords: { name: string }[],
  mandate: { ref: { title: string } | null },
  handPicked = false,
): string {
  if (mandate.ref) return `照你口令，以《${mandate.ref.title}》为法`;
  if (handPicked) return '按你的手选';
  if (intentWords.length) return `因你言近${intentWords.map((w) => `「${w.name}」`).join('')}一路`;
  return '按体裁与主题就近荐出';
}

export function parseMandate(text: string): Mandate {
  const refOff = /不要参考|不用参考|不师法|不参考/.test(text);
  let ref: RefMeta | null = null;
  const m = text.match(/照着[《「]?([^》」，。、,.\s]{1,12})[》」]?/);
  if (m) {
    const name = m[1];
    ref =
      REFS.find((r) => r.title === name) ??
      REFS.find((r) => r.title.includes(name) || name.includes(r.title.split('·')[0])) ??
      null;
  }
  return { refOff, ref };
}

// 诗风意图词解析：别名最长匹配，不重叠取全；解析不到按普通意图原文透传（返回 []）
export function parseStyleWords(text: string): ShifengWord[] {
  if (!text.trim()) return [];
  type Hit = { word: ShifengWord; start: number; len: number };
  const hits: Hit[] = [];
  for (const w of shifengWords()) {
    for (const alias of w.aliases) {
      let from = 0;
      for (;;) {
        const i = text.indexOf(alias, from);
        if (i < 0) break;
        hits.push({ word: w, start: i, len: alias.length });
        from = i + alias.length;
      }
    }
  }
  hits.sort((a, b) => b.len - a.len || a.start - b.start); // 长别名优先，平手靠前
  const out: ShifengWord[] = [];
  const taken: number[] = []; // 已占用的字符位，重叠命中跳过
  for (const h of hits) {
    if (out.includes(h.word)) continue;
    const end = h.start + h.len;
    if (taken.some((s) => s >= h.start && s < end)) continue;
    for (let k = h.start; k < end; k++) taken.push(k);
    out.push(h.word);
  }
  return out;
}
