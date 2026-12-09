// lib/styles/shifeng.ts
// 诗风词表：一等词源（生成风格词、改写意图词共用）；诗人名帖只引用词表 id
// 兼容：旧稿 styleIds 存 persona id（如 libai）→ 折算词表 id（haofang）
import shifengData from './shifeng.json' with { type: 'json' };
import stylesData from './styles.json' with { type: 'json' };

export interface ShifengWord {
  id: string;
  name: string;
  aliases: string[]; // 意图词（「豪放些」「婉约点」），最长匹配
  forms: string[];   // 体裁亲和（shi/ci/modern），chips 过滤用
  points: string[]; // 笔法要点（进生成 prompt）
}

const WORDS = (shifengData as { shifeng: ShifengWord[] }).shifeng;
const PERSONAS = (stylesData as { styles: { id: string; styleId: string }[] }).styles;

export function shifengWords(): ShifengWord[] {
  return WORDS;
}

export function getShifeng(id: string): ShifengWord | null {
  return WORDS.find((w) => w.id === id) ?? null;
}

// persona id → 词表 id；词表 id 原样保留；折算后去重（两位诗人同风）
export function toStyleIds(ids: string[]): string[] {
  const out: string[] = [];
  for (const id of ids) {
    const wid = PERSONAS.find((p) => p.id === id)?.styleId ?? id;
    if (WORDS.some((w) => w.id === wid) && !out.includes(wid)) out.push(wid);
  }
  return out;
}
