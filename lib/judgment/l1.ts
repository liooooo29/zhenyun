// lib/judgment/l1.ts
// L1 规则秒判（同步、0 成本）：词牌名 → ci+该词牌；五/七言成句 → jueju/lvshi；明确现代语感 → modern
// 都不命中返回 null 交 L2 荐法调用。判定只前置定 form，生成契约不变。
// 语感边界（对齐 design）：诗意短句叙事（如「深夜回家，巷子里只剩一盏灯…」）不算现代口语——留给 L2。
import { CIPAI_TUNES } from '../cipai/index.ts';
import type { Form } from '../hooks/usePoemState';

export interface L1Hit {
  form: Form;
  cipaiId: string | null;
  rule: 'cipai' | 'lines' | 'modern';
}

const CIPAI = CIPAI_TUNES;

// 词牌名按长度降序（长名优先，避免截短）
const CIPAI_NAMES = CIPAI
  .map((c) => ({ name: c.name, id: c.id }))
  .sort((a, b) => b.name.length - a.name.length);

// 断句：换行与常见句读 + 首尾引号书名号
function splitSegments(line: string): string[] {
  return line
    .split(/[\n，。！？；、,;!?…—\s]+/)
    .map((s) => s.replace(/^[「『"'『]|[」』"'』]$/g, '').trim())
    .filter(Boolean);
}

// 成句判定：整段切出 4/8 句且每句恰好 5 或 7 字（不混）→ jueju / lvshi
function judgeLines(text: string): L1Hit | null {
  const segs = splitSegments(text);
  if (segs.length !== 4 && segs.length !== 8) return null;
  const all5 = segs.every((s) => [...s].length === 5);
  const all7 = segs.every((s) => [...s].length === 7);
  if (!all5 && !all7) return null;
  return { form: segs.length === 4 ? 'jueju' : 'lvshi', cipaiId: null, rule: 'lines' };
}

// 一行是否像诗句（断出的每段都是 5/7 字）
function isVerseLine(line: string): boolean {
  const segs = splitSegments(line);
  return segs.length > 0 && segs.every((s) => {
    const n = [...s].length;
    return n === 5 || n === 7;
  });
}

// 现代句式：多行散文，或单行口语指纹（紧标记 ≥3 且有一定长度）
function judgeModern(text: string): L1Hit | null {
  const phys = text.split('\n').map((s) => s.trim()).filter(Boolean);
  if (phys.length >= 2 && !phys.every(isVerseLine)) {
    return { form: 'modern', cipaiId: null, rule: 'modern' };
  }
  const tight = (text.match(/[的了吗呢吧啊是在我你他这那就都还也很]/g) ?? []).length;
  if (tight >= 3 && [...text].length >= 12) {
    return { form: 'modern', cipaiId: null, rule: 'modern' };
  }
  return null;
}

export function judgeL1(input: string): L1Hit | null {
  const text = input.trim();
  if (!text) return null;

  // 1. 输入含词牌名 → ci + 该词牌
  for (const { name, id } of CIPAI_NAMES) {
    if (text.includes(name)) return { form: 'ci', cipaiId: id, rule: 'cipai' };
  }

  // 2. 五/七言成句 → 按句数 jueju / lvshi
  const byLines = judgeLines(text);
  if (byLines) return byLines;

  // 3. 明确现代句式 → modern
  return judgeModern(text);
}
